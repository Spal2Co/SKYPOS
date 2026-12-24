import { NextResponse } from "next/server";
import { StockMovementType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { presentWithdrawal as present, withdrawalInclude as include } from "@/lib/withdrawal";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = await prisma.withdrawal.findFirst({ where: { OR: [{ id }, { docNo: id }] }, include });
  if (!w) return NextResponse.json({ error: "ไม่พบใบเบิก" }, { status: 404 });
  const shop = await prisma.setting.findMany({ where: { key: { in: ["shopName"] } } });
  return NextResponse.json({ ...present(w), shop: Object.fromEntries(shop.map((x) => [x.key, x.value])) });
}

// Cancel a withdrawal: the goods are back, stock is returned
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const b = await request.json().catch(() => ({}));
    if (b.action !== "cancel") return NextResponse.json({ error: "ไม่รองรับคำสั่งนี้" }, { status: 400 });
    await prisma.$transaction(async (tx) => {
      const w = await tx.withdrawal.findUnique({ where: { id }, include: { items: true } });
      if (!w) throw new Error("ไม่พบใบเบิก");
      if (w.status === "CANCELLED") throw new Error("ใบเบิกนี้ถูกยกเลิกไปแล้ว");
      // flip the status first: a second concurrent cancel then finds nothing to cancel
      const flipped = await tx.withdrawal.updateMany({ where: { id, status: "CONFIRMED" }, data: { status: "CANCELLED", voidedAt: new Date() } });
      if (flipped.count !== 1) throw new Error("ใบเบิกนี้ถูกยกเลิกไปแล้ว");
      for (const i of w.items) {
        const p = await tx.product.findUniqueOrThrow({ where: { id: i.productId }, select: { stockQty: true } });
        const qty = Number(i.qty), before = Number(p.stockQty), after = Math.round((before + qty) * 1000) / 1000;
        await tx.product.update({ where: { id: i.productId }, data: { stockQty: after } });
        await tx.stockMovement.create({ data: { productId: i.productId, type: StockMovementType.TRANSFER_CANCEL, qty, balanceBefore: before, balanceAfter: after, referenceType: "WITHDRAWAL", referenceId: id, note: `ยกเลิก ${w.docNo}` } });
      }
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "ยกเลิกไม่สำเร็จ" }, { status: 400 });
  }
}
