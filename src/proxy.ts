import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { adminSessionCookie, isValidAdminSession, isValidStockSession, stockSessionCookie } from "@/lib/auth";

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

// Stock staff: products, categories/units, stock, purchases, labels. Not settings, users, sales history, reports.
const STOCK_PAGES = ["/admin", "/admin/products", "/admin/categories", "/admin/stock", "/admin/purchases", "/admin/labels"];
const STOCK_APIS = ["/api/products", "/api/categories", "/api/units", "/api/stock", "/api/purchases", "/api/suppliers", "/api/withdrawals"];
const isStockPath = (path: string) => STOCK_PAGES.includes(path) || path === "/admin/withdrawals" || path.startsWith("/admin/withdrawals/") || STOCK_APIS.some((p) => path === p || path.startsWith(p + "/"));

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const onLan = request.headers.get(LAN_HEADER) === "1";

  const loggedIn = isValidAdminSession(request.cookies.get(adminSessionCookie)?.value);
  const inShop = request.headers.get(SHOP_HEADER) === "1";
  // the stock account only works at the shop (on its network, or recognised through the https link)
  const stock = (onLan || inShop) && isValidStockSession(request.cookies.get(stockSessionCookie)?.value);
  const stockPath = stock && isStockPath(pathname);

  // The shop's own network, or a request the front door recognised as coming from the shop through the https link, is treated the same:
  // the cashier sells without logging in. Anywhere else: price lookup (PIN, checked by the route) and, after admin login, everything but selling.
  const atShop = onLan || inShop;
  if (!atShop) {
    if (pathname === "/lookup" || pathname === "/api/lookup" || pathname === "/api/lookup/pin") return NextResponse.next();
    if (pathname === "/admin/login" || pathname.startsWith("/api/auth/")) return NextResponse.next();
    if (pathname.startsWith("/api/sales") && request.method !== "GET") {
      return NextResponse.json({ error: "นอกร้านขายหรือคืนสินค้าไม่ได้", message: "นอกร้านขายหรือคืนสินค้าไม่ได้" }, { status: 403 });
    }
    if (pathname === "/") {
      // elsewhere selling is closed. Opening the app lands on the admin page once logged in; tapping "back to sell" from an admin page
      // (referer is an admin page) would only bounce back to it, so it goes to the price check instead.
      const fromAdmin = (request.headers.get("referer") || "").includes("/admin");
      return NextResponse.redirect(new URL(loggedIn && !fromAdmin ? "/admin" : "/lookup", request.url));
    }
    if (loggedIn || stockPath) return NextResponse.next();
    if (isApi) return NextResponse.json({ error: "ต้องเข้าสู่ระบบผู้ดูแล" }, { status: 401 });
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (loggedIn || stockPath) return NextResponse.next();
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isApi && !loggedIn && !stockPath && !isCashierApi(request.method, pathname)) {
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบผู้ดูแล" }, { status: 401 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|manifest.webmanifest|sw.js|pwa-icon/).*)"],
};
