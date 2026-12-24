import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated, isValidToken } from "@/lib/auth";
import { PIN_COOKIE, storedPinHash } from "@/lib/pin";

// Read-only: name, price and stock only (no cost). Outside the shop it needs the PIN or an admin session.
export async function GET(request: Request) {
  if (request.headers.get("x-skppos-lan") !== "1" && !(await isAdminAuthenticated())) {
    const stored = await storedPinHash();
    if (!stored || !isValidToken(`pin:${stored}`, (await cookies()).get(PIN_COOKIE)?.value)) {
      return NextResponse.json({ message: "ต้องใส่ PIN" }, { status: 401 });
    }
  }
  const q = new URL(request.url).searchParams.get("q")?.trim() || "";
  if (!q) return NextResponse.json({ products: [] });
  const products = await prisma.product.findMany({
    where: { active: true, OR: [{ name: { contains: q } }, { sku: { contains: q } }, { barcodes: { some: { barcode: q } } }] },
    select: { sku: true, name: true, groupName: true, sellingPrice: true, stockQty: true, cartonSize: true, unit: { select: { symbol: true, name: true } } },
    orderBy: { name: "asc" },
    take: 300,
  });
  return NextResponse.json({
    products: products.map((p) => ({ sku: p.sku, name: p.name, groupName: p.groupName, price: Number(p.sellingPrice), stock: Number(p.stockQty), cartonSize: p.cartonSize === null ? null : Number(p.cartonSize), unit: p.unit.symbol || p.unit.name })),
  });
}
