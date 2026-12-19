import { NextResponse } from "next/server";
import { adminSessionCookie, adminSessionMaxAge, createAdminSession } from "@/lib/auth";
import { isLocked, LOCKED_MESSAGE, recordFailure } from "@/lib/throttle";

const fail = (message: string, status: number) => NextResponse.json({ ok: false, message }, { status });

export async function POST(request: Request) {
  const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin1234";
  const onLan = request.headers.get("x-skppos-lan") === "1";
  const key = `login:${onLan}`;
  if (isLocked(key)) return fail(LOCKED_MESSAGE, 429);

  // Reachable from the internet: refuse weak or default passwords there
  if (!onLan && (ADMIN_PASSWORD.length < 8 || ADMIN_PASSWORD === "admin1234")) {
    return fail("เข้าจากนอกร้านไม่ได้: ตั้งรหัสผ่านผู้ดูแลอย่างน้อย 8 ตัวใน config.env ก่อน", 403);
  }

  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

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
