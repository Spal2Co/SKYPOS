import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { adminSessionCookie, isValidAdminSession } from "@/lib/auth";

// Header set by server.js only: "1" when the request comes from the shop's local network.
export const LAN_HEADER = "x-skppos-lan";
// Set by server.js for tunnel requests that come from the shop's own public address (a phone on the shop Wi-Fi using the https link).
export const SHOP_HEADER = "x-skppos-shop";

// Endpoints the cashier (no login) may call from the shop network.
function isCashierApi(method: string, path: string) {
  if (path.startsWith("/api/auth/")) return true;
  if (path === "/api/products" && method === "GET") return true;
  if (path === "/api/customers" && (method === "GET" || method === "POST")) return true;
  if (path === "/api/sales" && method === "POST") return true;
  if (path.startsWith("/api/receipt/") && method === "GET") return true;
  if (path === "/api/lookup" && method === "GET") return true;
  if (path === "/api/print") return true;
  if (path === "/api/lookup/pin") return true;
  if (path.startsWith("/api/uploads/") && method === "GET") return true;
  return false;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const onLan = request.headers.get(LAN_HEADER) === "1";

  const loggedIn = isValidAdminSession(request.cookies.get(adminSessionCookie)?.value);
  const inShop = request.headers.get(SHOP_HEADER) === "1";

  // Outside the shop network: price lookup (PIN, checked by the route) and, after admin login, everything but selling.
  if (!onLan) {
    if (pathname === "/lookup" || pathname === "/api/lookup" || pathname === "/api/lookup/pin") return NextResponse.next();
    if (pathname === "/admin/login" || pathname.startsWith("/api/auth/")) return NextResponse.next();
    if (pathname.startsWith("/api/sales") && request.method !== "GET" && !(inShop && loggedIn)) {
      return NextResponse.json({ error: "นอกร้านขายหรือคืนสินค้าไม่ได้", message: "นอกร้านขายหรือคืนสินค้าไม่ได้" }, { status: 403 });
    }
    if (pathname === "/") {
      // In the shop (even through the https link) the POS opens after login; elsewhere price check or admin
      if (inShop && loggedIn) return NextResponse.next();
      if (inShop) return NextResponse.redirect(new URL("/admin/login?next=/", request.url));
      return NextResponse.redirect(new URL(loggedIn ? "/admin" : "/lookup", request.url));
    }
    if (loggedIn) return NextResponse.next();
    if (isApi) return NextResponse.json({ error: "ต้องเข้าสู่ระบบผู้ดูแล" }, { status: 401 });
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (loggedIn) return NextResponse.next();
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isApi && !loggedIn && !isCashierApi(request.method, pathname)) {
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบผู้ดูแล" }, { status: 401 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|manifest.webmanifest|sw.js|pwa-icon/).*)"],
};
