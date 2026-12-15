import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { counterUser } from "@/lib/session";
import { PaymentMethod, StockMovementType } from "@prisma/client";

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const METHODS = new Set<string>(Object.values(PaymentMethod));

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() || "";
  const sales = await prisma.sale.findMany({
    where: q ? { OR: [{ receiptNo: { contains: q } }, { user: { name: { contains: q } } }, { customer: { name: { contains: q } } }] } : {},
    include: {
      user: { select: { name: true, username: true, role: true } },
      customer: true,
      items: { include: { product: { select: { name: true, sku: true, unit: true } } } },
      payments: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json(sales.map((s) => ({
    ...s,
    subtotal: Number(s.subtotal), discount: Number(s.discount), total: Number(s.total), paid: Number(s.paid), change: Number(s.change),
    customer: s.customer ? { ...s.customer, creditLimit: Number(s.customer.creditLimit) } : null,
    items: s.items.map((i) => ({ ...i, qty: Number(i.qty), unitPrice: Number(i.unitPrice), discount: Number(i.discount), total: Number(i.total) })),
    payments: s.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
  })));
}

type Line = { productId: string; qty: number; unitPrice?: number };
type Pay = { method: string; amount: number; reference?: string };

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const lines: Line[] = Array.isArray(body.items) ? body.items : [];
    const pays: Pay[] = Array.isArray(body.payments) ? body.payments : [];
    const billDiscount = round2(Number(body.discount) || 0);
    const customerId: string | null = typeof body.customerId === "string" && body.customerId ? body.customerId : null;
    if (!lines.length || billDiscount < 0) return NextResponse.json({ error: "ข้อมูลการขายไม่ถูกต้อง" }, { status: 400 });

    const user = await counterUser();

    const sale = await prisma.$transaction(async (tx) => {
      // Merge duplicate products
      const wanted = new Map<string, number>();
      for (const l of lines) {
        const qty = Number(l.qty);
        if (typeof l.productId !== "string" || !Number.isFinite(qty) || qty <= 0) throw new Error("รายการสินค้าไม่ถูกต้อง");
        wanted.set(l.productId, (wanted.get(l.productId) || 0) + qty);
      }
      const products = await tx.product.findMany({ where: { id: { in: [...wanted.keys()] }, active: true } });
      const byId = new Map(products.map((p) => [p.id, p]));

      const items: { productId: string; qty: number; unitPrice: number; discount: number; total: number }[] = [];
      let subtotal = 0;
      for (const [id, qty] of wanted) {
        const p = byId.get(id);
        if (!p) throw new Error("ไม่พบสินค้าหรือถูกปิดใช้งาน");
        if (Number(p.stockQty) < qty) throw new Error(`สินค้า ${p.name} มีไม่พอ (เหลือ ${Number(p.stockQty)})`);
        const unitPrice = Number(p.sellingPrice);
        const total = round2(unitPrice * qty);
        subtotal = round2(subtotal + total);
        items.push({ productId: id, qty, unitPrice, discount: 0, total });
      }
      if (billDiscount > subtotal) throw new Error("ส่วนลดมากกว่ายอดรวม");
      const total = round2(subtotal - billDiscount);

      // Payments: CREDIT = owed by customer; everything else is money received.
      let creditAmt = 0;
      let received = 0;
      let cashReceived = 0;
      const payRows: { method: PaymentMethod; amount: number; reference: string | null }[] = [];
      for (const p of pays) {
        const amount = round2(Number(p.amount));
        if (!METHODS.has(p.method) || !Number.isFinite(amount) || amount <= 0) throw new Error("ข้อมูลการชำระเงินไม่ถูกต้อง");
        if (p.method === "CREDIT") creditAmt = round2(creditAmt + amount);
        else { received = round2(received + amount); if (p.method === "CASH") cashReceived = round2(cashReceived + amount); }
        payRows.push({ method: p.method as PaymentMethod, amount, reference: p.reference?.trim() || null });
      }
      if (round2(received + creditAmt) < total) throw new Error("ยอดชำระน้อยกว่ายอดขาย");
      const change = round2(received + creditAmt - total);
      if (change > cashReceived) throw new Error("เงินทอนเกินเงินสดที่รับ");

      if (customerId) {
        const c = await tx.customer.findUnique({ where: { id: customerId } });
        if (!c || !c.active) throw new Error("ไม่พบลูกค้า");
        if (creditAmt > 0) {
          const [sold, paid] = await Promise.all([
            tx.sale.findMany({ where: { customerId, status: "CONFIRMED" }, select: { total: true, paid: true } }),
            tx.receivablePayment.aggregate({ where: { customerId }, _sum: { amount: true } }),
          ]);
          const owed = sold.reduce((n, s) => n + Number(s.total) - Number(s.paid), 0) - Number(paid._sum.amount ?? 0);
          if (Number(c.creditLimit) > 0 && owed + creditAmt > Number(c.creditLimit)) throw new Error(`เกินวงเงินเครดิตลูกค้า (ค้างอยู่ ${owed.toFixed(2)})`);
          if (Number(c.creditLimit) <= 0) throw new Error("ลูกค้ารายนี้ไม่มีวงเงินเครดิต");
        }
      } else if (creditAmt > 0) throw new Error("ขายเชื่อต้องเลือกลูกค้าประจำ");

      // Sequential daily receipt number: R-YYYYMMDD-0001
      const now = new Date();
      const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
      const prefix = `R-${day}-`;
      const todayCount = await tx.sale.count({ where: { receiptNo: { startsWith: prefix } } });
      const receiptNo = `${prefix}${String(todayCount + 1).padStart(4, "0")}`;

      // "paid" = amount settled on the bill (excludes credit and change)
      const paidOnBill = round2(total - creditAmt);
      const sale = await tx.sale.create({
        data: {
          receiptNo, userId: user.id, customerId, status: "CONFIRMED",
          subtotal, discount: billDiscount, total, paid: paidOnBill, change,
          items: { create: items },
          payments: { create: payRows.map((r) => (r.method === "CASH" ? { ...r, amount: round2(r.amount - change) } : r)) },
        },
      });

      for (const it of items) {
        const before = Number(byId.get(it.productId)!.stockQty);
        const upd = await tx.product.updateMany({ where: { id: it.productId, stockQty: { gte: it.qty } }, data: { stockQty: { decrement: it.qty } } });
        if (upd.count !== 1) throw new Error("สต็อกเปลี่ยนแปลง กรุณาลองใหม่");
        await tx.stockMovement.create({
          data: { productId: it.productId, type: StockMovementType.SALE, qty: it.qty, balanceBefore: before, balanceAfter: before - it.qty, referenceType: "SALE", referenceId: sale.id, note: receiptNo },
        });
      }
      return sale;
    });
    return NextResponse.json({ receiptNo: sale.receiptNo, saleId: sale.id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "บันทึกการขายไม่สำเร็จ" }, { status: 400 });
  }
}
