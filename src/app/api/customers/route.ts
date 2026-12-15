import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() || "";
  const customers = await prisma.customer.findMany({ where: q ? { OR: [{ code: { contains: q } }, { name: { contains: q } }, { phone: { contains: q } }] } : {}, include: { sales: { where: { status: "CONFIRMED" }, select: { total: true, paid: true } }, receivablePayments: { select: { amount: true } } }, orderBy: { name: "asc" } });
  return NextResponse.json(customers.map(c => ({ ...c, creditLimit: Number(c.creditLimit), balance: Number(c.sales.reduce((n, s) => n + Number(s.total) - Number(s.paid), 0) - c.receivablePayments.reduce((n, p) => n + Number(p.amount), 0)) })));
}

export async function POST(request: Request) {
  try { const b = await request.json(); const code = String(b.code || "").trim(); const name = String(b.name || "").trim(); const creditLimit = Number(b.creditLimit || 0); if (!code || !name || !Number.isFinite(creditLimit) || creditLimit < 0) return NextResponse.json({ error: "ข้อมูลลูกค้าไม่ถูกต้อง" }, { status: 400 }); const c = await prisma.customer.create({ data: { code, name, phone: b.phone?.trim() || null, address: b.address?.trim() || null, taxId: b.taxId?.trim() || null, creditLimit, note: b.note?.trim() || null } }); return NextResponse.json({ ...c, creditLimit: Number(c.creditLimit), balance: 0 }); } catch { return NextResponse.json({ error: "บันทึกลูกค้าไม่สำเร็จ" }, { status: 400 }); }
}
