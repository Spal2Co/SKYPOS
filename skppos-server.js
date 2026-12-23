// SKPPOS production server: bootstraps SQLite (+ migrations), self-updates, wraps Next.js, tags LAN requests.
const fs = require("fs");
const path = require("path");
const http = require("http");
const net = require("net");
const os = require("os");
const crypto = require("crypto");
const { execFile, spawn } = require("child_process");

process.chdir(__dirname);
const VERSION = require("./package.json").version;
const DATA_DIR = process.env.SKPPOS_DATA || path.join(__dirname, "data");
fs.mkdirSync(path.join(DATA_DIR, "backups"), { recursive: true });

// Optional config.env (KEY=VALUE lines) in the data directory
const cfg = path.join(DATA_DIR, "config.env");
if (fs.existsSync(cfg)) {
  for (const line of fs.readFileSync(cfg, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
}
const DB_FILE = path.join(DATA_DIR, "skppos.db");
// connection_limit=1: migrations use PRAGMA statements that are per-connection
process.env.DATABASE_URL = "file:" + DB_FILE.replace(/\\/g, "/") + "?connection_limit=1";
process.env.NODE_ENV = "production";
if (!process.env.AUTH_SECRET) {
  const f = path.join(DATA_DIR, ".auth-secret");
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString("hex"));
  process.env.AUTH_SECRET = fs.readFileSync(f, "utf8").trim();
}

const PORT = Number(process.env.PORT) || 8080;

function isLan(req) {
  for (const h of ["x-forwarded-for", "forwarded", "x-real-ip", "cf-connecting-ip", "x-forwarded-host"]) if (req.headers[h]) return false;
  const a = (req.socket.remoteAddress || "").replace(/^::ffff:/, "");
  return /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a) || a === "::1" || /^(fe80|fc|fd)/i.test(a);
}

// ---------- is a tunnel visitor in the shop? ----------
// The tunnel hides LAN addresses, but a phone on the shop Wi-Fi reaches it from the same public address as this PC.
// We learn that address by calling our own tunnel link, and only trust the address headers if the tunnel
// proves it overwrites what the caller sends (otherwise anyone could claim to be in the shop).
const REMOTE_URL_FILE = path.join(DATA_DIR, "remote-url.txt");
const SHOP_NET_STATUS = path.join(DATA_DIR, "shop-net.json");
const MARK_XFF = "203.0.113.7", MARK_SRC = "203.0.113.8:1"; // documentation addresses (RFC 5737)
let shopNets = []; // [{ mode: "src" | "xff", key }], one per address family this PC reaches the tunnel with

// IPv4 as is; IPv6 by its /64 (devices on one LAN share it)
function netKey(ip) {
  ip = String(ip || "").trim().replace(/^::ffff:/i, "");
  if (net.isIPv4(ip)) return ip;
  if (!net.isIPv6(ip)) return null;
  const [head, tail] = ip.split("::");
  const h = head ? head.split(":") : [], t = tail ? tail.split(":") : [];
  const groups = tail === undefined ? h : [...h, ...Array(8 - h.length - t.length).fill("0"), ...t];
  return "v6:" + groups.slice(0, 4).map((g) => g.padStart(4, "0").toLowerCase()).join(":");
}
const srcIp = (v) => { const m = /^\[?([^\]]+?)\]?:\d+$/.exec(String(v || "").trim()); return m ? m[1] : null; };
const lastXff = (v) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean).pop() || null;
const callerIp = (req, mode) => (mode === "src" ? srcIp(req.headers["tailscale-ingress-src"]) : lastXff(req.headers["x-forwarded-for"]));
const isShopCaller = (req) => shopNets.some((n) => { const ip = callerIp(req, n.mode); return !!ip && netKey(ip) === n.key; });

function setShopNets(next, reason) {
  shopNets = next;
  try { fs.writeFileSync(SHOP_NET_STATUS, JSON.stringify({ ok: next.length > 0, reason, checkedAt: new Date().toISOString() })); } catch {}
}

