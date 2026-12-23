import { NextResponse } from "next/server";
import { readFileSync } from "node:fs";
import { remoteUrl } from "@/lib/remote-url";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { hashPin, hashStockPin, PIN_SETTING, STOCK_PIN_SETTING, STOCK_USER_SETTING } from "@/lib/pin";
import { uploadsDir } from "@/lib/uploads";

// Written by skppos-server.js: can a phone on the shop Wi-Fi sell through the https link?
function shopNetStatus() {
  try { const d = JSON.parse(readFileSync(path.join(path.dirname(uploadsDir()), "shop-net.json"), "utf8")); return { ok: !!d.ok, reason: String(d.reason || "") }; } catch { return { ok: false, reason: "ยังไม่ได้ตรวจ" }; }
}

const KEYS = ["shopName", "shopAddress", "shopPhone", "shopTaxId", "receiptFooter"];

export async function GET() {
  const rows = await prisma.setting.findMany();
  const values = Object.fromEntries(rows.filter((r) => KEYS.includes(r.key)).map((r) => [r.key, r.value]));
  return NextResponse.json({ ...values, hasPin: rows.some((r) => r.key === PIN_SETTING), stockUser: rows.find((r) => r.key === STOCK_USER_SETTING)?.value ?? "", hasStockPin: rows.some((r) => r.key === STOCK_PIN_SETTING), remoteUrl: remoteUrl(), shopNet: shopNetStatus() });
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (body.pin !== undefined) {
    if (typeof body.pin !== "string" || !/^\d{6,12}$/.test(body.pin)) return NextResponse.json({ message: "PIN ต้องเป็นตัวเลข 6-12 หลัก" }, { status: 400 });
    const value = hashPin(body.pin);
    await prisma.setting.upsert({ where: { key: PIN_SETTING }, update: { value }, create: { key: PIN_SETTING, value } });
  }
  if (body.stockRemove === true) {
    await prisma.setting.deleteMany({ where: { key: { in: [STOCK_USER_SETTING, STOCK_PIN_SETTING] } } });
  } else if (body.stockUser !== undefined || body.stockPin !== undefined) {
    const user = String(body.stockUser ?? "").trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,20}$/.test(user) || user === (process.env.ADMIN_USERNAME || "admin").toLowerCase()) {
      return NextResponse.json({ message: "ชื่อผู้ใช้สต็อกต้องเป็น a-z 0-9 _ . - ยาว 3-20 ตัว และห้ามซ้ำกับผู้ดูแล" }, { status: 400 });
    }
    const hasPin = !!(await prisma.setting.findUnique({ where: { key: STOCK_PIN_SETTING } }));
    const pin = body.stockPin === undefined || body.stockPin === "" ? null : String(body.stockPin);
    if (pin === null && !hasPin) return NextResponse.json({ message: "กรุณาตั้ง PIN สต็อก" }, { status: 400 });
    if (pin !== null && !/^\d{6,12}$/.test(pin)) return NextResponse.json({ message: "PIN สต็อกต้องเป็นตัวเลข 6-12 หลัก" }, { status: 400 });
    await prisma.setting.upsert({ where: { key: STOCK_USER_SETTING }, update: { value: user }, create: { key: STOCK_USER_SETTING, value: user } });
    if (pin !== null) await prisma.setting.upsert({ where: { key: STOCK_PIN_SETTING }, update: { value: hashStockPin(pin) }, create: { key: STOCK_PIN_SETTING, value: hashStockPin(pin) } });
  }
  for (const key of KEYS) {
    if (typeof body[key] !== "string") continue;
    await prisma.setting.upsert({ where: { key }, update: { value: body[key].trim() }, create: { key, value: body[key].trim() } });
  }
  return NextResponse.json({ ok: true });
}
