"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function UsersPage() {
  const [admin, setAdmin] = useState("");
  const [accounts, setAccounts] = useState<{ user: string }[]>([]);
  const [form, setForm] = useState({ user: "", pin: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function load() {
    const d = await fetch("/api/users", { cache: "no-store" }).then((r) => r.json());
    setAdmin(d.admin ?? ""); setAccounts(d.accounts ?? []);
  }
  useEffect(() => { load().catch(() => setMsg({ ok: false, text: "โหลดข้อมูลไม่สำเร็จ" })); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const exists = accounts.some((a) => a.user === form.user.trim().toLowerCase());
    if (exists && !confirm(`มีบัญชี ${form.user} อยู่แล้ว เปลี่ยน PIN ใหม่?`)) return;
    const r = await fetch("/api/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return setMsg({ ok: false, text: d.message ?? "บันทึกไม่สำเร็จ" });
    setMsg({ ok: true, text: exists ? "เปลี่ยน PIN แล้ว" : "เพิ่มบัญชีแล้ว" }); setForm({ user: "", pin: "" }); await load();
  }
  async function remove(user: string) {
    if (!confirm(`ลบบัญชี ${user}? (ถ้าล็อกอินอยู่จะหลุดภายใน 12 ชั่วโมง)`)) return;
    const r = await fetch(`/api/users?user=${encodeURIComponent(user)}`, { method: "DELETE" });
    setMsg(r.ok ? { ok: true, text: `ลบ ${user} แล้ว` } : { ok: false, text: "ลบไม่สำเร็จ" }); await load();
  }

  return (
    <main className="admin-shell"><header className="admin-topbar"><div><Link href="/admin" className="back-link">← ศูนย์จัดการระบบ</Link><h1>ผู้ใช้งานและสิทธิ์</h1></div><Link href="/" className="dark-button">หน้าขาย POS</Link></header>
      <section className="admin-content">
        <div className="table-card"><table><thead><tr><th>ชื่อผู้ใช้</th><th>สิทธิ์</th><th></th></tr></thead><tbody>
          <tr><td><b>{admin}</b></td><td>ผู้ดูแล — ทุกเมนู (รหัสผ่านตั้งตอนติดตั้ง)</td><td></td></tr>
          {accounts.map((a) => <tr key={a.user}><td><b>{a.user}</b></td><td>สต็อก — สินค้า หมวดหมู่ สต็อก จัดซื้อ เบิกสินค้า</td><td><button className="secondary-button" onClick={() => remove(a.user)}>ลบ</button></td></tr>)}
        </tbody></table></div>
        <section className="panel" style={{ maxWidth: 640, marginTop: 16 }}>
          <div className="panel-header"><h2 style={{ margin: 0 }}>เพิ่มบัญชีสต็อก</h2></div>
          <p className="muted">ล็อกอินได้เฉพาะตอนอยู่ที่ร้าน ไม่จำการล็อกอิน (ปิดเบราว์เซอร์แล้วต้องล็อกอินใหม่) ใส่ชื่อเดิมอีกครั้งเพื่อเปลี่ยน PIN</p>
          <form onSubmit={add} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input className="search-input" aria-label="ชื่อผู้ใช้" placeholder="ชื่อผู้ใช้ (a-z 0-9)" autoCapitalize="none" required value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} />
            <input className="search-input" type="password" inputMode="numeric" aria-label="PIN" placeholder="PIN 6-12 หลัก" required value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} />
            <button className="primary-button">เพิ่ม</button>
          </form>
          {msg && <p style={{ color: msg.ok ? "var(--success)" : "var(--danger)" }}>{msg.text}</p>}
        </section>
      </section></main>
  );
}
