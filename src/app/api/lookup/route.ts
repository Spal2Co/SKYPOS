import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Read-only, safe to expose outside the shop network: name, price and stock only (no cost).
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() || "";
  if (!q) return NextResponse.json({ products: [] });
  const products = await prisma.product.findMany({
    where: { active: true, OR: [{ name: { contains: q } }, { sku: { contains: q } }, { barcodes: { some: { barcode: q } } }] },
    select: { sku: true, name: true, sellingPrice: true, stockQty: true, unit: { select: { symbol: true, name: true } } },
    orderBy: { name: "asc" },
    take: 30,
  });
  return NextResponse.json({
    products: products.map((p) => ({ sku: p.sku, name: p.name, price: Number(p.sellingPrice), stock: Number(p.stockQty), unit: p.unit.symbol || p.unit.name })),
  });
}
