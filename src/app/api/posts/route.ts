import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth";
import { getPostForViewer, listPostsForViewer } from "@/lib/db/queries";
import { computePostMatch } from "@/domain/matching";
import { encryptField } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  createPostSchema,
  parseJsonBody,
  POSTER_URL_REGEX,
  QR_URL_REGEX,
} from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const db = getDb();
    const user = await getCurrentUser(db);
    const { searchParams } = new URL(request.url);

    const kind = searchParams.get("kind") || "all";
    const track = searchParams.get("track") || "all";
    const college = searchParams.get("college") || "all";
    const role = searchParams.get("role") || "all";
    const queryText = (searchParams.get("q") || "").trim();
    const sort = searchParams.get("sort") || "smart";

    const allPosts = listPostsForViewer(db, user);

    const filtered = allPosts.filter((post) => {
      if (kind !== "all" && post.kind !== kind) return false;
      if (track !== "all" && post.track !== track) return false;
      if (college !== "all" && post.college !== college) return false;
      if (role !== "all" && !post.neededRoles.includes(role)) return false;
      if (queryText) {
        const haystack = [
          post.title,
          post.summary,
          post.description,
          post.track,
          post.college,
          post.author.displayName,
          post.author.major,
          ...post.neededRoles,
          ...post.tags,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(queryText.toLowerCase())) return false;
      }
      return true;
    });

    const withMatch = filtered.map((post) => ({
      ...post,
      match: computePostMatch(post, user, {
        text: queryText || undefined,
        track: track !== "all" ? track : undefined,
      }),
    }));

    if (sort === "smart") {
      withMatch.sort((a, b) => {
        if (a.status !== b.status) return a.status === "open" ? -1 : 1;
        if (b.match.score !== a.match.score) return b.match.score - a.match.score;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    } else if (sort === "latest") {
      withMatch.sort((a, b) => {
        if (a.status !== b.status) return a.status === "open" ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }

    return NextResponse.json({ posts: withMatch });
  } catch (error) {
    console.error("GET /api/posts error:", error);
    return NextResponse.json({ error: "加载广场内容失败" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "create_post", 12, 60_000);
  if (limited) return limited;

  try {
    const db = getDb();
    const user = await getCurrentUser(db);
    if (!user) {
      return NextResponse.json({ error: "请先登录后再发布招募或自荐" }, { status: 401 });
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
    }
    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "发布内容格式有误" },
        { status: 400 }
      );
    }

    const id = `post_${randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    const d = parsed.data;

    // Verify ownership of any uploaded poster or QR file before binding
    if (d.posterUrl && POSTER_URL_REGEX.test(d.posterUrl)) {
      const posterName = d.posterUrl.slice("/api/uploads/poster/".length);
      const owned = db
        .prepare(`SELECT 1 FROM poster_uploads WHERE filename = ? AND owner_id = ?`)
        .get(posterName, user.id);
      if (!owned) {
        return NextResponse.json({ error: "无效的海报图片归属" }, { status: 403 });
      }
    }

    if (d.groupQrPayload && QR_URL_REGEX.test(d.groupQrPayload)) {
      const qrName = d.groupQrPayload.slice("/api/uploads/qr/".length);
      const owned = db
        .prepare(`SELECT 1 FROM qr_uploads WHERE filename = ? AND owner_id = ?`)
        .get(qrName, user.id);
      if (!owned) {
        return NextResponse.json({ error: "无效的群二维码归属" }, { status: 403 });
      }
    }

    const qrPayload = d.groupQrPayload;

    db.prepare(
      `INSERT INTO posts (
        id, author_id, kind, title, summary, description, track, college,
        needed_roles_json, tags_json, team_size_current, team_size_target,
        deadline, cover_theme, cover_tagline, poster_url, contact_wechat, contact_qq,
        group_qr_label, group_qr_payload, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`
    ).run(
      id,
      user.id,
      d.kind,
      d.title,
      d.summary,
      d.description,
      d.track,
      d.college,
      JSON.stringify(d.neededRoles),
      JSON.stringify(d.tags),
      d.teamSizeCurrent,
      Math.max(d.teamSizeCurrent, d.teamSizeTarget),
      d.deadline,
      d.coverTheme,
      d.coverTagline || `${d.college} · ${d.track}`,
      d.posterUrl,
      encryptField(d.contactWechat || user.contactAccount),
      encryptField(d.contactQq),
      d.groupQrLabel || `${d.title.slice(0, 12)}交流群`,
      encryptField(qrPayload),
      now
    );

    if (qrPayload && QR_URL_REGEX.test(qrPayload)) {
      const filename = qrPayload.slice("/api/uploads/qr/".length);
      db.prepare(
        `UPDATE qr_uploads SET post_id = ? WHERE filename = ? AND owner_id = ?`
      ).run(id, filename, user.id);
    }
    if (d.posterUrl && POSTER_URL_REGEX.test(d.posterUrl)) {
      const posterName = d.posterUrl.slice("/api/uploads/poster/".length);
      db.prepare(
        `UPDATE poster_uploads SET post_id = ? WHERE filename = ? AND owner_id = ?`
      ).run(id, posterName, user.id);
    }

    const created = getPostForViewer(db, id, user);
    return NextResponse.json(
      {
        post: created
          ? { ...created, match: computePostMatch(created, user) }
          : null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/posts error:", error);
    return NextResponse.json({ error: "发布失败，请稍后重试" }, { status: 500 });
  }
}
