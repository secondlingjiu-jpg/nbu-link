import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth";
import { getPostForViewer } from "@/lib/db/queries";
import { computePostMatch } from "@/domain/matching";
import { checkRateLimit } from "@/lib/rateLimit";
import { parseJsonBody, patchPostSchema, POSTER_URL_REGEX } from "@/lib/validation";

const POSTERS_DIR = path.resolve(process.cwd(), "data", "uploads", "posters");
const QR_DIR = path.resolve(process.cwd(), "data", "uploads", "qr");

function safeDeleteFile(baseDir: string, filename: string): void {
  if (!filename || filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
    return;
  }
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) return;
  fs.rmSync(resolved, { force: true });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const user = await getCurrentUser(db);
  const post = getPostForViewer(db, id, user);

  if (!post) {
    return NextResponse.json({ error: "未找到该招募卡片" }, { status: 404 });
  }

  return NextResponse.json({
    post: {
      ...post,
      match: computePostMatch(post, user),
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const limited = checkRateLimit(request, "patch_post", 20, 60_000);
  if (limited) return limited;

  const { id } = await context.params;
  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const existing = db
    .prepare(`SELECT author_id, status, moderation_locked, poster_url FROM posts WHERE id = ?`)
    .get(id) as
    | { author_id: string; status: string; moderation_locked: number; poster_url: string }
    | undefined;

  if (!existing) {
    return NextResponse.json({ error: "未找到该卡片" }, { status: 404 });
  }
  if (existing.author_id !== user.id) {
    return NextResponse.json({ error: "只有发布者可以修改" }, { status: 403 });
  }

  const body = await parseJsonBody(request);
  if (body === null) {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }
  const parsed = patchPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "更新参数无效" },
      { status: 400 }
    );
  }

  if (parsed.data.status === "open" && existing.moderation_locked) {
    return NextResponse.json(
      { error: "该内容因多次举报已被保护性锁定，无法自行重新开放" },
      { status: 403 }
    );
  }

  if (parsed.data.posterUrl !== undefined) {
    if (parsed.data.posterUrl !== "") {
      const nextFilename = parsed.data.posterUrl.slice("/api/uploads/poster/".length);
      const owned = db
        .prepare(`SELECT 1 FROM poster_uploads WHERE filename = ? AND owner_id = ?`)
        .get(nextFilename, user.id);
      if (!owned) {
        return NextResponse.json({ error: "无权绑定他人上传的海报" }, { status: 403 });
      }
      db.prepare(`UPDATE poster_uploads SET post_id = ? WHERE filename = ? AND owner_id = ?`).run(
        id,
        nextFilename,
        user.id
      );
    }

    // Clean up replaced previous poster if owned by this user
    if (
      existing.poster_url &&
      existing.poster_url !== parsed.data.posterUrl &&
      POSTER_URL_REGEX.test(existing.poster_url)
    ) {
      const oldFilename = existing.poster_url.slice("/api/uploads/poster/".length);
      const oldOwned = db
        .prepare(`SELECT 1 FROM poster_uploads WHERE filename = ? AND owner_id = ?`)
        .get(oldFilename, user.id);
      if (oldOwned) {
        safeDeleteFile(POSTERS_DIR, oldFilename);
        db.prepare(`DELETE FROM poster_uploads WHERE filename = ?`).run(oldFilename);
      }
    }

    db.prepare(`UPDATE posts SET poster_url = ? WHERE id = ?`).run(parsed.data.posterUrl, id);
  }

  if (parsed.data.status !== undefined) {
    db.prepare(`UPDATE posts SET status = ? WHERE id = ?`).run(parsed.data.status, id);
  }

  const updated = getPostForViewer(db, id, user);
  return NextResponse.json({ post: updated });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const limited = checkRateLimit(request, "delete_post", 15, 60_000);
  if (limited) return limited;

  const { id } = await context.params;
  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const existing = db
    .prepare(`SELECT author_id, poster_url FROM posts WHERE id = ?`)
    .get(id) as { author_id: string; poster_url: string } | undefined;

  if (!existing) {
    return NextResponse.json({ error: "未找到该卡片" }, { status: 404 });
  }
  if (existing.author_id !== user.id) {
    return NextResponse.json({ error: "无权删除他人发布的卡片" }, { status: 403 });
  }

  // Delete ONLY poster files verified to belong to this user + post
  const posterFiles = db
    .prepare(`SELECT filename FROM poster_uploads WHERE post_id = ? AND owner_id = ?`)
    .all(id, user.id) as unknown as Array<{ filename: string }>;
  for (const f of posterFiles) {
    safeDeleteFile(POSTERS_DIR, f.filename);
  }
  db.prepare(`DELETE FROM poster_uploads WHERE post_id = ? AND owner_id = ?`).run(id, user.id);

  // Delete ONLY QR files verified to belong to this user + post
  const qrFiles = db
    .prepare(`SELECT filename FROM qr_uploads WHERE post_id = ? AND owner_id = ?`)
    .all(id, user.id) as unknown as Array<{ filename: string }>;
  for (const f of qrFiles) {
    safeDeleteFile(QR_DIR, f.filename);
  }
  db.prepare(`DELETE FROM qr_uploads WHERE post_id = ? AND owner_id = ?`).run(id, user.id);

  db.prepare(`DELETE FROM posts WHERE id = ?`).run(id);
  return NextResponse.json({ ok: true });
}
