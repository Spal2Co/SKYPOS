import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { StockMovementType } from '@prisma/client';
import { counterUser } from '@/lib/session';

function purchaseNo() { return `PO-${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 17)}`; }

export async function GET() {
  const purchases = await prisma.purchase.findMany({ include: { supplier: true, items: { include: { product: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
  return NextResponse.json(purchases.map((p) => ({ ...p, subtotal: Number(p.subtotal), discount: Number(p.discount), total: Number(p.total), items: p.items.map((i) => ({ ...i, qty: Number(i.qty), unitCost: Number(i.unitCost), total: Number(i.total) })) })));
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const supplierId = typeof body.supplierId === 'string' ? body.supplierId : '';
    const items = (Array.isArray(body.items) ? body.items : []) as Array<{ productId: string; qty: number; unitCost: number }>;
    if (!supplierId || !items.length) return NextResponse.json({ error: 'กรุณาเลือกซัพพลายเออร์และสินค้า' }, { status: 400 });

// no user row exists on a fresh shop database until the first sale (must run outside the transaction: SQLite single writer)
    const user = await counterUser();
    const result = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({ where: { id: supplierId } });
      if (!supplier || !supplier.active) throw new Error('ไม่พบซัพพลายเออร์');
      const ids = [...new Set(items.map((i: { productId: string }) => i.productId))];
      const products = await tx.product.findMany({ where: { id: { in: ids }, active: true } });
      const byId = new Map(products.map((p) => [p.id, p]));
      const purchaseItems: { productId: string; qty: number; unitCost: number; total: number }[] = [];
      let subtotal = 0;
      for (const item of items) {
        const product = byId.get(item.productId);
        const qty = Number(item.qty); const unitCost = Number(item.unitCost);
        if (!product || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unitCost) || unitCost < 0) throw new Error('รายการจัดซื้อไม่ถูกต้อง');
        const total = qty * unitCost; subtotal += total;
        purchaseItems.push({ productId: product.id, qty, unitCost, total });
      }
      const discount = Math.max(0, Number(body.discount) || 0);
      const total = Math.max(0, subtotal - discount);
      
      const purchase = await tx.purchase.create({ data: { purchaseNo: purchaseNo(), supplierId, userId: user.id, status: 'CONFIRMED', subtotal, discount, total, items: { create: purchaseItems } } });
      for (const item of purchaseItems) {
        const product = await tx.product.findUniqueOrThrow({ where: { id: item.productId }, select: { stockQty: true } });
        const before = Number(product.stockQty); const after = before + item.qty;
        await tx.product.update({ where: { id: item.productId }, data: { stockQty: after, costPrice: item.unitCost } });
        await tx.stockMovement.create({ data: { productId: item.productId, type: StockMovementType.PURCHASE, qty: item.qty, balanceBefore: before, balanceAfter: after, referenceType: 'PURCHASE', referenceId: purchase.id, note: purchase.purchaseNo } });
      }
      return purchase;
    });
    return NextResponse.json({ ok: true, purchaseNo: result.purchaseNo, purchaseId: result.id }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'บันทึกการจัดซื้อไม่สำเร็จ' }, { status: 400 });
  }
}
