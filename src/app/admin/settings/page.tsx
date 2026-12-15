"use client";
import { useEffect, useState } from "react";

type UpdateStatus = { state: string; current: string | null; latest?: string; message?: string; enabled?: boolean; checkedAt?: string };
const STATE_TEXT: Record<string, string> = { idle: "ยังไม่ได้ตรวจ", checking: "กำลังตรวจสอบ...", uptodate: "เป็นเวอร์ชันล่าสุดแล้ว", available: "มีเวอร์ชันใหม่", downloading: "กำลังดาวน์โหลด...", installing: "กำลังติดตั้ง...", error: "อัปเดตไม่สำเร็จ", disabled: "ปิดการอัปเดตอัตโนมัติ", unknown: "-" };

const FIELDS: [string, string][] = [
  ["shopName", "ชื่อร้าน"], ["shopAddress", "ที่อยู่"], ["shopPhone", "โทรศัพท์"], ["shopTaxId", "เลขประจำตัวผู้เสียภาษี"], ["receiptFooter", "ข้อความท้ายใบเสร็จ"],
];

export default function SettingsPage() {
  const [v, setV] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [up, setUp] = useState<UpdateStatus | null>(null);
  const loadUp = () => fetch("/api/update", { cache: "no-store" }).then((r) => r.json()).then(setUp).catch(() => {});
  useEffect(() => { loadUp(); const t = setInterval(loadUp, 5000); return () => clearInterval(t); }, []);
  async function updateNow() { await fetch("/api/update", { method: "POST" }); setUp((u) => (u ? { ...u, state: "checking" } : u)); }
  useEffect(() => { fetch("/api/settings").then((r) => r.json()).then(setV); }, []);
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
        <div className="panel-header"><h2 style={{ margin: 0 }}>อัปเดตโปรแกรม</h2></div>
        <p>เวอร์ชันที่ใช้อยู่: <b>{up?.current ?? "-"}</b>{up?.latest && up.latest !== up.current && <> • เวอร์ชันล่าสุด: <b>{up.latest}</b></>}</p>
        <p>สถานะ: <b>{STATE_TEXT[up?.state ?? "unknown"] ?? up?.state}</b>{up?.message && <span className="muted"> — {up.message}</span>}</p>
        <p className="muted">ตรวจสอบเองทุก 6 ชั่วโมง และติดตั้งอัตโนมัติช่วง 01:00–05:00 ระหว่างติดตั้งระบบจะหยุดประมาณ 1 นาที</p>
        <button className="button primary" disabled={!up?.enabled || ["checking", "downloading", "installing"].includes(up?.state ?? "")} onClick={updateNow}>ตรวจสอบ / อัปเดตตอนนี้</button>
      </section>
    </section></main>
  );
}
