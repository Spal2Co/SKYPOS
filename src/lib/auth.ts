import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "skppos_admin_session";
const ONE_DAY = 60 * 60 * 24; // phones keep the login for the day; the next day asks again

function secret() {
  return process.env.AUTH_SECRET || "skppos-development-secret-change-this-on-server";
}

/** Token "<expiry>.<hmac>". `scope` is part of the key, so changing a password / PIN revokes old tokens. */
export function signToken(scope: string, seconds: number) {
  const exp = String(Math.floor(Date.now() / 1000) + seconds);
  return `${exp}.${createHmac("sha256", secret() + scope).update(exp).digest("hex")}`;
}

export function isValidToken(scope: string, value: string | undefined) {
  const [exp, sig] = (value || "").split(".");
  if (!sig || !(Number(exp) > Date.now() / 1000)) return false;
  const expected = createHmac("sha256", secret() + scope).update(exp).digest("hex");
  return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

const adminScope = () => `admin:${process.env.ADMIN_PASSWORD || ""}`;

export const createAdminSession = () => signToken(adminScope(), ONE_DAY);
export const isValidAdminSession = (value: string | undefined) => isValidToken(adminScope(), value);
export const adminSessionMaxAge = ONE_DAY;

// Stock staff: logged in per browser session (no remembered login), and never longer than half a day
const STOCK_COOKIE = "skppos_stock_session";
export const stockSessionCookie = STOCK_COOKIE;
export const createStockSession = () => signToken("stock", 60 * 60 * 12);
export const isValidStockSession = (value: string | undefined) => isValidToken("stock", value);

export async function isAdminAuthenticated() {
  const store = await cookies();
  return isValidAdminSession(store.get(COOKIE_NAME)?.value);
}

export async function isStockAuthenticated() {
  return isValidStockSession((await cookies()).get(STOCK_COOKIE)?.value);
}

/** Admin or stock staff: may see cost prices and manage stock */
export const isStaffAuthenticated = async () => (await isAdminAuthenticated()) || (await isStockAuthenticated());

export const adminSessionCookie = COOKIE_NAME;
