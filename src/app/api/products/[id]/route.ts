import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { nextBarcode, nextSku } from '@/lib/codes';
import { variantName } from '@/lib/variant';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { uploadsDir } from '@/lib/uploads';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const b = await request.json();
    const data: any = {};
    for (const key of ['sku','name','categoryId','unitId','active']) if (b[key] !== undefined) data[key] = key === 'sku' || key === 'name' ? String(b[key]).trim() : b[key];
    for (const key of ['costPrice','sellingPrice','minStock','reorderPoint']) if (b[key] !== undefined) data[key] = Number(b[key]);
    if (b.cartonSize !== undefined) data.cartonSize = Number(b.cartonSize) > 0 ? Number(b.cartonSize) : null;
    if (b.minPrice !== undefined) data.minPrice = b.minPrice === '' || b.minPrice === null ? null : Number(b.minPrice);
    for (const key of ['groupName','color','size','style']) if (b[key] !== undefined) data[key] = String(b[key] || '').trim() || null;
    // One transaction: a duplicate barcode must not leave the product half-saved or without a barcode
    const product = await prisma.$transaction(async tx => {
      if (data.sku === '') data.sku = await nextSku(tx, data.categoryId ?? (await tx.product.findUniqueOrThrow({ where: { id } })).categoryId);
      if (b.barcode !== undefined) {
        const barcode = String(b.barcode).trim();
        // Unchanged barcode: keep the others (pack barcodes) as they are
        if (!barcode || !(await tx.productBarcode.findFirst({ where: { productId: id, barcode } }))) {
          const value = barcode || await nextBarcode(tx);
          await tx.productBarcode.deleteMany({ where: { productId: id } });
          await tx.productBarcode.create({ data: { productId: id, barcode: value, quantity: 1 } });
        }
      }
      // A grouped product is named after its group and options
      if (['groupName','color','size','style'].some(k => k in data)) {
        const next = { ...(await tx.product.findUniqueOrThrow({ where: { id } })), ...data };
        if (next.groupName) data.name = variantName(next);
      }
      return tx.product.update({ where: { id }, data, include: { category: true, unit: true, barcodes: true } });
    });
    return NextResponse.json(product);
  } catch (e: any) { return NextResponse.json({ message: e?.code === 'P2002' ? 'SKU หรือบาร์โค้ดนี้มีอยู่แล้ว' : 'แก้ไขสินค้าไม่สำเร็จ' }, { status: 400 }); }
}

// Delete only a product that was never used. One with sales, purchases, withdrawals or stock history is kept
// (those records point at it): the page offers "ปิด" (hide from selling) for it instead.
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const gone = await prisma.$transaction(async (tx) => {
      const p = await tx.product.findUnique({ where: { id }, select: { id: true, _count: { select: { saleItems: true, purchaseItems: true, withdrawalItems: true, stockMovements: true } } } });
      if (!p) return 'missing' as const;
      if (Object.values(p._count).some((n) => n > 0)) return 'used' as const;
      await tx.product.delete({ where: { id } });
      return 'ok' as const;
    });
    if (gone === 'missing') return NextResponse.json({ message: 'ไม่พบสินค้า' }, { status: 404 });
    if (gone === 'used') return NextResponse.json({ message: 'สินค้านี้มีประวัติขาย/จัดซื้อ/สต็อกแล้ว ลบไม่ได้ ใช้ปุ่ม "ปิด" เพื่อซ่อนจากหน้าขายแทน' }, { status: 409 });
    await unlink(path.join(uploadsDir(), id + '.jpg')).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ message: 'ลบสินค้าไม่สำเร็จ' }, { status: 400 });
  }
}
