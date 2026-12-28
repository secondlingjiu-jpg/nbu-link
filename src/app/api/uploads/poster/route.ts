import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "upload_poster", 15, 60_000);
  if (limited) return limited;

  try {
    const db = getDb();
    const user = await getCurrentUser(db);
    if (!user) {
      return NextResponse.json({ error: "请先登录后再上传海报" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "请选择图片文件" }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "仅支持 PNG、JPG、WebP 格式图片" },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "海报图片大小需在 5MB 以内" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadDir = path.join(process.cwd(), "data", "uploads", "posters");
    fs.mkdirSync(uploadDir, { recursive: true });

    const filename = `poster_${randomUUID().replace(/-/g, "").slice(0, 16)}.${ext}`;
    fs.writeFileSync(path.join(uploadDir, filename), buffer);

    db.prepare(
      `INSERT INTO poster_uploads (filename, owner_id, post_id, mime_type, created_at)
       VALUES (?, ?, NULL, ?, ?)`
    ).run(filename, user.id, file.type, new Date().toISOString());

    return NextResponse.json(
      {
        filename,
        url: `/api/uploads/poster/${filename}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/uploads/poster error:", error);
    return NextResponse.json({ error: "海报上传失败，请重试" }, { status: 500 });
  }
}
