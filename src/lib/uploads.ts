import path from "node:path";

export function uploadsDir() {
  return path.join(process.env.SKPPOS_DATA || path.join(process.cwd(), "data"), "uploads");
}
