import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() { return NextResponse.json({ units: await prisma.unit.findMany({ orderBy: { name: 'asc' } }) }); }
export async function POST(request: Request) { try { const b=await request.json(); if(!b.name) return NextResponse.json({message:'กรุณาระบุชื่อหน่วย'},{status:400}); return NextResponse.json(await prisma.unit.create({data:{name:String(b.name).trim(),symbol:b.symbol?String(b.symbol).trim():null}}),{status:201}); } catch { return NextResponse.json({message:'หน่วยนี้มีอยู่แล้ว'},{status:400}); } }
