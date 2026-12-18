import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const used = await prisma.product.count({ where: { categoryId: id } });
  if (used) return NextResponse.json({ message: `ลบไม่ได้ มีสินค้าใช้อยู่ ${used} รายการ` }, { status: 409 });
  await prisma.category.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
