import { createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";

// PIN for price lookup from outside the shop. Only its keyed hash is stored.
export const PIN_COOKIE = "skppos_lookup";
export const PIN_SETTING = "lookupPin";
export const hashPin = (pin: string) => createHmac("sha256", process.env.AUTH_SECRET || "skppos-dev").update(pin).digest("hex");
// Stock staff account (name + PIN), set by the admin on the settings page
export const STOCK_USER_SETTING = "stockUser";
export const STOCK_PIN_SETTING = "stockPin";
export const hashStockPin = (pin: string) => hashPin("stock:" + pin);
export const storedPinHash = async () => (await prisma.setting.findUnique({ where: { key: PIN_SETTING } }))?.value || "";

// Stock staff accounts: JSON list [{user, hash}] in one setting. The old single account (stockUser/stockPin) is still honoured and folded in on first save.
export const STOCK_ACCOUNTS_SETTING = "stockAccounts";
export type StockAccount = { user: string; hash: string };
export async function loadStockAccounts(): Promise<StockAccount[]> {
  const rows = await prisma.setting.findMany({ where: { key: { in: [STOCK_ACCOUNTS_SETTING, STOCK_USER_SETTING, STOCK_PIN_SETTING] } } });
  const get = (k: string) => rows.find((r) => r.key === k)?.value || "";
  let list: StockAccount[] = [];
  try { const p = JSON.parse(get(STOCK_ACCOUNTS_SETTING) || "[]"); if (Array.isArray(p)) list = p.filter((a) => typeof a?.user === "string" && typeof a?.hash === "string"); } catch { /* unreadable list = none */ }
  if (get(STOCK_USER_SETTING) && get(STOCK_PIN_SETTING) && !list.some((a) => a.user === get(STOCK_USER_SETTING))) list.push({ user: get(STOCK_USER_SETTING), hash: get(STOCK_PIN_SETTING) });
  return list;
}
export async function saveStockAccounts(list: StockAccount[]) {
  const value = JSON.stringify(list);
  await prisma.$transaction([
    prisma.setting.upsert({ where: { key: STOCK_ACCOUNTS_SETTING }, update: { value }, create: { key: STOCK_ACCOUNTS_SETTING, value } }),
    prisma.setting.deleteMany({ where: { key: { in: [STOCK_USER_SETTING, STOCK_PIN_SETTING] } } }),
  ]);
}
