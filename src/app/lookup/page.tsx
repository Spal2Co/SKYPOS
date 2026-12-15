"use client";
import { useEffect, useRef, useState } from "react";

type Item = { sku: string; name: string; price: number; stock: number; unit: string };

export default function Lookup() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);

  async function search(text: string) {
    const t = text.trim();
    if (!t) return setItems([]);
    setBusy(true);
    try {
      const r = await fetch(`/api/lookup?q=${encodeURIComponent(t)}`, { cache: "no-store" });
      setItems(r.ok ? (await r.json()).products : []);
    } finally { setBusy(false); }
  }

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 16 }}>
      <h1 style={{ color: "var(--navy)", margin: "8px 0 2px" }}>เช็คราคา / จำนวนสินค้า</h1>
      <p className="muted" style={{ marginTop: 0 }}>พิมพ์ชื่อ รหัส หรือสแกนบาร์โค้ด</p>
      <input ref={ref} className="search" style={{ width: "100%" }} inputMode="search" placeholder="🔎 ค้นหาสินค้า" value={q}
        onChange={(e) => { setQ(e.target.value); search(e.target.value); }}
        onKeyDown={(e) => { if (e.key === "Enter") { search(q); setQ(""); } }} />
      <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
        {items.map((p) => (
          <div key={p.sku} style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 12, padding: 14, display: "flex", justifyContent: "space-between", gap: 10 }}>
            <div><b>{p.name}</b><div className="muted">{p.sku}</div></div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: "var(--teal)" }}>฿{p.price.toLocaleString()}</div>
              <div style={{ color: p.stock > 0 ? "var(--success)" : "var(--danger)" }}>คงเหลือ {p.stock} {p.unit}</div>
            </div>
          </div>
        ))}
        {!busy && q.trim() && items.length === 0 && <div className="empty">ไม่พบสินค้า</div>}
      </div>
    </main>
  );
}
