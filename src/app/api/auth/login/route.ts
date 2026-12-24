import { NextResponse } from "next/server";
import { adminSessionCookie, adminSessionMaxAge, createAdminSession, createStockSession, stockSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashStockPin, loadStockAccounts } from "@/lib/pin";
import { isLocked, LOCKED_MESSAGE, recordFailure } from "@/lib/throttle";

const fail = (message: string, status: number) => NextResponse.json({ ok: false, message }, { status });

export async function POST(request: Request) {
  const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin1234";
  const onLan = request.headers.get("x-skppos-lan") === "1";
  const key = `login:${onLan}`;
  if (isLocked(key)) return fail(LOCKED_MESSAGE, 429);

  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  // Stock staff: only from the shop network (a PIN is too short to expose to the internet)
  if (username !== ADMIN_USERNAME) {
    const accounts = await loadStockAccounts();
    // Outside the shop a correct PIN is answered like a wrong one, so nobody can use the login to guess it
    const inShop = onLan || request.headers.get("x-skppos-shop") === "1";
    const hash = hashStockPin(password);
    if (inShop && accounts.some((a) => a.user === username.toLowerCase() && a.hash === hash)) {
      const response = NextResponse.json({ ok: true });
      // no maxAge: the browser forgets the login when it is closed
      response.cookies.set(stockSessionCookie, createStockSession(), { httpOnly: true, sameSite: "lax", secure: !onLan, path: "/" });
      return response;
    }
  }

  // Reachable from the internet: refuse weak or default passwords there
  if (!onLan && (ADMIN_PASSWORD.length < 8 || ADMIN_PASSWORD === "admin1234")) {
    return fail("เข้าจากนอกร้านไม่ได้: ตั้งรหัสผ่านผู้ดูแลอย่างน้อย 8 ตัวใน config.env ก่อน", 403);
  }

  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    recordFailure(key);
    return fail("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง", 401);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(adminSessionCookie, createAdminSession(), {
    httpOnly: true,
    sameSite: "lax",
    secure: !onLan, // outside the shop is always HTTPS (tunnel); inside is plain HTTP
    path: "/",
    maxAge: adminSessionMaxAge,
  });
  return response;
}
