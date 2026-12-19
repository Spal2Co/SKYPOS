// Variants are ordinary products (own SKU, barcode, price, image, stock) sharing a groupName
export type VariantFields = { groupName?: string | null; style?: string | null; size?: string | null; color?: string | null };

export const variantName = (v: VariantFields) => [v.groupName, v.style, v.size, v.color].filter(Boolean).join(" ");

/** Keeps the list order; products without a group stay as single rows. */
export function groupProducts<T extends { groupName?: string | null }>(products: T[]) {
  const groups: { name: string | null; items: T[] }[] = [];
  const byName = new Map<string, T[]>();
  for (const p of products) {
    const found = p.groupName ? byName.get(p.groupName) : undefined;
    if (found) { found.push(p); continue; }
    const items = [p];
    if (p.groupName) byName.set(p.groupName, items);
    groups.push({ name: p.groupName || null, items });
  }
  return groups;
}

/** "แดง, เหลือง" → ["แดง", "เหลือง"] */
export const splitOptions = (text: string) => [...new Set(text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean))];
