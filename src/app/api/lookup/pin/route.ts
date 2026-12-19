import { NextResponse } from "next/server";
import { signToken } from "@/lib/auth";
import { hashPin, PIN_COOKIE, storedPinHash } from "@/lib/pin";
import { isLocked, LOCKED_MESSAGE, recordFailure } from "@/lib/throttle";

const DAYS_30 = 60 * 60 * 24 * 30;

export async function POST(request: Request) {
  const onLan = request.headers.get("x-skppos-lan") === "1";
  const key = `pin:${onLan}`;
  if (isLocked(key)) return NextResponse.json({ message: LOCKED_MESSAGE }, { status: 429 });

  const body = await request.json().catch(() => null);
  const stored = await storedPinHash();
  if (!stored || hashPin(String(body?.pin ?? "")) !== stored) {
    recordFailure(key);
    return NextResponse.json({ message: stored ? "PIN ไม่ถูกต้อง" : "ร้านยังไม่ได้ตั้ง PIN (ตั้งที่ ผู้ดูแล > ตั้งค่าร้าน)" }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(PIN_COOKIE, signToken(`pin:${stored}`, DAYS_30), { httpOnly: true, sameSite: "lax", secure: !onLan, path: "/", maxAge: DAYS_30 });
  return response;
}
