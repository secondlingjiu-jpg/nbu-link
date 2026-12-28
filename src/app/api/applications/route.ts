import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth";
import { listApplicationsForUser } from "@/lib/db/queries";
import { decryptField } from "@/lib/crypto";
import { notifyNewApplicationAsync } from "@/lib/mailer";
import { checkRateLimit } from "@/lib/rateLimit";
import { createApplicationSchema, parseJsonBody } from "@/lib/validation";

export async function GET() {
  try {
    const db = getDb();
    const user = await getCurrentUser(db);
    if (!user) {
      return NextResponse.json({ error: "请先登录查看申请进度" }, { status: 401 });
    }

    const data = listApplicationsForUser(db, user.id);
    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/applications error:", error);
    return NextResponse.json({ error: "获取申请记录失败" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "apply", 20, 60_000);
  if (limited) return limited;

  try {
    const db = getDb();
    const user = await getCurrentUser(db);
    if (!user) {
      return NextResponse.json({ error: "请先登录后再提交加入申请" }, { status: 401 });
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
    }
    const parsed = createApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "申请表单格式有误" },
        { status: 400 }
      );
    }

    const post = db
      .prepare(
        `SELECT p.id, p.author_id, p.status, p.title,
                u.display_name AS captain_name, u.notification_email AS captain_email,
                u.contact_account AS captain_contact, u.contact_type AS captain_contact_type
         FROM posts p
         JOIN users u ON u.id = p.author_id
         WHERE p.id = ?`
      )
      .get(parsed.data.postId) as
      | {
          id: string;
          author_id: string;
          status: string;
          title: string;
          captain_name: string;
          captain_email: string;
          captain_contact: string;
          captain_contact_type: string;
        }
      | undefined;

    if (!post) {
      return NextResponse.json({ error: "目标项目不存在" }, { status: 404 });
    }
    if (post.author_id === user.id) {
      return NextResponse.json({ error: "不能向自己发布的卡片提交申请" }, { status: 400 });
    }
    if (post.status !== "open") {
      return NextResponse.json({ error: "该项目已截止招募" }, { status: 400 });
    }

    const duplicate = db
      .prepare(`SELECT id FROM applications WHERE post_id = ? AND applicant_id = ?`)
      .get(post.id, user.id);
    if (duplicate) {
      return NextResponse.json({ error: "你已经提交过该项目的申请，请耐心等待队长审核" }, { status: 409 });
    }

    const id = `app_${randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO applications (
        id, post_id, applicant_id, role_applied, pitch, portfolio_note,
        status, captain_note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending', '', ?, ?)`
    ).run(
      id,
      post.id,
      user.id,
      parsed.data.roleApplied,
      parsed.data.pitch,
      parsed.data.portfolioNote,
      now,
      now
    );

    const captainEmail = post.captain_email
      ? decryptField(post.captain_email)
      : post.captain_contact_type === "email"
        ? decryptField(post.captain_contact)
        : "";
    notifyNewApplicationAsync(
      captainEmail,
      post.captain_name,
      post.title,
      user.displayName,
      parsed.data.roleApplied
    );

    return NextResponse.json(
      {
        id,
        status: "pending",
        message: "申请已送达队长，审核通过后将自动为你解锁微信号与项目群二维码。",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/applications error:", error);
    return NextResponse.json({ error: "提交申请失败" }, { status: 500 });
  }
}