// This PC's own public IPv6 /64 prefixes: phones on the same Wi-Fi share them (the tunnel probe may only reach us over IPv4)
function localV6Keys(ifaces = os.networkInterfaces()) {
  const keys = new Set();
  for (const list of Object.values(ifaces)) for (const a of list || []) {
    if (a.family !== "IPv6" || a.internal) continue;
    const [g0, g1] = a.address.split(":").map((g) => parseInt(g || "0", 16));
    // global unicast only: not link-local, not private (fd..), and not Teredo (2001:0::/32) or 6to4 (2002::/16),
    // whose first 64 bits are shared with strangers
    const tunnel = (g0 === 0x2001 && g1 === 0) || g0 === 0x2002;
    if (g0 >= 0x2000 && g0 <= 0x3fff && !tunnel) keys.add(netKey(a.address));
  }
  return [...keys];
}

// One request to our own tunnel link, forced to IPv4 or IPv6
function whoami(url, family) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https:") ? require("https") : http;
    const req = lib.get(url + "/__skppos-whoami", { family, timeout: 10000, headers: { "X-Forwarded-For": MARK_XFF, "Tailscale-Ingress-Src": MARK_SRC, "User-Agent": "SKPPOS-selfcheck" } }, (r) => {
      let body = "";
      r.on("data", (c) => (body += c));
      r.on("end", () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}

async function probeShopNet() {
  let url = "";
  try { url = fs.readFileSync(REMOTE_URL_FILE, "utf8").replace(/^\uFEFF/, "").trim().replace(/\/+$/, ""); } catch {}
  if (!url) return setShopNets([], "ยังไม่ได้เปิดใช้งานจากนอกร้าน");
  if (!/^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost)[:/])/.test(url)) return setShopNets([], "ลิงก์นอกร้านไม่ถูกต้อง");
  const results = await Promise.allSettled([4, 6].map((family) => whoami(url, family)));
  const found = [];
  let untrusted = false, failed = null;
  results.forEach((r, i) => {
    if (r.status === "rejected") { if (i === 0) failed = r.reason && r.reason.message; return; } // no IPv6 route is normal
    const d = r.value, src = srcIp(d.src), xff = lastXff(d.xff);
    if (src && d.src !== MARK_SRC && netKey(src)) found.push({ mode: "src", key: netKey(src), v: i === 0 ? "IPv4" : "IPv6" });
    else if (xff && xff !== MARK_XFF && netKey(xff)) found.push({ mode: "xff", key: netKey(xff), v: i === 0 ? "IPv4" : "IPv6" });
    else untrusted = true;
  });
  if (found.length) {
    const nets = found.map(({ mode, key }) => ({ mode, key }));
    const v = found.map((n) => n.v);
    for (const key of localV6Keys()) if (!nets.some((n) => n.key === key)) { nets.push({ mode: found[0].mode, key }); if (!v.includes("IPv6")) v.push("IPv6"); }
    return setShopNets(nets, "พร้อมใช้งาน (" + v.join(" + ") + ")");
  }
  if (untrusted) return setShopNets([], "อุโมงค์ไม่ส่งที่อยู่ผู้ใช้มาอย่างน่าเชื่อถือ");
  // keep the last known addresses on a network hiccup
  if (!shopNets.length) setShopNets([], "ตรวจไม่สำเร็จ (ต้องมีอินเทอร์เน็ต): " + failed);
}

// ---------- database: baseline + versioned migrations ----------
function statements(sql) {
  return sql.split(/;\s*\r?\n/).map((s) => s.replace(/^(\s*--.*\r?\n)+/g, "").trim()).filter(Boolean);
}

