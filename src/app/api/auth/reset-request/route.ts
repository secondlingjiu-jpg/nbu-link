import { randomInt, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { decryptField, hashLookupKey } from "@/lib/crypto";
import { isSmtpConfigured, sendPasswordResetCodeEmail } from "@/lib/mailer";
import { checkRateLimit } from "@/lib/rateLimit";
import { parseJsonBody, resetRequestSchema } from "@/lib/validation";

const RESET_TTL_MS = 10 * 60 * 1000;

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "reset_request", 5, 10 * 60_000);
  if (limited) return limited;

  try {
    const body = await parseJsonBody(request);
    if (body === null) {
      return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
    }
    const parsed = resetRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "请输入注册账号" },
        { status: 400 }
      );
    }

    const db = getDb();
    const accountHash = hashLookupKey(parsed.data.contactAccount);
    const user = db
      .prepare(
        `SELECT id, display_name, contact_account, contact_type, notification_email, is_banned
         FROM users WHERE contact_account_hash = ?`
      )
      .get(accountHash) as
      | {
          id: string;
          display_name: string;
          contact_account: string;
          contact_type: string;
          notification_email: string;
          is_banned: number;
        }
      | undefined;

    if (!user || user.is_banned) {
      return NextResponse.json({
        message: "若该账号已绑定有效邮箱，验证码已发送（10 分钟内有效）。",
      });
    }

    const targetEmail = user.notification_email
      ? decryptField(user.notification_email)
      : user.contact_type === "email"
        ? decryptField(user.contact_account)
        : "";

    if (!targetEmail || !targetEmail.includes("@")) {
      return NextResponse.json(
        { error: "该账号尚未绑定通知邮箱，暂无法通过邮件找回密码，请联系管理员协助重置。" },
        { status: 400 }
      );
    }

    const code = String(randomInt(100000, 1000000));
    const now = new Date();
    const expiresAt = new Date(now.getTime() + RESET_TTL_MS).toISOString();

    db.prepare(`UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0`).run(user.id);
    db.prepare(
      `INSERT INTO password_resets (id, user_id, code_hash, attempts, expires_at, used, created_at)
       VALUES (?, ?, ?, 0, ?, 0, ?)`
    ).run(
      `rst_${randomUUID().slice(0, 10)}`,
      user.id,
      hashLookupKey(code),
      expiresAt,
      now.toISOString()
    );

    const { delivered } = await sendPasswordResetCodeEmail(targetEmail, user.display_name, code);

    const maskedEmail = targetEmail.replace(/(^[^@]{2})[^@]*(@.*$)/, "$1***$2");
    return NextResponse.json({
      message: delivered
        ? `验证码已发送至 ${maskedEmail}（10 分钟内有效）。`
        : !isSmtpConfigured() && process.env.NODE_ENV !== "production"
          ? `当前为本地开发模式（未配置 SMTP），验证码已输出至服务端日志：${code}`
          : `验证码已发送至 ${maskedEmail}（10 分钟内有效）。`,
    });
  } catch (error) {
    console.error("POST /api/auth/reset-request error:", error);
    return NextResponse.json({ error: "发送验证码失败，请稍后重试" }, { status: 500 });
  }
}
