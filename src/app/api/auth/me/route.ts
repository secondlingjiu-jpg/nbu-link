import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { getCurrentUser, mapUserRow } from "@/lib/auth";
import { encryptField } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rateLimit";
import { parseJsonBody, updateProfileSchema } from "@/lib/validation";

export async function GET() {
  const db = getDb();
  const user = await getCurrentUser(db);
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const limited = checkRateLimit(request, "profile_update", 20, 60_000);
  if (limited) return limited;

  try {
    const db = getDb();
    const user = await getCurrentUser(db);
    if (!user) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
    }
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "个人名片信息格式有误" },
        { status: 400 }
      );
    }

    db.prepare(
      `UPDATE users
       SET display_name = ?, college = ?, major = ?, grade = ?, notification_email = ?,
           skills_json = ?, seeking_roles_json = ?, preferred_tracks_json = ?, bio = ?
       WHERE id = ?`
    ).run(
      parsed.data.displayName,
      parsed.data.college,
      parsed.data.major,
      parsed.data.grade,
      parsed.data.notificationEmail ? encryptField(parsed.data.notificationEmail) : "",
      JSON.stringify(parsed.data.skills),
      JSON.stringify(parsed.data.seekingRoles),
      JSON.stringify(parsed.data.preferredTracks),
      parsed.data.bio,
      user.id
    );

    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(user.id) as unknown as Parameters<typeof mapUserRow>[0];
    return NextResponse.json({ user: mapUserRow(updated) });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "保存名片失败" }, { status: 500 });
  }
}
