import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { nextCategoryCode } from '@/lib/codes';

export async function GET() {
  return NextResponse.json({ categories: await prisma.category.findMany({ where: { active: true }, orderBy: { name: 'asc' }, include: { _count: { select: { products: true } } } }) });
}

export async function POST(request: Request) {
  try {
    const b = await request.json();
    const name = String(b.name || '').trim();
    const code = String(b.code || '').trim().toUpperCase();
    if (!name) return NextResponse.json({ message: 'กรุณาระบุชื่อหมวดหมู่' }, { status: 400 });
    if (code && !/^[A-Z0-9]{1,6}$/.test(code)) return NextResponse.json({ message: 'รหัสหมวดใช้ A-Z หรือ 0-9 ไม่เกิน 6 ตัว' }, { status: 400 });
    const category = await prisma.$transaction(async tx => tx.category.create({ data: { name, code: code || await nextCategoryCode(tx) } }));
    return NextResponse.json(category, { status: 201 });
  } catch { return NextResponse.json({ message: 'ชื่อหรือรหัสหมวดหมู่นี้มีอยู่แล้ว' }, { status: 400 }); }
}
