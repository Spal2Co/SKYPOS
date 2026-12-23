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
