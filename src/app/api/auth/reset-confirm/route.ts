import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { hashPassword } from "@/lib/auth";
import { hashLookupKey } from "@/lib/crypto";
import { checkRateLimit, clearAccountLoginFailures } from "@/lib/rateLimit";
import { parseJsonBody, resetConfirmSchema } from "@/lib/validation";

const MAX_ATTEMPTS = 5;

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "reset_confirm", 10, 10 * 60_000);
  if (limited) return limited;

  try {
    const body = await parseJsonBody(request);
    if (body === null) {
      return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
    }
    const parsed = resetConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "输入格式不正确" },
        { status: 400 }
      );
    }

    const db = getDb();
    const accountHash = hashLookupKey(parsed.data.contactAccount);
    const user = db
      .prepare(`SELECT id, is_banned FROM users WHERE contact_account_hash = ?`)
      .get(accountHash) as { id: string; is_banned: number } | undefined;

    if (!user || user.is_banned) {
      return NextResponse.json({ error: "验证码无效或已过期" }, { status: 400 });
    }

    const resetRow = db
      .prepare(
        `SELECT id, code_hash, attempts, expires_at
         FROM password_resets
         WHERE user_id = ? AND used = 0
         ORDER BY created_at DESC
         LIMIT 1`
      )
      .get(user.id) as
      | { id: string; code_hash: string; attempts: number; expires_at: string }
      | undefined;

    if (
      !resetRow ||
      resetRow.attempts >= MAX_ATTEMPTS ||
      new Date(resetRow.expires_at).getTime() < Date.now()
    ) {
      return NextResponse.json({ error: "验证码无效或已过期，请重新获取" }, { status: 400 });
    }

    if (resetRow.code_hash !== hashLookupKey(parsed.data.code)) {
      db.prepare(`UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?`).run(
        resetRow.id
      );
      return NextResponse.json({ error: "验证码不正确" }, { status: 400 });
    }

    const nextHash = hashPassword(parsed.data.newPassword);
    db.exec("BEGIN");
    try {
      db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(nextHash, user.id);
      db.prepare(`UPDATE password_resets SET used = 1 WHERE id = ?`).run(resetRow.id);
      // Invalidate all existing sessions after password reset
      db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(user.id);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    clearAccountLoginFailures(accountHash);
    return NextResponse.json({ message: "密码已重置，请使用新密码登录。" });
  } catch (error) {
    console.error("POST /api/auth/reset-confirm error:", error);
    return NextResponse.json({ error: "重置密码失败" }, { status: 500 });
  }
}