async function bootstrap() {
  const { PrismaClient } = require("@prisma/client");
  const prisma = new PrismaClient();
  const migDir = path.join(__dirname, "prisma", "migrations-sql");
  const files = fs.existsSync(migDir) ? fs.readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort() : [];

  await prisma.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS "_skppos_migrations" ("name" TEXT NOT NULL PRIMARY KEY, "appliedAt" DATETIME DEFAULT CURRENT_TIMESTAMP)');
  const fresh = !(await prisma.$queryRawUnsafe("SELECT name FROM sqlite_master WHERE type='table' AND name='User'")).length;

  if (fresh) {
    // init.sql always reflects the newest schema, so every migration is already included
    for (const stmt of statements(fs.readFileSync(path.join(__dirname, "prisma", "init.sql"), "utf8"))) await prisma.$executeRawUnsafe(stmt);
    for (const f of files) await prisma.$executeRawUnsafe('INSERT INTO "_skppos_migrations" (name) VALUES (?)', f);
    console.log("database created");
  } else {
    const done = new Set((await prisma.$queryRawUnsafe('SELECT name FROM "_skppos_migrations"')).map((r) => r.name));
    const pending = files.filter((f) => !done.has(f));
    if (pending.length) {
      fs.copyFileSync(DB_FILE, path.join(DATA_DIR, "backups", `pre-migrate-${VERSION}-${Date.now()}.bak`));
      for (const f of pending) {
        console.log("migrating", f);
        for (const stmt of statements(fs.readFileSync(path.join(migDir, f), "utf8"))) await prisma.$executeRawUnsafe(stmt);
        await prisma.$executeRawUnsafe('INSERT INTO "_skppos_migrations" (name) VALUES (?)', f);
      }
    }
  }

  // Seed brand-new databases only: the user may delete any default category or unit
  if (fresh) {
    for (const [i, name] of ["ธูปเทียน", "ผ้าไตร", "สังฆทาน", "ของใช้พระ", "อื่นๆ"].entries()) await prisma.category.create({ data: { name, code: "0" + (i + 1) } });
    for (const [name, symbol] of [["ชิ้น", "ชิ้น"], ["ห่อ", "ห่อ"], ["คู่", "คู่"], ["ใบ", "ใบ"], ["ชุด", "ชุด"], ["กล่อง", "กล่อง"]]) await prisma.unit.create({ data: { name, symbol } });
    await prisma.setting.create({ data: { key: "shopName", value: "วรรณสังฆภัณฑ์" } });
  }
  await prisma.$disconnect();
}

// ---------- daily backup (database + product images) ----------
function backup() {
  try {
    if (!fs.existsSync(DB_FILE)) return;
    const d = new Date().toISOString().slice(0, 10);
    const dir = path.join(DATA_DIR, "backups");
    const dest = path.join(dir, `skppos-${d}.db`);
    if (!fs.existsSync(dest)) fs.copyFileSync(DB_FILE, dest);
    const uploads = path.join(DATA_DIR, "uploads");
    if (fs.existsSync(uploads)) fs.cpSync(uploads, path.join(dir, "uploads"), { recursive: true, force: true });
    const prune = (prefix, keep) => fs.readdirSync(dir).filter((f) => f.startsWith(prefix)).sort().slice(0, -keep).forEach((f) => fs.unlinkSync(path.join(dir, f)));
    prune("skppos-", 14);
    prune("pre-migrate-", 5);
    prune("pre-update-", 5);
  } catch (e) { console.error("backup failed", e.message); }
}

// ---------- auto-update ----------
// Manifest (latest.json): { "version": "1.2.0", "url": "https://.../SKPPOS-Setup.exe", "sha256": "<hex>" }
// Set UPDATE_URL= (empty) in config.env to turn auto-update off.
const DEFAULT_UPDATE_URL = "https://github.com/Spal2Co/SKYPOS/releases/latest/download/latest.json";
const UPDATE_URL = process.env.UPDATE_URL === undefined ? DEFAULT_UPDATE_URL : process.env.UPDATE_URL;
const STATUS_FILE = path.join(DATA_DIR, "update-status.json");
const NOW_FLAG = path.join(DATA_DIR, "update-now");
const UPDATE_DIR = path.join(DATA_DIR, "updates");
let updating = false;

