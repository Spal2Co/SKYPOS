import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { StockMovementType } from '@prisma/client';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const saleId = typeof body.saleId === 'string' ? body.saleId : '';
    const requested = Array.isArray(body.items) ? body.items : [];
    if (!saleId || !requested.length) return NextResponse.json({ error: 'กรุณาระบุบิลและรายการคืน' }, { status: 400 });

    const result = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({ where: { id: saleId }, include: { items: true } });
      if (!sale || sale.status !== 'CONFIRMED') throw new Error('ไม่พบบิลขายหรือบิลนี้ไม่สามารถคืนสินค้าได้');

      const saleItems = new Map(sale.items.map((item) => [item.id, item]));
      const movements = await tx.stockMovement.findMany({ where: { type: StockMovementType.SALE_RETURN, referenceType: 'SALE', referenceId: saleId } });
      const returnedByItem = new Map<string, number>();
      for (const m of movements) {
        if (m.note?.startsWith('ITEM:')) returnedByItem.set(m.note.slice(5), (returnedByItem.get(m.note.slice(5)) || 0) + Number(m.qty));
      }

      const returnItems: { saleItemId: string; productId: string; qty: number }[] = [];
      for (const item of requested) {
        const saleItem = saleItems.get(item.saleItemId);
        const qty = Number(item.qty);
        if (!saleItem || !Number.isFinite(qty) || qty <= 0) throw new Error('รายการคืนไม่ถูกต้อง');
        const already = returnedByItem.get(saleItem.id) || 0;
        if (already + qty > Number(saleItem.qty)) throw new Error(`คืนสินค้า ${saleItem.id} เกินจำนวนที่ขาย`);
        returnItems.push({ saleItemId: saleItem.id, productId: saleItem.productId, qty });
      }

      let refund = 0;
      for (const item of returnItems) {
        const saleItem = saleItems.get(item.saleItemId)!;
        refund += item.qty * Number(saleItem.unitPrice);
        const product = await tx.product.findUniqueOrThrow({ where: { id: item.productId }, select: { stockQty: true } });
        const before = Number(product.stockQty); const after = before + item.qty;
        await tx.product.update({ where: { id: item.productId }, data: { stockQty: after } });
        await tx.stockMovement.create({ data: { productId: item.productId, type: StockMovementType.SALE_RETURN, qty: item.qty, balanceBefore: before, balanceAfter: after, referenceType: 'SALE', referenceId: saleId, note: `ITEM:${item.saleItemId}` } });
      }
      return { receiptNo: sale.receiptNo, refund };
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'คืนสินค้าไม่สำเร็จ' }, { status: 400 }); }
}
