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

/** "เล็ก=190" → { label: "เล็ก", price: 190 }; no "=" means no own price */
export function parseOption(text: string): { label: string; price: number | null } {
  const i = text.lastIndexOf("=");
  const price = i >= 0 ? Number(text.slice(i + 1).trim()) : NaN;
  return Number.isFinite(price) && price >= 0 && text.slice(i + 1).trim() !== "" ? { label: text.slice(0, i).trim(), price } : { label: text.trim(), price: null };
}

/** One photo per group: the first variant that has one (variants share it on screen) */
export const groupImage = (items: { imageUrl?: string | null }[]) => items.find((p) => p.imageUrl)?.imageUrl ?? null;

/** What tells a variant apart inside its group: "ปางสมาธิ 5 นิ้ว แดง" → everything but the group name */
export const optionLabel = (v: VariantFields & { name: string }) => variantName({ ...v, groupName: null }) || v.name;

/** "แดง, เหลือง" → ["แดง", "เหลือง"] */
export const splitOptions = (text: string) => [...new Set(text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean))];
