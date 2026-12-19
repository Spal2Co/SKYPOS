import { createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";

// PIN for price lookup from outside the shop. Only its keyed hash is stored.
export const PIN_COOKIE = "skppos_lookup";
export const PIN_SETTING = "lookupPin";
export const hashPin = (pin: string) => createHmac("sha256", process.env.AUTH_SECRET || "skppos-dev").update(pin).digest("hex");
export const storedPinHash = async () => (await prisma.setting.findUnique({ where: { key: PIN_SETTING } }))?.value || "";
