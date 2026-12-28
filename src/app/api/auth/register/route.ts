import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { createSession, hashPassword, mapUserRow, setSessionCookie } from "@/lib/auth";
import { encryptField, hashLookupKey } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rateLimit";
import { parseJsonBody, registerSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "register", 10, 60_000);
  if (limited) return limited;

  try {
    const body = await parseJsonBody(request);
    if (body === null) {
      return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
    }
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "注册信息格式不正确" },
        { status: 400 }
      );
    }

    const db = getDb();
    const accountHash = hashLookupKey(parsed.data.contactAccount);
    const existing = db
      .prepare(`SELECT id FROM users WHERE contact_account_hash = ?`)
      .get(accountHash);
    if (existing) {
      return NextResponse.json(
        { error: "该联系方式已注册，请直接登录" },
        { status: 409 }
      );
    }

    const id = `usr_${randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(parsed.data.password);

    const notificationEmail =
      parsed.data.notificationEmail ||
      (parsed.data.contactType === "email" ? parsed.data.contactAccount : "");

    db.prepare(
      `INSERT INTO users (
        id, contact_account, contact_account_hash, contact_type, notification_email,
        password_hash, display_name, college, major, grade, skills_json,
        seeking_roles_json, preferred_tracks_json, bio, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      encryptField(parsed.data.contactAccount),
      accountHash,
      parsed.data.contactType,
      notificationEmail ? encryptField(notificationEmail) : "",
      passwordHash,
      parsed.data.displayName,
      parsed.data.college,
      parsed.data.major,
      parsed.data.grade,
      JSON.stringify(parsed.data.skills),
      JSON.stringify(parsed.data.seekingRoles),
      JSON.stringify(parsed.data.preferredTracks),
      parsed.data.bio,
      now
    );

    const token = createSession(db, id);
    await setSessionCookie(token);

    const userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as unknown as Parameters<typeof mapUserRow>[0];
    return NextResponse.json({ user: mapUserRow(userRow) }, { status: 201 });
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json({ error: "注册失败，请稍后重试" }, { status: 500 });
  }
}
