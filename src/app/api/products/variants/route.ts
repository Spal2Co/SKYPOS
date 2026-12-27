import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nextBarcode, nextSku } from "@/lib/codes";
import { parseOption, variantName } from "@/lib/variant";

const MAX = 100;
// options may carry their own price: "เล็ก=190"
const list = (v: unknown) => { const seen = new Map<string, number | null>(); for (const s of Array.isArray(v) ? v : []) { const o = parseOption(String(s)); if (o.label && !seen.has(o.label)) seen.set(o.label, o.price); } return [...seen].map(([label, price]) => ({ label, price })); };

// Admin only (src/proxy.ts). Creates every style × size × color combination that does not exist yet.
export async function POST(request: Request) {
  const b = await request.json().catch(() => ({}));
  const groupName = String(b.groupName || "").trim();
  if (!groupName || !b.categoryId || !b.unitId) return NextResponse.json({ message: "กรุณากรอกชื่อสินค้าหลัก หมวดหมู่ และหน่วย" }, { status: 400 });
  const [styles, sizes, colors] = [list(b.styles), list(b.sizes), list(b.colors)];
  if (!styles.length && !sizes.length && !colors.length) return NextResponse.json({ message: "กรอกสี ขนาด หรือแบบ อย่างน้อย 1 อย่าง" }, { status: 400 });
  type Opt = { label: string; price: number | null } | null;
  const or = (a: { label: string; price: number | null }[]): Opt[] => (a.length ? a : [null]);
  const combos = or(styles).flatMap((style) => or(sizes).flatMap((size) => or(colors).map((color) => ({ style: style?.label ?? null, size: size?.label ?? null, color: color?.label ?? null, own: [size?.price, color?.price, style?.price].find((p) => p != null) ?? null }))));
  if (combos.length > MAX) return NextResponse.json({ message: `สร้างได้ครั้งละไม่เกิน ${MAX} ตัว (ตอนนี้ ${combos.length})` }, { status: 400 });
  const price = { costPrice: Number(b.costPrice || 0), sellingPrice: Number(b.sellingPrice || 0), reorderPoint: Number(b.reorderPoint || 0) };
  if (Object.values(price).some((n) => !Number.isFinite(n) || n < 0)) return NextResponse.json({ message: "ราคา/จำนวนไม่ถูกต้อง" }, { status: 400 });

  try {
    const created = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findMany({ where: { groupName }, select: { style: true, size: true, color: true } });
      const key = (v: { style: string | null; size: string | null; color: string | null }) => JSON.stringify([v.style, v.size, v.color]);
      const have = new Set(existing.map(key));
      const ids: string[] = [];
      for (const v of combos) {
        if (have.has(key(v))) continue;
        const { own, ...fields } = v;
        const made = await tx.product.create({ data: { ...fields, ...price, ...(own !== null ? { sellingPrice: own } : {}), groupName, name: variantName({ groupName, ...fields }), categoryId: b.categoryId, unitId: b.unitId, sku: await nextSku(tx, b.categoryId), barcodes: { create: { barcode: await nextBarcode(tx), quantity: 1 } } } });
        ids.push(made.id);
      }
      return ids;
    }, { timeout: 60_000 });
    return NextResponse.json({ created: created.length, ids: created, skipped: combos.length - created.length }, { status: 201 });
  } catch { return NextResponse.json({ message: "เพิ่มสินค้าไม่สำเร็จ" }, { status: 400 }); }
}
