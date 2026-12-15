import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await prisma.sale.findFirst({
    where: { OR: [{ id }, { receiptNo: id }] },
    include: { customer: true, user: { select: { name: true } }, payments: true, items: { include: { product: { select: { name: true, sku: true, unit: true } } } } },
  });
  if (!s) return NextResponse.json({ error: "ไม่พบใบเสร็จ" }, { status: 404 });
  const shop = await prisma.setting.findMany();
  return NextResponse.json({
    receiptNo: s.receiptNo, createdAt: s.createdAt, status: s.status, cashier: s.user.name,
    customer: s.customer ? { code: s.customer.code, name: s.customer.name, phone: s.customer.phone, address: s.customer.address } : null,
    subtotal: Number(s.subtotal), discount: Number(s.discount), total: Number(s.total), paid: Number(s.paid), change: Number(s.change),
    items: s.items.map((i) => ({ name: i.product.name, sku: i.product.sku, unit: i.product.unit.symbol || i.product.unit.name, qty: Number(i.qty), unitPrice: Number(i.unitPrice), total: Number(i.total) })),
    payments: s.payments.map((p) => ({ method: p.method, amount: Number(p.amount) })),
    shop: Object.fromEntries(shop.map((x) => [x.key, x.value])),
  });
}
