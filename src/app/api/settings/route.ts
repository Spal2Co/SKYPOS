import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const KEYS = ["shopName", "shopAddress", "shopPhone", "shopTaxId", "receiptFooter"];

export async function GET() {
  const rows = await prisma.setting.findMany();
  return NextResponse.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => ({}));
  for (const key of KEYS) {
    if (typeof body[key] !== "string") continue;
    await prisma.setting.upsert({ where: { key }, update: { value: body[key].trim() }, create: { key, value: body[key].trim() } });
  }
  return NextResponse.json({ ok: true });
}
