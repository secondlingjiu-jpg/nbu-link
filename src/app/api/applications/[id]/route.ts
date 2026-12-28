import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth";
import { decryptField } from "@/lib/crypto";
import { notifyApplicationApprovedAsync } from "@/lib/mailer";
import { checkRateLimit } from "@/lib/rateLimit";
import { parseJsonBody, reviewApplicationSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const limited = checkRateLimit(request, "review_app", 30, 60_000);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const db = getDb();
    const user = await getCurrentUser(db);
    if (!user) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
    }
    const parsed = reviewApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "审核参数有误" },
        { status: 400 }
      );
    }

    const row = db
      .prepare(
        `SELECT a.id, a.post_id, a.status AS current_status,
                p.author_id, p.kind, p.title AS post_title, p.team_size_current, p.team_size_target,
                u.display_name AS applicant_name, u.notification_email AS applicant_email,
                u.contact_account AS applicant_contact, u.contact_type AS applicant_contact_type
         FROM applications a
         JOIN posts p ON p.id = a.post_id
         JOIN users u ON u.id = a.applicant_id
         WHERE a.id = ?`
      )
      .get(id) as
      | {
          id: string;
          post_id: string;
          current_status: string;
          author_id: string;
          kind: string;
          post_title: string;
          team_size_current: number;
          team_size_target: number;
          applicant_name: string;
          applicant_email: string;
          applicant_contact: string;
          applicant_contact_type: string;
        }
      | undefined;

    if (!row) {
      return NextResponse.json({ error: "未找到该申请记录" }, { status: 404 });
    }
    if (row.author_id !== user.id) {
      return NextResponse.json({ error: "只有项目队长可以审核该申请" }, { status: 403 });
    }
    if (row.current_status !== "pending") {
      return NextResponse.json(
        { error: "该申请已完成审核，不可重复修改状态" },
        { status: 409 }
      );
    }
    if (
      parsed.data.status === "approved" &&
      row.kind === "recruit" &&
      row.team_size_current >= row.team_size_target
    ) {
      return NextResponse.json(
        { error: "团队人数已满，无法继续通过申请" },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    db.exec("BEGIN");
    try {
      const updated = db
        .prepare(
          `UPDATE applications
           SET status = ?, captain_note = ?, updated_at = ?
           WHERE id = ? AND status = 'pending'`
        )
        .run(parsed.data.status, parsed.data.captainNote, now, id);

      if (Number(updated.changes) === 0) {
        db.exec("ROLLBACK");
        return NextResponse.json({ error: "该申请已被处理" }, { status: 409 });
      }

      if (parsed.data.status === "approved" && row.kind === "recruit") {
        const nextSize = row.team_size_current + 1;
        const autoClose = nextSize >= row.team_size_target ? "closed" : "open";
        db.prepare(
          `UPDATE posts SET team_size_current = ?, status = ? WHERE id = ?`
        ).run(nextSize, autoClose, row.post_id);
      }

      db.exec("COMMIT");
    } catch (txErr) {
      db.exec("ROLLBACK");
      throw txErr;
    }

    if (parsed.data.status === "approved") {
      const applicantEmail = row.applicant_email
        ? decryptField(row.applicant_email)
        : row.applicant_contact_type === "email"
          ? decryptField(row.applicant_contact)
          : "";
      notifyApplicationApprovedAsync(
        applicantEmail,
        row.applicant_name,
        row.post_title,
        parsed.data.captainNote
      );
    }

    return NextResponse.json({
      id,
      status: parsed.data.status,
      captainNote: parsed.data.captainNote,
      message:
        parsed.data.status === "approved"
          ? "已通过申请，系统已自动向申请人解锁联系方式。"
          : "已标记为暂不合适。",
    });
  } catch (error) {
    console.error("PATCH /api/applications/[id] error:", error);
    return NextResponse.json({ error: "审核操作失败" }, { status: 500 });
  }
}
