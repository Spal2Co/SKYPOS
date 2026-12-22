import { NextResponse } from "next/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { hashPin, PIN_SETTING } from "@/lib/pin";
import { uploadsDir } from "@/lib/uploads";

// Written by remote-setup.ps1 once the tunnel is on
function remoteUrl() {
  try { return readFileSync(path.join(path.dirname(uploadsDir()), "remote-url.txt"), "utf8").replace(/^\uFEFF/, "").trim(); } catch { return ""; }
}

// Written by skppos-server.js: can a phone on the shop Wi-Fi sell through the https link?
function shopNetStatus() {
  try { const d = JSON.parse(readFileSync(path.join(path.dirname(uploadsDir()), "shop-net.json"), "utf8")); return { ok: !!d.ok, reason: String(d.reason || "") }; } catch { return { ok: false, reason: "ยังไม่ได้ตรวจ" }; }
}

const KEYS = ["shopName", "shopAddress", "shopPhone", "shopTaxId", "receiptFooter"];

export async function GET() {
  const rows = await prisma.setting.findMany();
  const values = Object.fromEntries(rows.filter((r) => KEYS.includes(r.key)).map((r) => [r.key, r.value]));
  return NextResponse.json({ ...values, hasPin: rows.some((r) => r.key === PIN_SETTING), remoteUrl: remoteUrl(), shopNet: shopNetStatus() });
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (body.pin !== undefined) {
    if (typeof body.pin !== "string" || !/^\d{6,12}$/.test(body.pin)) return NextResponse.json({ message: "PIN ต้องเป็นตัวเลข 6-12 หลัก" }, { status: 400 });
    const value = hashPin(body.pin);
    await prisma.setting.upsert({ where: { key: PIN_SETTING }, update: { value }, create: { key: PIN_SETTING, value } });
  }
  for (const key of KEYS) {
    if (typeof body[key] !== "string") continue;
    await prisma.setting.upsert({ where: { key }, update: { value: body[key].trim() }, create: { key, value: body[key].trim() } });
  }
  return NextResponse.json({ ok: true });
}
