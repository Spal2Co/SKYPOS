import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q')?.trim() || '';
  const suppliers = await prisma.supplier.findMany({
    where: q ? { OR: [{ name: { contains: q } }, { code: { contains: q } }, { phone: { contains: q } }] } : {},
    orderBy: { name: 'asc' },
  });
  return NextResponse.json(suppliers);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!code || !name) return NextResponse.json({ error: 'กรุณาระบุรหัสและชื่อซัพพลายเออร์' }, { status: 400 });
    const supplier = await prisma.supplier.create({
      data: { code, name, phone: body.phone?.trim() || null, address: body.address?.trim() || null, taxId: body.taxId?.trim() || null, note: body.note?.trim() || null },
    });
    return NextResponse.json(supplier, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'สร้างซัพพลายเออร์ไม่สำเร็จ' }, { status: 400 });
  }
}
