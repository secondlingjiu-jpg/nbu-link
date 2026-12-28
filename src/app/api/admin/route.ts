import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth";
import { decryptField } from "@/lib/crypto";
import { runDailyMaintenance } from "@/lib/maintenance";
import { checkRateLimit } from "@/lib/rateLimit";
import { parseJsonBody } from "@/lib/validation";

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

export async function GET() {
  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "仅管理员可访问" }, { status: 403 });
  }

  const reports = db
    .prepare(
      `SELECT r.id, r.post_id, r.reason, r.detail, r.status, r.created_at,
              p.title AS post_title, p.status AS post_status, p.moderation_locked,
              u_rep.display_name AS reporter_name,
              u_aut.id AS author_id, u_aut.display_name AS author_name
       FROM reports r
       JOIN posts p ON p.id = r.post_id
       JOIN users u_rep ON u_rep.id = r.reporter_id
       JOIN users u_aut ON u_aut.id = p.author_id
       ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END, r.created_at DESC
       LIMIT 100`
    )
    .all();

  const posts = db
    .prepare(
      `SELECT p.id, p.title, p.track, p.college, p.status, p.moderation_locked, p.deadline, p.created_at,
              u.display_name AS author_name,
              (SELECT COUNT(*) FROM reports r WHERE r.post_id = p.id AND r.status = 'open') AS open_reports
       FROM posts p
       JOIN users u ON u.id = p.author_id
       ORDER BY p.created_at DESC
       LIMIT 100`
    )
    .all();

  const rawUsers = db
    .prepare(
      `SELECT id, contact_account, contact_type, display_name, college, major, grade, is_banned, created_at
       FROM users
       ORDER BY created_at DESC
       LIMIT 100`
    )
    .all() as unknown as Array<{
    id: string;
    contact_account: string;
    contact_type: string;
    display_name: string;
    college: string;
    major: string;
    grade: string;
    is_banned: number;
    created_at: string;
  }>;

  const users = rawUsers.map((u) => {
    const plain = decryptField(u.contact_account);
    const masked =
      plain.length > 4
        ? `${plain.slice(0, 2)}***${plain.slice(-2)}`
        : `${plain.slice(0, 1)}***`;
    return {
      id: u.id,
      maskedContact: masked,
      contactType: u.contact_type,
      displayName: u.display_name,
      college: u.college,
      major: u.major,
      grade: u.grade,
      isBanned: Boolean(u.is_banned),
      createdAt: u.created_at,
    };
  });

  const stats = {
    totalUsers: (db.prepare(`SELECT COUNT(*) AS c FROM users`).get() as { c: number }).c,
    totalPosts: (db.prepare(`SELECT COUNT(*) AS c FROM posts`).get() as { c: number }).c,
    openReports: (
      db.prepare(`SELECT COUNT(*) AS c FROM reports WHERE status = 'open'`).get() as { c: number }
    ).c,
    totalAdvisors: (db.prepare(`SELECT COUNT(*) AS c FROM advisors`).get() as { c: number }).c,
  };

  return NextResponse.json({ stats, reports, posts, users });
}

const adminActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("resolve_report"), postId: z.string().min(1) }),
  z.object({ action: z.literal("dismiss_report"), postId: z.string().min(1) }),
  z.object({ action: z.literal("toggle_post_lock"), postId: z.string().min(1), locked: z.boolean() }),
  z.object({ action: z.literal("delete_post"), postId: z.string().min(1) }),
  z.object({ action: z.literal("toggle_user_ban"), userId: z.string().min(1), banned: z.boolean() }),
  z.object({ action: z.literal("run_maintenance") }),
]);

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "admin_action", 30, 60_000);
  if (limited) return limited;

  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "仅管理员可操作" }, { status: 403 });
  }

  const body = await parseJsonBody(request);
  if (body === null) {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }
  const parsed = adminActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "不支持的管理操作" }, { status: 400 });
  }

  const d = parsed.data;
  if (d.action === "resolve_report") {
    db.prepare(`UPDATE posts SET status = 'closed', moderation_locked = 1 WHERE id = ?`).run(d.postId);
    db.prepare(`UPDATE reports SET status = 'resolved' WHERE post_id = ? AND status = 'open'`).run(d.postId);
    return NextResponse.json({ message: "已确认违规并锁定下架该卡片。" });
  }

  if (d.action === "dismiss_report") {
    db.prepare(`UPDATE posts SET status = 'open', moderation_locked = 0 WHERE id = ?`).run(d.postId);
    db.prepare(`UPDATE reports SET status = 'dismissed' WHERE post_id = ? AND status = 'open'`).run(d.postId);
    return NextResponse.json({ message: "已驳回举报并恢复该卡片。" });
  }

  if (d.action === "toggle_post_lock") {
    db.prepare(`UPDATE posts SET status = ?, moderation_locked = ? WHERE id = ?`).run(
      d.locked ? "closed" : "open",
      d.locked ? 1 : 0,
      d.postId
    );
    return NextResponse.json({ message: d.locked ? "已锁定该卡片。" : "已解除锁定。" });
  }

  if (d.action === "delete_post") {
    const posterFiles = db
      .prepare(`SELECT filename FROM poster_uploads WHERE post_id = ?`)
      .all(d.postId) as unknown as Array<{ filename: string }>;
    for (const f of posterFiles) safeDeleteFile(POSTERS_DIR, f.filename);
    db.prepare(`DELETE FROM poster_uploads WHERE post_id = ?`).run(d.postId);

    const qrFiles = db
      .prepare(`SELECT filename FROM qr_uploads WHERE post_id = ?`)
      .all(d.postId) as unknown as Array<{ filename: string }>;
    for (const f of qrFiles) safeDeleteFile(QR_DIR, f.filename);
    db.prepare(`DELETE FROM qr_uploads WHERE post_id = ?`).run(d.postId);

    db.prepare(`DELETE FROM posts WHERE id = ?`).run(d.postId);
    return NextResponse.json({ message: "已彻底删除该卡片及关联附件。" });
  }

  if (d.action === "toggle_user_ban") {
    if (d.userId === user.id) {
      return NextResponse.json({ error: "不能封禁当前登录的管理员账号" }, { status: 400 });
    }
    db.prepare(`UPDATE users SET is_banned = ? WHERE id = ?`).run(d.banned ? 1 : 0, d.userId);
    if (d.banned) {
      db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(d.userId);
    }
    return NextResponse.json({ message: d.banned ? "已封禁用户并强制下线。" : "已解除封禁。" });
  }

  const summary = runDailyMaintenance(db);
  return NextResponse.json({
    message: `维护完成：关闭过期卡片 ${summary.expiredPostsClosed} 条，清理孤儿海报 ${summary.orphanPostersCleaned} 个、孤儿群码 ${summary.orphanQrsCleaned} 个、过期会话 ${summary.expiredSessionsCleaned} 条。`,
    summary,
  });
}
