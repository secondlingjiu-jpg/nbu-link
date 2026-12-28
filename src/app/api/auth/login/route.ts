import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { createSession, mapUserRow, setSessionCookie, verifyPassword } from "@/lib/auth";
import { hashLookupKey } from "@/lib/crypto";
import {
  checkAccountLoginLockout,
  checkRateLimit,
  clearAccountLoginFailures,
  recordAccountLoginFailure,
} from "@/lib/rateLimit";
import { loginSchema, parseJsonBody } from "@/lib/validation";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "login", 15, 60_000);
  if (limited) return limited;

  try {
    const body = await parseJsonBody(request);
    if (body === null) {
      return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
    }
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "请输入账号与密码" },
        { status: 400 }
      );
    }

    const accountHash = hashLookupKey(parsed.data.contactAccount);
    const locked = checkAccountLoginLockout(accountHash);
    if (locked) return locked;

    const db = getDb();
    const row = db
      .prepare(`SELECT * FROM users WHERE contact_account_hash = ?`)
      .get(accountHash) as (Parameters<typeof mapUserRow>[0] & { password_hash: string }) | undefined;

    if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
      recordAccountLoginFailure(accountHash);
      return NextResponse.json(
        { error: "联系方式或密码不正确" },
        { status: 401 }
      );
    }
    if (row.is_banned) {
      return NextResponse.json(
        { error: "该账号因违规已被封禁，请联系管理员" },
        { status: 403 }
      );
    }

    clearAccountLoginFailures(accountHash);
    const token = createSession(db, row.id);
    await setSessionCookie(token);

    return NextResponse.json({ user: mapUserRow(row) });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "登录失败，请稍后重试" }, { status: 500 });
  }
}
