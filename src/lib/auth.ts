import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { DatabaseSync } from "node:sqlite";
import { decryptField } from "@/lib/crypto";
import type { ContactType, UserProfile } from "@/domain/types";

export const SESSION_COOKIE_NAME = "nbu_link_session";
const SESSION_TTL_DAYS = 14;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return timingSafeEqual(derived, keyBuf);
}

export function createSession(db: DatabaseSync, userId: string): string {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000).toISOString();
  db.prepare(
    `INSERT INTO sessions (token, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(token, userId, expiresAt, new Date().toISOString());
  return token;
}

export function deleteSession(db: DatabaseSync, token: string): void {
  db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 86_400,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

interface RawUserRow {
  id: string;
  contact_account: string;
  contact_type: string;
  notification_email?: string;
  is_banned?: number;
  display_name: string;
  college: string;
  major: string;
  grade: string;
  skills_json: string;
  seeking_roles_json: string;
  preferred_tracks_json: string;
  bio: string;
  created_at: string;
}

export function isAdminAccount(contactAccount: string): boolean {
  const configured = (process.env.ADMIN_ACCOUNTS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (configured.length > 0) {
    return configured.includes(contactAccount.trim().toLowerCase());
  }
  // In local/demo mode only, allow demo account to inspect /admin
  return (
    process.env.NEXT_PUBLIC_DEMO_MODE !== "false" &&
    contactAccount.trim().toLowerCase() === "nbu_demo_wechat"
  );
}

export function mapUserRow(row: RawUserRow): UserProfile {
  const plainContact = decryptField(row.contact_account);
  const plainEmail = row.notification_email
    ? decryptField(row.notification_email)
    : row.contact_type === "email"
      ? plainContact
      : "";
  return {
    id: row.id,
    contactAccount: plainContact,
    contactType: row.contact_type as ContactType,
    notificationEmail: plainEmail,
    isAdmin: isAdminAccount(plainContact),
    isBanned: Boolean(row.is_banned),
    displayName: row.display_name,
    college: row.college,
    major: row.major,
    grade: row.grade,
    skills: safeJsonArray(row.skills_json),
    seekingRoles: safeJsonArray(row.seeking_roles_json),
    preferredTracks: safeJsonArray(row.preferred_tracks_json),
    bio: row.bio,
    createdAt: row.created_at,
  };
}

export function safeJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export async function getCurrentUser(db: DatabaseSync): Promise<UserProfile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const row = db
    .prepare(
      `SELECT u.id, u.contact_account, u.contact_type, u.notification_email, u.is_banned,
              u.display_name, u.college, u.major, u.grade, u.skills_json, u.seeking_roles_json,
              u.preferred_tracks_json, u.bio, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as (RawUserRow & { expires_at: string }) | undefined;

  if (!row) return null;
  if (row.is_banned || new Date(row.expires_at).getTime() < Date.now()) {
    deleteSession(db, token);
    return null;
  }

  return mapUserRow(row);
}
