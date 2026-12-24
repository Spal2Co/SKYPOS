// Shared by the withdrawal API routes (a route file may only export handlers)
export const withdrawalInclude = { items: { include: { product: { select: { sku: true, name: true, unit: { select: { name: true, symbol: true } } } } } } } as const;

export const presentWithdrawal = <T extends { items: { qty: unknown; product: { unit: { name: string; symbol: string | null } } }[] }>(w: T) => ({
  ...w,
  items: w.items.map((i) => ({ ...i, qty: Number(i.qty), unit: i.product.unit.symbol || i.product.unit.name })),
});
