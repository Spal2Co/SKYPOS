import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { adminSessionCookie, isValidAdminSession } from "@/lib/auth";

// Header set by server.js only: "1" when the request comes from the shop's local network.
export const LAN_HEADER = "x-skppos-lan";

// Endpoints the cashier (no login) may call from the shop network.
function isCashierApi(method: string, path: string) {
  if (path.startsWith("/api/auth/")) return true;
  if (path === "/api/products" && method === "GET") return true;
  if (path === "/api/customers" && (method === "GET" || method === "POST")) return true;
  if (path === "/api/sales" && method === "POST") return true;
  if (path.startsWith("/api/receipt/") && method === "GET") return true;
  if (path === "/api/lookup" && method === "GET") return true;
  if (path.startsWith("/api/uploads/") && method === "GET") return true;
  return false;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const onLan = request.headers.get(LAN_HEADER) === "1";

  // Outside the shop network: price / stock lookup only, read-only.
  if (!onLan) {
    if (pathname === "/lookup" || pathname === "/api/lookup") return NextResponse.next();
    if (isApi) return NextResponse.json({ error: "นอกเครือข่ายร้าน ดูราคาและจำนวนสินค้าได้อย่างเดียว" }, { status: 403 });
    return NextResponse.redirect(new URL("/lookup", request.url));
  }

  const loggedIn = isValidAdminSession(request.cookies.get(adminSessionCookie)?.value);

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
  matcher: ["/((?!_next/|favicon.ico|manifest.webmanifest).*)"],
};
