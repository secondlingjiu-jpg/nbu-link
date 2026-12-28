import { NextResponse } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 10_000;
const buckets = new Map<string, Bucket>();

const LOGIN_LOCK_MAX_FAILURES = 5;
const LOGIN_LOCK_WINDOW_MS = 15 * 60 * 1000;
const loginFailures = new Map<string, Bucket>();

function enforceMapCap(map: Map<string, Bucket>, now: number): void {
  if (map.size < MAX_BUCKETS) return;
  for (const [key, bucket] of map) {
    if (bucket.resetAt <= now) map.delete(key);
  }
  while (map.size >= MAX_BUCKETS) {
    const oldestKey = map.keys().next().value;
    if (!oldestKey) break;
    map.delete(oldestKey);
  }
}

/**
 * Prefer reverse-proxy's X-Real-IP (non-spoofable behind Nginx),
 * otherwise use the rightmost entry of X-Forwarded-For (appended by proxy).
 */
export function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "local";
}

export function checkRateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowMs: number
): NextResponse | null {
  const now = Date.now();
  enforceMapCap(buckets, now);

  const key = `${scope}:${getClientIp(request)}`;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return NextResponse.json(
      { error: `请求过于频繁，请在 ${retryAfterSec} 秒后重试` },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      }
    );
  }

  existing.count += 1;
  return null;
}

export function checkAccountLoginLockout(accountHash: string): NextResponse | null {
  const now = Date.now();
  const record = loginFailures.get(accountHash);
  if (!record || record.resetAt <= now) {
    if (record) loginFailures.delete(accountHash);
    return null;
  }
  if (record.count >= LOGIN_LOCK_MAX_FAILURES) {
    const retryAfterSec = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
    return NextResponse.json(
      { error: `连续密码错误过多，请 ${Math.ceil(retryAfterSec / 60)} 分钟后再试` },
      { status: 429, headers: { "Retry-After": String(retryAfterSec) } }
    );
  }
  return null;
}

export function recordAccountLoginFailure(accountHash: string): void {
  const now = Date.now();
  enforceMapCap(loginFailures, now);
  const existing = loginFailures.get(accountHash);
  if (!existing || existing.resetAt <= now) {
    loginFailures.set(accountHash, { count: 1, resetAt: now + LOGIN_LOCK_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

export function clearAccountLoginFailures(accountHash: string): void {
  loginFailures.delete(accountHash);
}
