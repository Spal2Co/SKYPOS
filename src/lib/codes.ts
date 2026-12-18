import type { Prisma } from '@prisma/client';

type Db = Prisma.TransactionClient;

/** Smallest unused 2-digit (or longer) category code. */
export async function nextCategoryCode(db: Db) {
  const used = new Set((await db.category.findMany({ select: { code: true } })).map(c => c.code));
  let n = 1;
  while (used.has(String(n).padStart(2, '0'))) n++;
  return String(n).padStart(2, '0');
}

/** Next SKU of a category: <code>-0001. Assigns the category a code first if it has none. */
export async function nextSku(db: Db, categoryId: string) {
  const category = await db.category.findUniqueOrThrow({ where: { id: categoryId } });
  let code = category.code;
  if (!code) {
    code = await nextCategoryCode(db);
    await db.category.update({ where: { id: categoryId }, data: { code } });
  }
  const prefix = `${code}-`;
  const rows = await db.product.findMany({ where: { sku: { startsWith: prefix } }, select: { sku: true } });
  const max = rows.reduce((m, r) => Math.max(m, Number(r.sku.slice(prefix.length)) || 0), 0);
  return prefix + String(max + 1).padStart(4, '0');
}

/** Next in-store EAN-13. Prefix "20" is reserved by GS1 for internal use. */
export async function nextBarcode(db: Db) {
  const rows = await db.productBarcode.findMany({ where: { barcode: { startsWith: '20' } }, select: { barcode: true } });
  const max = rows.reduce((m, r) => (/^\d{13}$/.test(r.barcode) ? Math.max(m, Number(r.barcode.slice(2, 12))) : m), 0);
  const body = '20' + String(max + 1).padStart(10, '0');
  return body + eanCheckDigit(body);
}

export function eanCheckDigit(first12: string) {
  const sum = [...first12].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return String((10 - (sum % 10)) % 10);
}
