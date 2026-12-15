import { NextResponse } from "next/server";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const dataDir = () => process.env.SKPPOS_DATA || path.join(process.cwd(), "data");

// Status is written by skppos-server.js (the updater lives there, outside Next).
export async function GET() {
  try {
    return NextResponse.json(JSON.parse(await readFile(path.join(dataDir(), "update-status.json"), "utf8")));
  } catch {
    return NextResponse.json({ state: "unknown", current: null, enabled: false });
  }
}

// Admin only (proxy blocks anonymous callers): ask the updater to check and install now.
export async function POST() {
  await writeFile(path.join(dataDir(), "update-now"), String(Date.now()));
  return NextResponse.json({ ok: true });
}
