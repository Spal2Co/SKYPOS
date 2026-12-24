import { NextResponse } from "next/server";
import { hashStockPin, loadStockAccounts, saveStockAccounts } from "@/lib/pin";

// Stock staff accounts. Admin-only: src/proxy.ts keeps /api/users out of the stock role's reach.
const adminName = () => (process.env.ADMIN_USERNAME || "admin").toLowerCase();

export async function GET() {
  return NextResponse.json({ admin: process.env.ADMIN_USERNAME || "admin", accounts: (await loadStockAccounts()).map((a) => ({ user: a.user })) });
}

// Add an account, or set a new PIN for an existing name
export async function POST(request: Request) {
  const b = await request.json().catch(() => ({}));
  const user = String(b.user ?? "").trim().toLowerCase();
  const pin = String(b.pin ?? "");
  if (!/^[a-z0-9_.-]{3,20}$/.test(user) || user === adminName()) return NextResponse.json({ message: "ชื่อผู้ใช้ใช้ a-z 0-9 _ . - ยาว 3-20 ตัว และห้ามซ้ำกับผู้ดูแล" }, { status: 400 });
  if (!/^\d{6,12}$/.test(pin)) return NextResponse.json({ message: "PIN ต้องเป็นตัวเลข 6-12 หลัก" }, { status: 400 });
  const list = (await loadStockAccounts()).filter((a) => a.user !== user);
  list.push({ user, hash: hashStockPin(pin) });
  await saveStockAccounts(list);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = (new URL(request.url).searchParams.get("user") ?? "").toLowerCase();
  const list = await loadStockAccounts();
  if (!list.some((a) => a.user === user)) return NextResponse.json({ message: "ไม่พบบัญชีนี้" }, { status: 404 });
  await saveStockAccounts(list.filter((a) => a.user !== user));
  return NextResponse.json({ ok: true });
}
