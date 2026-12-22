// Needed for "Install app" (browsers require a service worker). Nothing is cached: the shop system must always be live.
const SW = `
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><body style='font-family:sans-serif;text-align:center;padding:48px'><h2>ติดต่อระบบร้านไม่ได้</h2><p>ตรวจว่าต่อ Wi-Fi ร้านอยู่ และ PC ร้านเปิดอยู่ แล้วลองใหม่</p>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })));
});
`;

export function GET() {
  return new Response(SW, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" } });
}
