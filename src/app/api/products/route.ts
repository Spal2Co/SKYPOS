import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/lib/auth';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const activeOnly = searchParams.get('active') === 'true';
  const products = await prisma.product.findMany({ where: activeOnly ? { active: true } : undefined, include: { category: true, unit: true, barcodes: true }, orderBy: { name: 'asc' }, take: 500 });
  const admin = await isAdminAuthenticated();
  return NextResponse.json({ products: products.map(p => ({ ...p, costPrice: admin ? Number(p.costPrice) : 0, sellingPrice: Number(p.sellingPrice), minPrice: p.minPrice === null ? null : Number(p.minPrice), stockQty: Number(p.stockQty), minStock: Number(p.minStock), reorderPoint: Number(p.reorderPoint), barcodes: p.barcodes.map(b => ({ ...b, quantity: Number(b.quantity) })) })) });
}

export async function POST(request: Request) {
  try {
    const b = await request.json();
    if (!b.sku || !b.name || !b.categoryId || !b.unitId) return NextResponse.json({ message: 'กรุณากรอกข้อมูลที่จำเป็น' }, { status: 400 });
    const product = await prisma.product.create({ data: { sku: String(b.sku).trim(), name: String(b.name).trim(), categoryId: b.categoryId, unitId: b.unitId, costPrice: Number(b.costPrice || 0), sellingPrice: Number(b.sellingPrice || 0), minPrice: b.minPrice === '' ? null : Number(b.minPrice), minStock: Number(b.minStock || 0), reorderPoint: Number(b.reorderPoint || 0), barcodes: b.barcode ? { create: { barcode: String(b.barcode).trim(), quantity: 1 } } : undefined }, include: { category: true, unit: true, barcodes: true } });
    return NextResponse.json(product, { status: 201 });
  } catch (e: any) { return NextResponse.json({ message: e?.code === 'P2002' ? 'SKU หรือบาร์โค้ดนี้มีอยู่แล้ว' : 'เพิ่มสินค้าไม่สำเร็จ' }, { status: 400 }); }
}
