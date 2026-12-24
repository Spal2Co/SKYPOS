import { NextResponse } from 'next/server';
import { StockMovementType } from '@prisma/client';
import { prisma } from '@/lib/prisma';

// withdrawals have their own page: the transfer types are not for manual entries
const movementTypes = new Set(Object.values(StockMovementType).filter((t) => !t.startsWith('TRANSFER')));

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q')?.trim() || '';
  const productId = searchParams.get('productId') || '';

  const products = await prisma.product.findMany({
    where: {
      active: true,
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { sku: { contains: q } },
              { barcodes: { some: { barcode: { contains: q } } } },
            ],
          }
        : {}),
    },
    include: { category: true, unit: true, barcodes: true },
    orderBy: { name: 'asc' },
  });

  const movements = productId
    ? await prisma.stockMovement.findMany({
        where: { productId },
        include: { product: { select: { name: true, sku: true, unit: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      })
    : [];

  return NextResponse.json({
    products: products.map((p) => ({
      ...p,
      costPrice: Number(p.costPrice),
      sellingPrice: Number(p.sellingPrice),
      minPrice: Number(p.minPrice),
      stockQty: Number(p.stockQty),
      minStock: Number(p.minStock),
      cartonSize: p.cartonSize === null ? null : Number(p.cartonSize),
      reorderPoint: Number(p.reorderPoint),
    })),
    movements: movements.map((m) => ({
      ...m,
      qty: Number(m.qty),
      balanceBefore: Number(m.balanceBefore),
      balanceAfter: Number(m.balanceAfter),
    })),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const productId = typeof body.productId === 'string' ? body.productId : '';
    const type = typeof body.type === 'string' ? body.type : '';
    const qty = Number(body.qty);
    const note = typeof body.note === 'string' ? body.note.trim() : '';

    if (!productId || !movementTypes.has(type as StockMovementType)) {
      return NextResponse.json({ error: 'ข้อมูลการเคลื่อนไหวสต็อกไม่ถูกต้อง' }, { status: 400 });
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      return NextResponse.json({ error: 'จำนวนต้องมากกว่า 0' }, { status: 400 });
    }

    const increaseTypes = new Set<StockMovementType>([
      StockMovementType.OPENING,
      StockMovementType.PURCHASE,
      StockMovementType.SALE_RETURN,
    ]);
    const signedQty = increaseTypes.has(type as StockMovementType) ? qty : -qty;

    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId }, select: { id: true, name: true, stockQty: true, active: true } });
      if (!product || !product.active) throw new Error('ไม่พบสินค้าหรือสินค้าถูกปิดใช้งาน');

      const before = Number(product.stockQty);
      const after = before + signedQty;
      if (after < 0) throw new Error(`สินค้า ${product.name} มีสต็อกไม่พอ`);

      await tx.product.update({ where: { id: productId }, data: { stockQty: after } });
      return tx.stockMovement.create({
        data: {
          productId,
          type: type as StockMovementType,
          qty,
          balanceBefore: before,
          balanceAfter: after,
          referenceType: 'MANUAL',
          note: note || null,
        },
      });
    });

    return NextResponse.json({ ok: true, movementId: result.id, balanceAfter: Number(result.balanceAfter) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'บันทึกสต็อกไม่สำเร็จ' }, { status: 400 });
  }
}
