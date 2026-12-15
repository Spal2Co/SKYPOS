import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try { const b=await request.json(); const customerId=String(b.customerId||""); const amount=Number(b.amount); if(!customerId||!Number.isFinite(amount)||amount<=0) return NextResponse.json({error:"ข้อมูลชำระหนี้ไม่ถูกต้อง"},{status:400}); const c=await prisma.customer.findUnique({where:{id:customerId}}); if(!c) return NextResponse.json({error:"ไม่พบลูกค้า"},{status:404}); const p=await prisma.receivablePayment.create({data:{customerId,amount,method:b.method||"CASH",reference:b.reference?.trim()||null,note:b.note?.trim()||null}}); return NextResponse.json({id:p.id,amount:Number(p.amount)}); } catch { return NextResponse.json({error:"บันทึกการชำระหนี้ไม่สำเร็จ"},{status:400}); }
}