function setStatus(patch) {
  let cur = {};
  try { cur = JSON.parse(fs.readFileSync(STATUS_FILE, "utf8")); } catch {}
  fs.writeFileSync(STATUS_FILE, JSON.stringify({ ...cur, current: VERSION, enabled: !!UPDATE_URL, ...patch }));
}
const newer = (a, b) => {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};
const inNightWindow = () => { const h = new Date().getHours(); return h >= 1 && h < 5; };

// https only (plain http allowed for loopback, for testing the updater locally)
const secureUrl = (x) => { const u = new URL(x); return u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname)); };

async function fetchWithTimeout(url, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: "follow", headers: { "User-Agent": "SKPPOS-updater" } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    if (!secureUrl(r.url)) throw new Error("redirected to non-https");
    return r;
  } finally { clearTimeout(t); }
}

// Run the installer from its own one-off scheduled task: it survives this process being stopped by the installer.
function launchInstaller(exe) {
  const ps = [
    "$ErrorActionPreference='Stop'",
    `$a = New-ScheduledTaskAction -Execute '${exe.replace(/'/g, "''")}' -Argument '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /LOG=${path.join(DATA_DIR, "update-install.log").replace(/'/g, "''")}'`,
    "$t = New-ScheduledTaskTrigger -Once -At (Get-Date).AddYears(1)",
    "$p = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -RunLevel Highest",
    "$s = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 30)",
    "Register-ScheduledTask -TaskName 'SKPPOS-Update' -Action $a -Trigger $t -Principal $p -Settings $s -Force | Out-Null",
    "Start-ScheduledTask -TaskName 'SKPPOS-Update'",
  ].join("; ");
  return new Promise((resolve, reject) => execFile("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps], (err, _o, se) => (err ? reject(new Error(se || err.message)) : resolve())));
}

async function checkForUpdate({ manual }) {
  if (!UPDATE_URL || updating || process.platform !== "win32") return;
  updating = true;
  try {
    setStatus({ state: "checking", checkedAt: new Date().toISOString(), message: "" });
    const manifest = await (await fetchWithTimeout(UPDATE_URL, 20000)).json();
    const ok = manifest && /^\d+\.\d+\.\d+$/.test(manifest.version) && /^[a-f0-9]{64}$/i.test(manifest.sha256 || "") && typeof manifest.url === "string";
    if (!ok) throw new Error("manifest ไม่ถูกต้อง");
    if (!newer(manifest.version, VERSION)) { setStatus({ state: "uptodate", latest: manifest.version, message: "" }); return; }

    // Only accept installers from GitHub or the manifest's own host, over https
    const u = new URL(manifest.url);
    const allowed = secureUrl(manifest.url) && (u.hostname === "github.com" || u.host === new URL(UPDATE_URL).host);
    if (!allowed) throw new Error("แหล่งดาวน์โหลดไม่อยู่ในรายการที่อนุญาต");

    if (!manual && !inNightWindow()) { setStatus({ state: "available", latest: manifest.version, message: "จะอัปเดตเองช่วง 01:00–05:00" }); return; }

    setStatus({ state: "downloading", latest: manifest.version, message: "" });
    fs.mkdirSync(UPDATE_DIR, { recursive: true });
    const buf = Buffer.from(await (await fetchWithTimeout(manifest.url, 15 * 60 * 1000)).arrayBuffer());
    const sum = crypto.createHash("sha256").update(buf).digest("hex");
    if (sum.toLowerCase() !== manifest.sha256.toLowerCase()) throw new Error("ไฟล์อัปเดตไม่ตรงกับค่า hash — ยกเลิก");
    const exe = path.join(UPDATE_DIR, `SKPPOS-Setup-${manifest.version}.exe`);
    fs.writeFileSync(exe, buf);

    // safety copy before touching anything
    if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, path.join(DATA_DIR, "backups", `pre-update-${VERSION}-${Date.now()}.bak`));
    setStatus({ state: "installing", latest: manifest.version, message: "กำลังติดตั้ง ระบบจะรีสตาร์ทสักครู่" });
    await launchInstaller(exe);
  } catch (e) {
    console.error("update failed:", e.message);
    setStatus({ state: "error", message: e.message });
  } finally { updating = false; }
}

function startUpdater() {
  setStatus({ state: UPDATE_URL ? "idle" : "disabled", message: "" });
  if (!UPDATE_URL) return;
  // Remove the one-off installer task and downloaded installers left over from the last update (delayed: the installer may still be finishing)
  setTimeout(() => {
    execFile("powershell.exe", ["-NoProfile", "-Command", "Unregister-ScheduledTask -TaskName 'SKPPOS-Update' -Confirm:$false -ErrorAction SilentlyContinue"], () => {});
    try { fs.rmSync(UPDATE_DIR, { recursive: true, force: true }); } catch {}
  }, 5 * 60 * 1000).unref();
  setTimeout(() => checkForUpdate({ manual: false }), 2 * 60 * 1000).unref();
  setInterval(() => checkForUpdate({ manual: false }), 6 * 3600 * 1000).unref();
  // Admin "update now" button drops a flag file
  setInterval(() => {
    if (fs.existsSync(NOW_FLAG)) { try { fs.unlinkSync(NOW_FLAG); } catch {} checkForUpdate({ manual: true }); }
  }, 10 * 1000).unref();
}

(async () => {
  await bootstrap();
  backup();
  setInterval(backup, 6 * 3600 * 1000).unref();
  startUpdater();

  // Run the stock Next standalone server privately on loopback; this process is the public front door.
  const INNER = PORT + 1000 > 65535 ? PORT - 1000 : PORT + 1000;
  const child = spawn(process.execPath, [path.join(__dirname, "server.js")], {
    env: { ...process.env, PORT: String(INNER), HOSTNAME: "127.0.0.1" },
    stdio: "inherit",
  });
  child.on("exit", (code) => process.exit(code || 1));
  setTimeout(probeShopNet, 20000);
  setInterval(probeShopNet, 10 * 60 * 1000);
  process.on("exit", () => child.kill());

  const frontDoor = (lanAllowed) => http.createServer((req, res) => {
    const headers = { ...req.headers };
    delete headers["x-skppos-lan"];
    delete headers["x-skppos-shop"];
    if (lanAllowed && isLan(req)) headers["x-skppos-lan"] = "1";
    if (!lanAllowed) {
      if (req.url.startsWith("/__skppos-whoami")) {
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        // also what a phone sees when it opens the link: does the shop recognise it as being in the shop?
        return res.end(JSON.stringify({ src: req.headers["tailscale-ingress-src"] || null, xff: req.headers["x-forwarded-for"] || null, inShop: isShopCaller(req) }));
      }
      // from the shop's own public address: same rights as the shop network, once logged in (checked by proxy.ts)
      if (isShopCaller(req)) headers["x-skppos-shop"] = "1";
    }
    const up = http.request({ host: "127.0.0.1", port: INNER, method: req.method, path: req.url, headers }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on("error", () => { if (!res.headersSent) { res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "2" }); } res.end("ระบบกำลังเริ่มทำงาน กรุณารอสักครู่แล้วรีเฟรช"); });
    req.pipe(up);
  });
  frontDoor(true).listen(PORT, "0.0.0.0", () => console.log(`SKPPOS ${VERSION} ready on port ${PORT}`));
  // The tunnel (Tailscale Funnel) connects here from loopback: whatever it sends is from outside the shop
  // A busy port must not take the shop down: only outside access is lost
  frontDoor(false).on("error", (e) => console.error("tunnel port unavailable:", e.message)).listen(PORT + 1, "127.0.0.1");
})().catch((e) => { console.error(e); process.exit(1); });
