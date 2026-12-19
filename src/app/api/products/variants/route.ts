import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nextBarcode, nextSku } from "@/lib/codes";
import { variantName } from "@/lib/variant";

const MAX = 100;
const list = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map((s) => String(s).trim()).filter(Boolean))];

// Admin only (src/proxy.ts). Creates every style × size × color combination that does not exist yet.
export async function POST(request: Request) {
  const b = await request.json().catch(() => ({}));
  const groupName = String(b.groupName || "").trim();
  if (!groupName || !b.categoryId || !b.unitId) return NextResponse.json({ message: "กรุณากรอกชื่อสินค้าหลัก หมวดหมู่ และหน่วย" }, { status: 400 });
  const [styles, sizes, colors] = [list(b.styles), list(b.sizes), list(b.colors)];
  if (!styles.length && !sizes.length && !colors.length) return NextResponse.json({ message: "กรอกสี ขนาด หรือแบบ อย่างน้อย 1 อย่าง" }, { status: 400 });
  const or = (a: string[]) => (a.length ? a : [null]);
  const combos = or(styles).flatMap((style) => or(sizes).flatMap((size) => or(colors).map((color) => ({ style, size, color }))));
  if (combos.length > MAX) return NextResponse.json({ message: `สร้างได้ครั้งละไม่เกิน ${MAX} ตัว (ตอนนี้ ${combos.length})` }, { status: 400 });
  const price = { costPrice: Number(b.costPrice || 0), sellingPrice: Number(b.sellingPrice || 0), reorderPoint: Number(b.reorderPoint || 0) };
  if (Object.values(price).some((n) => !Number.isFinite(n) || n < 0)) return NextResponse.json({ message: "ราคา/จำนวนไม่ถูกต้อง" }, { status: 400 });

  try {
    const created = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findMany({ where: { groupName }, select: { style: true, size: true, color: true } });
      const key = (v: { style: string | null; size: string | null; color: string | null }) => JSON.stringify([v.style, v.size, v.color]);
      const have = new Set(existing.map(key));
      let n = 0;
      for (const v of combos) {
        if (have.has(key(v))) continue;
        await tx.product.create({ data: { ...v, ...price, groupName, name: variantName({ groupName, ...v }), categoryId: b.categoryId, unitId: b.unitId, sku: await nextSku(tx, b.categoryId), barcodes: { create: { barcode: await nextBarcode(tx), quantity: 1 } } } });
        n++;
      }
      return n;
    }, { timeout: 60_000 });
    return NextResponse.json({ created, skipped: combos.length - created }, { status: 201 });
  } catch { return NextResponse.json({ message: "เพิ่มสินค้าไม่สำเร็จ" }, { status: 400 }); }
}
