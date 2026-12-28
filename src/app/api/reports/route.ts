import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { parseJsonBody } from "@/lib/validation";

const reportSchema = z.object({
  postId: z.string().trim().min(1),
  reason: z.enum(["广告引流", "信息虚假", "冒充导师/团队", "不当言论", "其他"]),
  detail: z.string().trim().max(300).default(""),
});

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "report", 10, 60_000);
  if (limited) return limited;

  try {
    const db = getDb();
    const user = await getCurrentUser(db);
    if (!user) {
      return NextResponse.json({ error: "请先登录后再举报" }, { status: 401 });
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
    }
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "请选择举报原因" }, { status: 400 });
    }

    const post = db
      .prepare(`SELECT id, author_id FROM posts WHERE id = ?`)
      .get(parsed.data.postId) as { id: string; author_id: string } | undefined;
    if (!post) {
      return NextResponse.json({ error: "内容不存在" }, { status: 404 });
    }
    if (post.author_id === user.id) {
      return NextResponse.json({ error: "无需举报自己发布的内容，可直接删除" }, { status: 400 });
    }

    const duplicate = db
      .prepare(`SELECT id FROM reports WHERE post_id = ? AND reporter_id = ?`)
      .get(post.id, user.id);
    if (duplicate) {
      return NextResponse.json({ error: "你已举报过该内容，我们会尽快核查" }, { status: 409 });
    }

    const id = `rpt_${randomUUID().slice(0, 10)}`;
    db.prepare(
      `INSERT INTO reports (id, post_id, reporter_id, reason, detail, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`
    ).run(id, post.id, user.id, parsed.data.reason, parsed.data.detail, new Date().toISOString());

    // Auto-close post if 3 or more distinct users report it
    const reportCount = (
      db
        .prepare(`SELECT COUNT(*) AS count FROM reports WHERE post_id = ? AND status = 'open'`)
        .get(post.id) as { count: number }
    ).count;

    if (reportCount >= 3) {
      db.prepare(`UPDATE posts SET status = 'closed', moderation_locked = 1 WHERE id = ?`).run(
        post.id
      );
    }

    return NextResponse.json(
      { id, message: "举报已记录，感谢共同维护宁大广场秩序。" },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json({ error: "提交举报失败" }, { status: 500 });
  }
}
