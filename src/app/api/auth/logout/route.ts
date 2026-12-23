import { NextResponse } from "next/server";
import { adminSessionCookie, stockSessionCookie } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  for (const name of [adminSessionCookie, stockSessionCookie]) {
    response.cookies.set(name, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
  }
  return response;
}
