"use client";
import { useEffect, useState } from "react";
import { resizeToJpeg } from "@/lib/resize-image";
import { qrUrl } from "@/lib/shop-qr";

type UpdateStatus = { state: string; current: string | null; latest?: string; message?: string; enabled?: boolean; checkedAt?: string };
const STATE_TEXT: Record<string, string> = { idle: "ยังไม่ได้ตรวจ", checking: "กำลังตรวจสอบ...", uptodate: "เป็นเวอร์ชันล่าสุดแล้ว", available: "มีเวอร์ชันใหม่", downloading: "กำลังดาวน์โหลด...", installing: "กำลังติดตั้ง...", error: "อัปเดตไม่สำเร็จ", disabled: "ปิดการอัปเดตอัตโนมัติ", unknown: "-" };

const FIELDS: [string, string][] = [
  ["shopName", "ชื่อร้าน"], ["shopAddress", "ที่อยู่"], ["shopPhone", "โทรศัพท์"], ["shopTaxId", "เลขประจำตัวผู้เสียภาษี"], ["receiptFooter", "ข้อความท้ายใบเสร็จ"],
];

export default function SettingsPage() {
  const [v, setV] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [pin, setPin] = useState("");
  const [remote, setRemote] = useState<{ hasPin: boolean; stockUser?: string; hasStockPin?: boolean; remoteUrl: string; shopNet?: { ok: boolean; reason: string } }>({ hasPin: false, remoteUrl: "" });
  const [pinMsg, setPinMsg] = useState("");
  const [up, setUp] = useState<UpdateStatus | null>(null);
  const [qr, setQr] = useState({ version: 0, missing: false });
  const [qrMsg, setQrMsg] = useState("");
  useEffect(() => { setQr({ version: Date.now(), missing: false }); }, []);
  async function sendQr(body: { dataUrl: string } | { remove: true }) {
    const r = await fetch("/api/settings/qr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) return setQrMsg((await r.json().catch(() => ({}))).error || "บันทึกไม่สำเร็จ");
    setQr({ version: Date.now(), missing: false }); setQrMsg("บันทึกแล้ว");
  }
  async function pickQr(file: File | undefined) {
    if (!file) return;
    try { await sendQr({ dataUrl: await resizeToJpeg(file, 1000, 0.92) }); }
    catch (e) { setQrMsg(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ"); }
  }
  const loadUp = () => fetch("/api/update", { cache: "no-store" }).then((r) => r.json()).then(setUp).catch(() => {});
  useEffect(() => { loadUp(); const t = setInterval(loadUp, 5000); return () => clearInterval(t); }, []);
  async function updateNow() { await fetch("/api/update", { method: "POST" }); setUp((u) => (u ? { ...u, state: "checking" } : u)); }
  useEffect(() => { fetch("/api/settings").then((r) => r.json()).then((d) => { setV(d); setRemote(d); }); }, []);
  async function savePin(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) });
    if (!r.ok) return setPinMsg((await r.json().catch(() => ({}))).message || "บันทึกไม่สำเร็จ");
    setPin(""); setPinMsg("บันทึก PIN แล้ว"); setRemote((x) => ({ ...x, hasPin: true }));
  }
  const [stock, setStock] = useState({ user: "", pin: "" });
  const [stockMsg, setStockMsg] = useState("");
  useEffect(() => { setStock((s) => ({ ...s, user: remote.stockUser ?? "" })); }, [remote.stockUser]);
  async function saveStock(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stockUser: stock.user, stockPin: stock.pin }) });
    if (!r.ok) return setStockMsg((await r.json().catch(() => ({}))).message || "บันทึกไม่สำเร็จ");
    setStock((s) => ({ ...s, pin: "" })); setStockMsg("บันทึกบัญชีสต็อกแล้ว"); setRemote((x) => ({ ...x, stockUser: stock.user.trim().toLowerCase(), hasStockPin: true }));
  }
  async function removeStock() {
    if (!confirm("ปิดบัญชีสต็อก? (คนที่ล็อกอินอยู่จะหลุดภายใน 12 ชั่วโมง)")) return;
    const r = await fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stockRemove: true }) });
    if (r.ok) { setStock({ user: "", pin: "" }); setStockMsg("ปิดบัญชีสต็อกแล้ว"); setRemote((x) => ({ ...x, stockUser: "", hasStockPin: false })); }
  }
  async function save() {
    const r = await fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
    setMsg(r.ok ? "บันทึกแล้ว" : "บันทึกไม่สำเร็จ");
  }
  return (
    <main className="admin-shell"><header className="admin-topbar"><div><a href="/admin" className="back-link">← ศูนย์จัดการระบบ</a><h1>ตั้งค่าร้าน</h1></div><a href="/" className="dark-button">หน้าขาย POS</a></header><section className="admin-content">
      <section className="panel" style={{ padding: 20, display: "grid", gap: 12, maxWidth: 560 }}>
        {FIELDS.map(([k, label]) => (
          <label key={k} style={{ display: "grid", gap: 4 }}>{label}
            <input className="search-input" value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </label>
        ))}
        <div><button className="button primary" onClick={save}>บันทึก</button> {msg && <span className="muted">{msg}</span>}</div>
      </section>
      <section className="panel" style={{ maxWidth: 560 }}>
        <div className="panel-header"><h2 style={{ margin: 0 }}>บัญชีพนักงานสต็อก</h2></div>
        <p className="muted">ทำได้เฉพาะงานสต็อก (สินค้า หมวดหมู่ สต็อก จัดซื้อ) แก้ตั้งค่า/ดูยอดขายไม่ได้ ล็อกอินได้เฉพาะตอนอยู่ที่ร้าน และไม่จำการล็อกอิน (ปิดเบราว์เซอร์แล้วต้องล็อกอินใหม่)</p>
        <form onSubmit={saveStock} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input className="search-input" aria-label="ชื่อผู้ใช้สต็อก" placeholder="ชื่อผู้ใช้ (a-z 0-9)" autoCapitalize="none" value={stock.user} onChange={(e) => setStock({ ...stock, user: e.target.value })} />
          <input className="search-input" type="password" inputMode="numeric" aria-label="PIN สต็อก" placeholder={remote.hasStockPin ? "PIN ใหม่ (เว้นว่าง = ใช้เดิม)" : "PIN 6-12 หลัก"} value={stock.pin} onChange={(e) => setStock({ ...stock, pin: e.target.value })} />
          <button className="button primary">บันทึก</button>
          {remote.hasStockPin && <button type="button" className="button" onClick={removeStock}>ปิดบัญชีสต็อก</button>}
        </form>
        {stockMsg && <p className="muted">{stockMsg}</p>}
      </section>
      <section className="panel" style={{ maxWidth: 560 }}>
        <div className="panel-header"><h2 style={{ margin: 0 }}>QR รับเงินโอน</h2></div>
        <p className="muted">แสดงที่หน้าขายเมื่อกด “โอน” — ตรวจชื่อบัญชีใน QR ให้ถูกต้องก่อนใช้</p>
        {qr.version > 0 && (qr.missing ? <p>ยังไม่มีรูป QR</p> : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qrUrl(qr.version)} alt="QR รับเงินของร้าน" style={{ maxWidth: 220, display: "block", marginBottom: 8 }} onError={() => setQr((x) => ({ ...x, missing: true }))} />
        ))}
        <input type="file" accept="image/*" aria-label="เลือกรูป QR" onChange={(e) => { pickQr(e.target.files?.[0]); e.target.value = ""; }} />
        {!qr.missing && <button className="button" onClick={() => confirm("ลบรูป QR ของร้าน?") && sendQr({ remove: true })}>ลบรูป</button>}
        {qrMsg && <p className="muted">{qrMsg}</p>}
      </section>
      <section className="panel" style={{ maxWidth: 560 }}>
        <div className="panel-header"><h2 style={{ margin: 0 }}>ใช้งานจากนอกร้าน</h2></div>
        {remote.remoteUrl ? (
          <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/api/remote-qr" alt="QR เปิดลิงก์ร้าน" width={180} height={180} style={{ border: "1px solid var(--line)", borderRadius: 8 }} />
            <div><p style={{ marginTop: 0 }}>สแกนด้วยมือถือเพื่อเปิดระบบ</p><a href={remote.remoteUrl}><b style={{ wordBreak: "break-all" }}>{remote.remoteUrl}</b></a><p><a className="button" href="/api/remote-qr" target="_blank" rel="noreferrer">เปิดรูป QR เต็ม (พิมพ์ได้)</a></p></div>
          </div>
        ) : <p>ลิงก์นอกร้าน: <b>ยังไม่เปิด (ที่คอมร้าน เปิด Start menu &gt; SKPPOS &gt; เปิดใช้นอกร้าน)</b></p>}
        <p className="muted">นอกร้าน: เช็คราคาใช้ PIN • จัดการระบบใช้รหัสผู้ดูแล • ขายไม่ได้ (ขายได้เฉพาะตอนมือถืออยู่ใน Wi-Fi ร้านและล็อกอินแล้ว)</p>
        {remote.remoteUrl && <p className="muted">ตรวจว่าอยู่ในร้านไหม (ใช้ขายผ่านลิงก์นี้): <b>{remote.shopNet?.ok ? "พร้อมใช้งาน" : `ใช้ไม่ได้ — ${remote.shopNet?.reason ?? ""}`}</b></p>}
        <form onSubmit={savePin} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input className="search-input" type="password" inputMode="numeric" aria-label="PIN ใหม่" placeholder={remote.hasPin ? "PIN ใหม่ (ตั้งไว้แล้ว)" : "ตั้ง PIN 6-12 หลัก"} value={pin} onChange={(e) => setPin(e.target.value)} />
          <button className="button primary">บันทึก PIN</button>
        </form>
        {pinMsg && <p className="muted">{pinMsg}</p>}
      </section>
      <section className="panel" style={{ maxWidth: 560 }}>
        <div className="panel-header"><h2 style={{ margin: 0 }}>อัปเดตโปรแกรม</h2></div>
        <p>เวอร์ชันที่ใช้อยู่: <b>{up?.current ?? "-"}</b>{up?.latest && up.latest !== up.current && <> • เวอร์ชันล่าสุด: <b>{up.latest}</b></>}</p>
        <p>สถานะ: <b>{STATE_TEXT[up?.state ?? "unknown"] ?? up?.state}</b>{up?.message && <span className="muted"> — {up.message}</span>}</p>
        <p className="muted">ตรวจสอบเองทุก 6 ชั่วโมง และติดตั้งอัตโนมัติช่วง 01:00–05:00 ระหว่างติดตั้งระบบจะหยุดประมาณ 1 นาที</p>
        <button className="button primary" disabled={!up?.enabled || ["checking", "downloading", "installing"].includes(up?.state ?? "")} onClick={updateNow}>ตรวจสอบ / อัปเดตตอนนี้</button>
      </section>
    </section></main>
  );
}
