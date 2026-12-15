import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const b = await request.json();
    const data: any = {};
    for (const key of ['sku','name','categoryId','unitId','active']) if (b[key] !== undefined) data[key] = key === 'sku' || key === 'name' ? String(b[key]).trim() : b[key];
    for (const key of ['costPrice','sellingPrice','minStock','reorderPoint']) if (b[key] !== undefined) data[key] = Number(b[key]);
    if (b.minPrice !== undefined) data.minPrice = b.minPrice === '' || b.minPrice === null ? null : Number(b.minPrice);
    const product = await prisma.product.update({ where: { id }, data, include: { category: true, unit: true, barcodes: true } });
    if (b.barcode !== undefined) {
      const barcode = String(b.barcode).trim();
      await prisma.productBarcode.deleteMany({ where: { productId: id } });
      if (barcode) await prisma.productBarcode.create({ data: { productId: id, barcode, quantity: 1 } });
    }
    return NextResponse.json(product);
  } catch (e: any) { return NextResponse.json({ message: e?.code === 'P2002' ? 'SKU หรือบาร์โค้ดนี้มีอยู่แล้ว' : 'แก้ไขสินค้าไม่สำเร็จ' }, { status: 400 }); }
}
