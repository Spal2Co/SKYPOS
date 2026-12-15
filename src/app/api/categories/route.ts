import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() { return NextResponse.json({ categories: await prisma.category.findMany({ where: { active: true }, orderBy: { name: 'asc' } }) }); }
export async function POST(request: Request) { try { const b=await request.json(); if(!b.name) return NextResponse.json({message:'กรุณาระบุชื่อหมวดหมู่'},{status:400}); return NextResponse.json(await prisma.category.create({data:{name:String(b.name).trim()}}),{status:201}); } catch { return NextResponse.json({message:'หมวดหมู่นี้มีอยู่แล้ว'},{status:400}); } }
