import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { syncAdvisorsFromNbu } from "@/lib/advisorSync";
import { checkRateLimit } from "@/lib/rateLimit";

const PLACEHOLDER_SECRET = "replace-with-optional-cron-secret";

/**
 * Ops / cron endpoint for manual server-side refresh.
 * Normal users never call this; daily refresh runs automatically via src/instrumentation.ts.
 */
export async function POST(request: Request) {
  const limited = checkRateLimit(request, "advisor_sync", 4, 60_000);
  if (limited) return limited;

  const secret = process.env.SYNC_CRON_SECRET?.trim();
  const isProd = process.env.NODE_ENV === "production";

  if (isProd && (!secret || secret === PLACEHOLDER_SECRET)) {
    return NextResponse.json(
      { error: "生产环境未配置有效的 SYNC_CRON_SECRET" },
      { status: 503 }
    );
  }

  if (secret && secret !== PLACEHOLDER_SECRET) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "无权触发同步" }, { status: 401 });
    }
  }

  try {
    const { searchParams } = new URL(request.url);
    const force = searchParams.get("force") === "1";
    const db = getDb();
    const syncMeta = await syncAdvisorsFromNbu(db, { force });
    return NextResponse.json({ syncMeta });
  } catch (error) {
    console.error("POST /api/advisors/sync error:", error);
    return NextResponse.json({ error: "同步失败" }, { status: 500 });
  }
}
