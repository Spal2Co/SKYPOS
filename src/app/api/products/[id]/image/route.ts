import { NextResponse } from "next/server";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { uploadsDir } from "@/lib/uploads";

const MAX_BYTES = 1_500_000;

// Body: { dataUrl: "data:image/jpeg;base64,..." } (browser already resized it), or { remove: true }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const product = await prisma.product.findUnique({ where: { id }, select: { id: true } });
  if (!product) return NextResponse.json({ error: "ไม่พบสินค้า" }, { status: 404 });

  const file = path.join(uploadsDir(), `${id}.jpg`);
  if (body.remove) {
    await unlink(file).catch(() => {});
    await prisma.product.update({ where: { id }, data: { imageUrl: null } });
    return NextResponse.json({ imageUrl: null });
  }

  const m = typeof body.dataUrl === "string" ? body.dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/) : null;
  if (!m) return NextResponse.json({ error: "ไฟล์รูปไม่ถูกต้อง" }, { status: 400 });
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > MAX_BYTES) return NextResponse.json({ error: "รูปใหญ่เกินไป" }, { status: 400 });

  await mkdir(uploadsDir(), { recursive: true });
  await writeFile(file, buf);
  const imageUrl = `/api/uploads/${id}.jpg?v=${Date.now()}`;
  await prisma.product.update({ where: { id }, data: { imageUrl } });
  return NextResponse.json({ imageUrl });
}
