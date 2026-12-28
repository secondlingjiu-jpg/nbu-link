import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth";

const SAFE_FILENAME = /^qr_[a-f0-9]{16}\.(png|jpg|webp)$/;

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!SAFE_FILENAME.test(filename)) {
    return NextResponse.json({ error: "无效的文件名" }, { status: 400 });
  }

  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const record = db
    .prepare(`SELECT filename, owner_id, post_id, mime_type FROM qr_uploads WHERE filename = ?`)
    .get(filename) as
    | { filename: string; owner_id: string; post_id: string | null; mime_type: string }
    | undefined;

  if (!record) {
    return NextResponse.json({ error: "二维码不存在" }, { status: 404 });
  }

  const isOwner = record.owner_id === user.id;
  let isApprovedApplicant = false;
  if (!isOwner && record.post_id) {
    const approved = db
      .prepare(
        `SELECT 1 FROM applications
         WHERE post_id = ? AND applicant_id = ? AND status = 'approved'`
      )
      .get(record.post_id, user.id);
    isApprovedApplicant = Boolean(approved);
  }

  if (!isOwner && !isApprovedApplicant) {
    return NextResponse.json({ error: "仅队长审核通过后可查看群二维码" }, { status: 403 });
  }

  const filePath = path.join(process.cwd(), "data", "uploads", "qr", filename);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "文件已丢失" }, { status: 404 });
  }

  const bytes = fs.readFileSync(filePath);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": record.mime_type,
      "Cache-Control": "private, max-age=300",
    },
  });
}
