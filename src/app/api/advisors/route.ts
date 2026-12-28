import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth";
import { listAdvisors } from "@/lib/db/queries";
import { computeAdvisorMatch, tokenizeText } from "@/domain/matching";
import { getAdvisorSyncMeta } from "@/lib/advisorSync";

export async function GET(request: Request) {
  try {
    const db = getDb();
    const user = await getCurrentUser(db);
    const { searchParams } = new URL(request.url);

    const college = searchParams.get("college") || "all";
    const track = searchParams.get("track") || "all";
    const q = (searchParams.get("q") || "").trim();
    const qLower = q.toLowerCase();
    const qTokens = q ? tokenizeText(q) : null;

    const advisors = listAdvisors(db).filter((adv) => {
      if (college !== "all" && adv.college !== college) return false;
      if (track !== "all" && !adv.competitionTracks.includes(track)) return false;
      if (q) {
        const haystack = [
          adv.name,
          adv.title,
          adv.college,
          adv.department,
          adv.bio,
          adv.achievements,
          ...adv.researchAreas,
          ...adv.keywords,
          ...adv.competitionTracks,
        ]
          .join(" ")
          .toLowerCase();

        if (haystack.includes(qLower)) return true;
        if (qTokens && qTokens.size > 0) {
          const advTokens = tokenizeText(haystack);
          for (const t of qTokens) {
            if (advTokens.has(t)) return true;
          }
        }
        return false;
      }
      return true;
    });

    const ranked = advisors
      .map((adv) => ({
        ...adv,
        match: computeAdvisorMatch(
          adv,
          {
            text: q || undefined,
            track: track !== "all" ? track : undefined,
            college: user?.college,
          },
          user
        ),
      }))
      .sort((a, b) => b.match.score - a.match.score);

    const syncMeta = getAdvisorSyncMeta(db);
    return NextResponse.json({ advisors: ranked, syncMeta });
  } catch (error) {
    console.error("GET /api/advisors error:", error);
    return NextResponse.json({ error: "获取宁大导师库失败" }, { status: 500 });
  }
}
