import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "skppos_admin_session";
const SESSION_VALUE = "admin";

function secret() {
  return process.env.AUTH_SECRET || "skppos-development-secret-change-this-on-server";
}

function signature(value: string) {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function createAdminSession() {
  return `${SESSION_VALUE}.${signature(SESSION_VALUE)}`;
}

export function isValidAdminSession(value: string | undefined) {
  if (!value) return false;
  const [session, sig] = value.split(".");
  if (session !== SESSION_VALUE || !sig) return false;
  const expected = signature(session);
  if (sig.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export async function isAdminAuthenticated() {
  const store = await cookies();
  return isValidAdminSession(store.get(COOKIE_NAME)?.value);
}

export const adminSessionCookie = COOKIE_NAME;
