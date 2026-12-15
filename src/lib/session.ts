import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

export { isAdminAuthenticated };

// Sales are recorded against the shared counter user ("cashier"), created on first use.
export async function counterUser() {
  const existing = await prisma.user.findUnique({ where: { username: "cashier" } });
  if (existing) return existing;
  return prisma.user.create({
    data: { username: "cashier", passwordHash: "-", name: "แคชเชียร์", role: "CASHIER" },
  });
}

export async function hasAdminCookie() {
  await cookies();
  return isAdminAuthenticated();
}
