import { NextResponse } from "next/server";
import { StockMovementType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { presentWithdrawal as present, withdrawalInclude as include } from "@/lib/withdrawal";

export async function GET() {
  const rows = await prisma.withdrawal.findMany({ include, orderBy: { createdAt: "desc" }, take: 100 });
  const dests = await prisma.withdrawal.findMany({ select: { destination: true }, orderBy: { createdAt: "desc" }, take: 50 });
  return NextResponse.json({ withdrawals: rows.map(present), destinations: [...new Set(dests.map((d) => d.destination))] });
}

// Body: { destination, note?, items: [{ productId, qty }] }. Stock is deducted in the same transaction.
export async function POST(request: Request) {
  try {
    const b = await request.json();
    const destination = String(b.destination ?? "").trim().slice(0, 60);
    const note = String(b.note ?? "").trim().slice(0, 200) || null;
    if (!destination) return NextResponse.json({ error: "กรุณาระบุปลายทางที่เบิกไป" }, { status: 400 });

    // the same product twice becomes one line
    const wanted = new Map<string, number>();
    for (const i of Array.isArray(b.items) ? b.items : []) {
      const qty = Number(i?.qty);
      if (typeof i?.productId !== "string" || !Number.isFinite(qty) || qty <= 0) return NextResponse.json({ error: "รายการเบิกไม่ถูกต้อง" }, { status: 400 });
      wanted.set(i.productId, Math.round(((wanted.get(i.productId) ?? 0) + qty) * 1000) / 1000);
    }
    if (!wanted.size) return NextResponse.json({ error: "กรุณาเลือกสินค้าที่จะเบิก" }, { status: 400 });

    const w = await prisma.$transaction(async (tx) => {
      const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const prefix = `W-${day}-`;
      const used = await tx.withdrawal.findMany({ where: { docNo: { startsWith: prefix } }, select: { docNo: true } });
      const docNo = prefix + String(used.reduce((m, r) => Math.max(m, Number(r.docNo.slice(prefix.length)) || 0), 0) + 1).padStart(4, "0");

      const created = await tx.withdrawal.create({ data: { docNo, destination, note, items: { create: [...wanted].map(([productId, qty]) => ({ productId, qty })) } } });
      for (const [productId, qty] of wanted) {
        const p = await tx.product.findUnique({ where: { id: productId }, select: { name: true, stockQty: true, active: true } });
        if (!p || !p.active) throw new Error("ไม่พบสินค้าหรือสินค้าถูกปิดใช้งาน");
        const before = Number(p.stockQty), after = Math.round((before - qty) * 1000) / 1000;
        if (after < 0) throw new Error(`${p.name} มีสต็อกไม่พอ (เหลือ ${before})`);
        await tx.product.update({ where: { id: productId }, data: { stockQty: after } });
        await tx.stockMovement.create({ data: { productId, type: StockMovementType.TRANSFER_OUT, qty, balanceBefore: before, balanceAfter: after, referenceType: "WITHDRAWAL", referenceId: created.id, note: `${docNo} → ${destination}` } });
      }
      return tx.withdrawal.findUniqueOrThrow({ where: { id: created.id }, include });
    });
    return NextResponse.json(present(w), { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "บันทึกการเบิกไม่สำเร็จ" }, { status: 400 });
  }
}
