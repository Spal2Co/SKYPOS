"use client";
import { cartonNote } from "@/lib/carton";
import { useEffect, useMemo, useRef, useState } from "react";

type Product = { id: string; sku: string; name: string; stockQty: number; cartonSize: number | null; unit: { name: string; symbol: string | null }; barcodes: { barcode: string }[] };
type Line = { product: Product; qty: string };
type Withdrawal = { id: string; docNo: string; destination: string; note: string | null; status: string; createdAt: string; items: { qty: number; unit: string; product: { sku: string; name: string } }[] };

const unitOf = (p: Product) => p.unit.symbol || p.unit.name;

export default function WithdrawalsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [history, setHistory] = useState<Withdrawal[]>([]);
  const [destinations, setDestinations] = useState<string[]>([]);
  const [destination, setDestination] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; id?: string } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  async function load() {
    const [p, w] = await Promise.all([fetch("/api/products?active=true", { cache: "no-store" }).then((r) => r.json()), fetch("/api/withdrawals", { cache: "no-store" }).then((r) => r.json())]);
    setProducts(p.products ?? []); setHistory(w.withdrawals ?? []); setDestinations(w.destinations ?? []);
    setDestination((d) => d || w.destinations?.[0] || "");
  }
  useEffect(() => { load().catch(() => setMsg({ ok: false, text: "โหลดข้อมูลไม่สำเร็จ" })); }, []);

  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return products.filter((p) => `${p.name} ${p.sku} ${p.barcodes.map((b) => b.barcode).join(" ")}`.toLowerCase().includes(t)).slice(0, 8);
  }, [products, q]);

  function add(p: Product) {
    setLines((ls) => (ls.some((l) => l.product.id === p.id) ? ls.map((l) => (l.product.id === p.id ? { ...l, qty: String((Number(l.qty) || 0) + 1) } : l)) : [...ls, { product: p, qty: "1" }]));
    setQ(""); setMsg(null); searchRef.current?.focus();
  }
  // the barcode scanner types the code and presses Enter
  function onEnter() {
    const t = q.trim();
    const hit = products.find((p) => p.barcodes.some((b) => b.barcode === t)) ?? products.find((p) => p.sku.toLowerCase() === t.toLowerCase()) ?? (matches.length === 1 ? matches[0] : undefined);
    if (hit) add(hit); else if (t) setMsg({ ok: false, text: `ไม่พบสินค้า ${t}` });
  }

  const over = lines.filter((l) => Number(l.qty) > l.product.stockQty);
  const canSave = !saving && destination.trim() !== "" && lines.length > 0 && lines.every((l) => Number(l.qty) > 0) && over.length === 0;

  async function save() {
    setSaving(true); setMsg(null);
    try {
      const r = await fetch("/api/withdrawals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ destination, note, items: lines.map((l) => ({ productId: l.product.id, qty: Number(l.qty) })) }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "บันทึกไม่สำเร็จ");
      setMsg({ ok: true, text: `บันทึกใบเบิก ${d.docNo} แล้ว หักสต็อกเรียบร้อย`, id: d.id });
      setLines([]); setNote(""); await load();
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" }); } finally { setSaving(false); }
  }

  async function cancel(w: Withdrawal) {
    if (!confirm(`ยกเลิกใบเบิก ${w.docNo}? สินค้าจะถูกคืนเข้าสต็อก`)) return;
    const r = await fetch(`/api/withdrawals/${w.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cancel" }) });
    const d = await r.json().catch(() => ({}));
    setMsg(r.ok ? { ok: true, text: `ยกเลิก ${w.docNo} และคืนสต็อกแล้ว` } : { ok: false, text: d.error ?? "ยกเลิกไม่สำเร็จ" });
    await load();
  }

  return (
    <main className="admin-shell"><header className="admin-topbar"><div><a href="/admin" className="back-link">← ศูนย์จัดการระบบ</a><h1>เบิกสินค้า</h1></div><a href="/" className="dark-button">หน้าขาย POS</a></header><section className="admin-content">
      <section className="panel" style={{ display: "grid", gap: 12 }}>
        <div className="panel-header"><div><h2>ใบเบิกใหม่</h2><p>เบิกของออกไปอีกร้าน บันทึกแล้วหักสต็อกทันที</p></div></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 10 }}>
          <label style={{ display: "grid", gap: 4 }}>เบิกไปที่
            <input className="search-input" list="dest-list" placeholder="เช่น ร้านสาขา 2" value={destination} onChange={(e) => setDestination(e.target.value)} />
            <datalist id="dest-list">{destinations.map((d) => <option key={d} value={d} />)}</datalist>
          </label>
          <label style={{ display: "grid", gap: 4 }}>หมายเหตุ (ถ้ามี)
            <input className="search-input" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </div>
        <div>
          <input ref={searchRef} className="search-input" autoFocus placeholder="🔎 สแกนบาร์โค้ด / พิมพ์ชื่อ / SKU แล้วกด Enter" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onEnter()} style={{ width: "100%" }} />
          {matches.length > 0 && <div style={{ display: "grid", gap: 4, marginTop: 6 }}>{matches.map((p) => (
            <button key={p.id} type="button" className="chip" style={{ textAlign: "left", display: "flex", justifyContent: "space-between", gap: 8 }} onClick={() => add(p)}>
              <span>{p.name} <small>{p.sku}</small></span><span>เหลือ {p.stockQty} {unitOf(p)}{cartonNote(p.stockQty, p.cartonSize)}</span>
            </button>))}</div>}
        </div>
        <div className="table-wrap"><table><thead><tr><th>สินค้า</th><th>คงเหลือ</th><th>จำนวนเบิก</th><th></th></tr></thead><tbody>
          {lines.map((l) => (
            <tr key={l.product.id}>
              <td><strong>{l.product.name}</strong><small style={{ display: "block" }}>{l.product.sku}</small></td>
              <td>{l.product.stockQty} {unitOf(l.product)}{cartonNote(l.product.stockQty, l.product.cartonSize)}</td>
              <td><input type="number" min="0.001" step="0.001" aria-label={`จำนวนเบิก ${l.product.name}`} value={l.qty} style={{ width: 90, borderColor: Number(l.qty) > l.product.stockQty ? "var(--danger)" : undefined }}
                onChange={(e) => setLines((ls) => ls.map((x) => (x.product.id === l.product.id ? { ...x, qty: e.target.value } : x)))} /> {unitOf(l.product)}
                {Number(l.qty) > l.product.stockQty && <small style={{ color: "var(--danger)", display: "block" }}>เกินสต็อก</small>}</td>
              <td><button type="button" className="icon-button" aria-label="ลบรายการ" onClick={() => setLines((ls) => ls.filter((x) => x.product.id !== l.product.id))}>×</button></td>
            </tr>))}
          {!lines.length && <tr><td colSpan={4}>ยังไม่มีรายการ สแกนหรือค้นหาสินค้าด้านบน</td></tr>}
        </tbody></table></div>
        <div><button className="button primary" disabled={!canSave} onClick={save}>{saving ? "กำลังบันทึก..." : `บันทึกการเบิก${lines.length ? ` (${lines.length} รายการ)` : ""}`}</button></div>
        {msg && <div className={`alert ${msg.ok ? "success" : "error"}`}>{msg.text}{msg.id && <> • <a href={`/admin/withdrawals/${msg.id}?print=1`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>พิมพ์ใบเบิก</a></>}</div>}
      </section>

      <section className="panel">
        <div className="panel-header"><div><h2>ประวัติการเบิก</h2><p>ล่าสุด 100 ใบ</p></div></div>
        <div className="table-wrap"><table><thead><tr><th>เลขที่</th><th>วันที่</th><th>เบิกไปที่</th><th>รายการ</th><th></th></tr></thead><tbody>
          {history.map((w) => (
            <tr key={w.id} style={w.status === "CANCELLED" ? { opacity: 0.55 } : undefined}>
              <td>{w.docNo}{w.status === "CANCELLED" && <small style={{ display: "block", color: "var(--danger)" }}>ยกเลิกแล้ว</small>}</td>
              <td>{new Date(w.createdAt).toLocaleString("th-TH")}</td>
              <td>{w.destination}{w.note && <small style={{ display: "block" }}>{w.note}</small>}</td>
              <td>{w.items.map((i) => `${i.product.name} ×${i.qty}`).join(", ")}</td>
              <td style={{ whiteSpace: "nowrap" }}><a className="button" href={`/admin/withdrawals/${w.id}`} target="_blank" rel="noreferrer">ดู/พิมพ์</a>{" "}{w.status !== "CANCELLED" && <button className="button" onClick={() => cancel(w)}>ยกเลิก</button>}</td>
            </tr>))}
          {!history.length && <tr><td colSpan={5}>ยังไม่มีการเบิก</td></tr>}
        </tbody></table></div>
      </section>
    </section></main>
  );
}
