import { NextResponse } from "next/server";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { uploadsDir } from "@/lib/uploads";
import { QR_FILE } from "@/lib/shop-qr";

const MAX_BYTES = 1_500_000;

// Admin only (src/proxy.ts). Body: { dataUrl: "data:image/jpeg;base64,..." } or { remove: true }
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const file = path.join(uploadsDir(), QR_FILE);
  if (body.remove) {
    await unlink(file).catch(() => {});
    return NextResponse.json({ ok: true });
  }
  const m = typeof body.dataUrl === "string" ? body.dataUrl.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/) : null;
  if (!m) return NextResponse.json({ error: "ไฟล์รูปไม่ถูกต้อง" }, { status: 400 });
  const buf = Buffer.from(m[1], "base64");
  if (buf.length > MAX_BYTES) return NextResponse.json({ error: "รูปใหญ่เกินไป" }, { status: 400 });
  await mkdir(uploadsDir(), { recursive: true });
  await writeFile(file, buf);
  return NextResponse.json({ ok: true });
}
