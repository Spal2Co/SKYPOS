import { readFileSync } from "node:fs";
import path from "node:path";
import { uploadsDir } from "@/lib/uploads";

// Written by remote-setup.ps1 once the tunnel is on
export function remoteUrl() {
  try { return readFileSync(path.join(path.dirname(uploadsDir()), "remote-url.txt"), "utf8").replace(/^\uFEFF/, "").trim(); } catch { return ""; }
}
