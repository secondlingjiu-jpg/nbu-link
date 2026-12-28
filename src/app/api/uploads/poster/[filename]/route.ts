import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

const SAFE_FILENAME = /^poster_[a-f0-9]{16}\.(png|jpg|webp)$/;
const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const match = filename.match(SAFE_FILENAME);
  if (!match) {
    return NextResponse.json({ error: "无效的海报文件名" }, { status: 400 });
  }

  const filePath = path.join(process.cwd(), "data", "uploads", "posters", filename);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "海报不存在" }, { status: 404 });
  }

  const bytes = fs.readFileSync(filePath);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": MIME_BY_EXT[match[1]] ?? "application/octet-stream",
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
