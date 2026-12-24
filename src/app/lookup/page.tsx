"use client";
import { cartonNote } from "@/lib/carton";
import { useEffect, useRef, useState } from "react";
import { groupProducts } from "@/lib/variant";

type Item = { sku: string; name: string; groupName: string | null; price: number; stock: number; cartonSize: number | null; unit: string };

export default function Lookup() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  useEffect(() => { ref.current?.focus(); fetch("/api/lookup", { cache: "no-store" }).then((r) => { if (r.status === 401) setLocked(true); }).catch(() => {}); }, []);

  async function search(text: string) {
    const t = text.trim();
    if (!t) return setItems([]);
    setBusy(true);
    try {
      const r = await fetch(`/api/lookup?q=${encodeURIComponent(t)}`, { cache: "no-store" });
      if (r.status === 401) setLocked(true);
      setItems(r.ok ? (await r.json()).products : []);
    } finally { setBusy(false); }
  }

  async function unlock(e: React.FormEvent) {
    e.preventDefault(); setPinError("");
    const r = await fetch("/api/lookup/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) });
    setPin("");
    if (!r.ok) return setPinError((await r.json().catch(() => ({}))).message || "PIN ไม่ถูกต้อง");
    setLocked(false); search(q);
  }

  if (locked) return (
    <main style={{ maxWidth: 360, margin: "0 auto", padding: 16 }}>
      <h1 style={{ color: "var(--navy)" }}>ใส่ PIN ร้าน</h1>
      <form onSubmit={unlock} style={{ display: "grid", gap: 10 }}>
        <input className="search" style={{ width: "100%" }} autoFocus type="password" inputMode="numeric" aria-label="PIN" value={pin} onChange={(e) => setPin(e.target.value)} />
        <button className="primary-button">ตกลง</button>
      </form>
      {pinError && <p style={{ color: "var(--danger)" }}>{pinError}</p>}
    </main>
  );

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 16 }}>
      <h1 style={{ color: "var(--navy)", margin: "8px 0 2px" }}>เช็คราคา / จำนวนสินค้า</h1>
      <p className="muted" style={{ marginTop: 0 }}>พิมพ์ชื่อ รหัส หรือสแกนบาร์โค้ด</p>
      <input ref={ref} className="search" style={{ width: "100%" }} inputMode="search" placeholder="🔎 ค้นหาสินค้า" value={q}
        onChange={(e) => { setQ(e.target.value); search(e.target.value); }}
        onKeyDown={(e) => { if (e.key === "Enter") { search(q); setQ(""); } }} />
      <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
        {groupProducts(items).map((g) => g.items.length === 1 ? <Row key={g.items[0].sku} p={g.items[0]} /> : (
          <details key={g.name} style={{ border: "1px solid var(--gold)", background: "var(--gold-soft)", borderRadius: 12, padding: 10 }}>
            <summary style={{ cursor: "pointer" }}><b>{g.name}</b> • {g.items.length} แบบ • คงเหลือรวม {g.items.reduce((s, p) => s + p.stock, 0)}</summary>
            <div style={{ display: "grid", gap: 8, marginTop: 8 }}>{g.items.map((p) => <Row key={p.sku} p={p} />)}</div>
          </details>
        ))}
        {!busy && q.trim() && items.length === 0 && <div className="empty">ไม่พบสินค้า</div>}
      </div>
      <p style={{ textAlign: "center", marginTop: 24 }}><a href="/admin" className="muted">สำหรับผู้ดูแล</a></p>
    </main>
  );
}

function Row({ p }: { p: Item }) {
  return (
          <div style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 12, padding: 14, display: "flex", justifyContent: "space-between", gap: 10 }}>
            <div><b>{p.name}</b><div className="muted">{p.sku}</div></div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: "var(--teal)" }}>฿{p.price.toLocaleString()}</div>
              <div style={{ color: p.stock > 0 ? "var(--success)" : "var(--danger)" }}>คงเหลือ {p.stock} {p.unit}{cartonNote(p.stock, p.cartonSize)}</div>
            </div>
          </div>
  );
}
