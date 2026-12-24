import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isStaffAuthenticated } from '@/lib/auth';
import { nextBarcode, nextSku } from '@/lib/codes';
import { variantName } from '@/lib/variant';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const activeOnly = searchParams.get('active') === 'true';
  const products = await prisma.product.findMany({ where: activeOnly ? { active: true } : undefined, include: { category: true, unit: true, barcodes: true }, orderBy: { name: 'asc' } });
  const admin = await isStaffAuthenticated();
  return NextResponse.json({ products: products.map(p => ({ ...p, costPrice: admin ? Number(p.costPrice) : 0, sellingPrice: Number(p.sellingPrice), minPrice: p.minPrice === null ? null : Number(p.minPrice), stockQty: Number(p.stockQty), minStock: Number(p.minStock), cartonSize: p.cartonSize === null ? null : Number(p.cartonSize), reorderPoint: Number(p.reorderPoint), barcodes: p.barcodes.map(b => ({ ...b, quantity: Number(b.quantity) })) })) });
}

export async function POST(request: Request) {
  try {
    const b = await request.json();
    const v = Object.fromEntries(['groupName', 'color', 'size', 'style'].map(k => [k, String(b[k] || '').trim() || null]));
    if (v.groupName) b.name = variantName(v);
    if (!b.name || !b.categoryId || !b.unitId) return NextResponse.json({ message: 'กรุณากรอกข้อมูลที่จำเป็น' }, { status: 400 });
    // Blank SKU / barcode are generated
    const product = await prisma.$transaction(async tx => tx.product.create({ data: { ...v, sku: String(b.sku || '').trim() || await nextSku(tx, b.categoryId), name: String(b.name).trim(), categoryId: b.categoryId, unitId: b.unitId, costPrice: Number(b.costPrice || 0), sellingPrice: Number(b.sellingPrice || 0), minPrice: b.minPrice === '' ? null : Number(b.minPrice), minStock: Number(b.minStock || 0), cartonSize: Number(b.cartonSize) > 0 ? Number(b.cartonSize) : null, reorderPoint: Number(b.reorderPoint || 0), barcodes: { create: { barcode: String(b.barcode || '').trim() || await nextBarcode(tx), quantity: 1 } } }, include: { category: true, unit: true, barcodes: true } }));
    return NextResponse.json(product, { status: 201 });
  } catch (e: any) { return NextResponse.json({ message: e?.code === 'P2002' ? 'SKU หรือบาร์โค้ดนี้มีอยู่แล้ว' : 'เพิ่มสินค้าไม่สำเร็จ' }, { status: 400 }); }
}
