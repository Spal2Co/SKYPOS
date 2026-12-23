import QRCode from "qrcode";
import { remoteUrl } from "@/lib/remote-url";

// Admin only (src/proxy.ts): QR of the shop's https link, to scan from a phone
export async function GET() {
  const url = remoteUrl();
  if (!/^https:\/\//.test(url)) return new Response("not found", { status: 404 });
  const svg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#3d110e", light: "#ffffff" } });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" } });
}
