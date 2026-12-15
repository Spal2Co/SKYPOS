import { readFile } from "node:fs/promises";
import path from "node:path";
import { uploadsDir } from "@/lib/uploads";

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[A-Za-z0-9_-]+\.jpg$/.test(name)) return new Response("not found", { status: 404 });
  try {
    const buf = await readFile(path.join(uploadsDir(), name));
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch { return new Response("not found", { status: 404 }); }
}
