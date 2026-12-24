import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { nextBarcode, nextSku } from '@/lib/codes';
import { variantName } from '@/lib/variant';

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
