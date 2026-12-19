import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Phones can't reach the USB printer: they queue a receipt, the sell page open on the shop PC prints it.
// In memory on purpose: a job left over from before a restart must not print later.
const q = ((globalThis as { skpposPrint?: { jobs: string[]; seen: number } }).skpposPrint ??= { jobs: [], seen: 0 });
// Browsers slow the timers of a minimized window down to once a minute
const ONLINE_MS = 70_000;

// Shop PC: take the next job
export async function GET() {
  q.seen = Date.now();
  return NextResponse.json({ saleId: q.jobs.shift() ?? null });
}

export async function POST(request: Request) {
  const { saleId } = await request.json().catch(() => ({}));
  if (typeof saleId !== "string" || !(await prisma.sale.findUnique({ where: { id: saleId }, select: { id: true } }))) {
    return NextResponse.json({ error: "ไม่พบใบเสร็จ" }, { status: 404 });
  }
  if (Date.now() - q.seen > ONLINE_MS) return NextResponse.json({ error: "PC ร้านยังไม่ได้เปิดหน้าขาย จึงพิมพ์ไม่ได้" }, { status: 503 });
  if (!q.jobs.includes(saleId) && q.jobs.length < 20) q.jobs.push(saleId);
  return NextResponse.json({ ok: true });
}
