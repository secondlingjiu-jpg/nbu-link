import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";

const POSTERS_DIR = path.resolve(process.cwd(), "data", "uploads", "posters");
const QR_DIR = path.resolve(process.cwd(), "data", "uploads", "qr");

function safeDeleteFile(baseDir: string, filename: string): boolean {
  if (!filename || filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
    return false;
  }
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) return false;
  if (!fs.existsSync(resolved)) return false;
  fs.rmSync(resolved, { force: true });
  return true;
}

function getTodayShanghaiIsoDate(): string {
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export interface MaintenanceSummary {
  expiredPostsClosed: number;
  orphanPostersCleaned: number;
  orphanQrsCleaned: number;
  expiredSessionsCleaned: number;
}

/**
 * Runs periodic hygiene tasks:
 * 1. Auto-close open posts whose YYYY-MM-DD deadline has passed (Shanghai time).
 * 2. Delete orphan uploaded posters & QR files unbound for > 24h.
 * 3. Purge expired sessions and used/expired password resets.
 */
export function runDailyMaintenance(db: DatabaseSync): MaintenanceSummary {
  const today = getTodayShanghaiIsoDate();
  const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const nowIso = new Date().toISOString();

  // 1. Close expired posts with strict YYYY-MM-DD deadlines
  const openPosts = db
    .prepare(`SELECT id, deadline FROM posts WHERE status = 'open'`)
    .all() as unknown as Array<{ id: string; deadline: string }>;

  let expiredPostsClosed = 0;
  const closeStmt = db.prepare(`UPDATE posts SET status = 'closed' WHERE id = ?`);
  for (const p of openPosts) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.deadline) && p.deadline < today) {
      closeStmt.run(p.id);
      expiredPostsClosed += 1;
    }
  }

  // 2. Clean orphan posters older than 24h
  const orphanPosters = db
    .prepare(`SELECT filename FROM poster_uploads WHERE post_id IS NULL AND created_at < ?`)
    .all(cutoffIso) as unknown as Array<{ filename: string }>;

  let orphanPostersCleaned = 0;
  const delPoster = db.prepare(`DELETE FROM poster_uploads WHERE filename = ?`);
  for (const row of orphanPosters) {
    safeDeleteFile(POSTERS_DIR, row.filename);
    delPoster.run(row.filename);
    orphanPostersCleaned += 1;
  }

  // 3. Clean orphan QR codes older than 24h
  const orphanQrs = db
    .prepare(`SELECT filename FROM qr_uploads WHERE post_id IS NULL AND created_at < ?`)
    .all(cutoffIso) as unknown as Array<{ filename: string }>;

  let orphanQrsCleaned = 0;
  const delQr = db.prepare(`DELETE FROM qr_uploads WHERE filename = ?`);
  for (const row of orphanQrs) {
    safeDeleteFile(QR_DIR, row.filename);
    delQr.run(row.filename);
    orphanQrsCleaned += 1;
  }

  // 4. Clean expired sessions & old password resets
  const sessRes = db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(nowIso);
  db.prepare(`DELETE FROM password_resets WHERE expires_at < ? OR used = 1`).run(nowIso);

  return {
    expiredPostsClosed,
    orphanPostersCleaned,
    orphanQrsCleaned,
    expiredSessionsCleaned: Number(sessRes.changes),
  };
}
