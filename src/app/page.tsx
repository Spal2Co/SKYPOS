"use client";
import { cartonNote } from "@/lib/carton";
import { groupImage, groupProducts, optionLabel } from "@/lib/variant";
import ZoomImg from "@/components/ZoomImg";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { qrUrl } from "@/lib/shop-qr";

type Product = {
  category: { id: string; name: string };
  groupName: string | null; color: string | null; size: string | null; style: string | null;
  id: string; sku: string; name: string; imageUrl: string | null; sellingPrice: number; stockQty: number; cartonSize: number | null;
  unit: { name: string; symbol: string | null }; barcodes: { barcode: string; quantity: number }[];
};
type CartItem = Product & { qty: number };
type Customer = { id: string; code: string; name: string; phone: string | null; creditLimit: number; balance: number };
type Mode = "sell" | "price" | "stock";

const METHODS = [["CASH", "เงินสด"], ["TRANSFER", "โอน"]] as const;
const baht = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const unitOf = (p: Product) => p.unit.symbol || p.unit.name;

export default function Home() {
  const [mode, setMode] = useState<Mode>("sell");
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("");
  const [picker, setPicker] = useState<{ name: string; items: Product[] } | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [custQ, setCustQ] = useState("");
  const [discount, setDiscount] = useState("");
  const [method, setMethod] = useState<string>("CASH");
  const [paid, setPaid] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [found, setFound] = useState<Product | null>(null);
  const [lastSale, setLastSale] = useState<{ id: string; no: string } | null>(null);
  const [printJob, setPrintJob] = useState<{ id: string; n: number } | null>(null);
  const [newCust, setNewCust] = useState(false);
  const [nc, setNc] = useState({ name: "", phone: "", creditLimit: "" });
  const [qr, setQr] = useState<{ version: number; missing: boolean } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([
      fetch("/api/products?active=true", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/customers", { cache: "no-store" }).then((r) => r.json()),
    ]);
    setProducts(p.products ?? []);
    setCustomers(Array.isArray(c) ? c : []);
  }, []);
  useEffect(() => { load().catch(() => setMsg({ ok: false, text: "โหลดข้อมูลไม่สำเร็จ" })); }, [load]);

  // a product card (or an option in the picker) was tapped
  function choose(p: Product) { if (mode === "sell") { addToCart(p); focusSearch(); } else setFound(p); }
  const focusSearch = () => setTimeout(() => searchRef.current?.focus(), 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const inCat = cat ? products.filter((p) => p.category.id === cat) : products;
    if (!q) return inCat;
    return inCat.filter((p) => `${p.name} ${p.sku} ${p.barcodes.map((b) => b.barcode).join(" ")}`.toLowerCase().includes(q));
  }, [products, search, cat]);
  const categories = useMemo(() => [...new Map(products.map((p) => [p.category.id, p.category.name])).entries()].sort((a, b) => a[1].localeCompare(b[1], "th")), [products]);

  const subtotal = cart.reduce((s, i) => s + i.sellingPrice * i.qty, 0);
  const disc = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const total = Math.round((subtotal - disc) * 100) / 100;
  const received = paid === "" ? 0 : Number(paid) || 0;
  const shortfall = Math.max(0, Math.round((total - received) * 100) / 100);
  const change = method === "CASH" ? Math.max(0, Math.round((received - total) * 100) / 100) : 0;
  const creditPart = customer && shortfall > 0 ? shortfall : 0;
  const canPay = cart.length > 0 && !saving && (shortfall === 0 || (creditPart > 0 && customer && customer.creditLimit > 0));

  function addToCart(p: Product, qty = 1) {
    if (p.stockQty <= 0) return setMsg({ ok: false, text: `${p.name} หมดสต็อก` });
    setCart((c) => {
      const f = c.find((i) => i.id === p.id);
      const next = Math.min((f?.qty ?? 0) + qty, p.stockQty);
      return f ? c.map((i) => (i.id === p.id ? { ...i, qty: next } : i)) : [...c, { ...p, qty: Math.min(qty, p.stockQty) }];
    });
  }
  function setQty(id: string, qty: number) {
    const p = products.find((x) => x.id === id);
    const n = Math.max(0.001, qty);
    setCart((c) => c.map((i) => (i.id === id ? { ...i, qty: p ? Math.min(n, p.stockQty) : n } : i)));
  }

  // Scanner types the code then Enter. Exact barcode / SKU match → act by mode.
  async function onEnter() {
    const code = search.trim();
    if (!code) return;
    const barcodeHit = products.find((p) => p.barcodes.some((b) => b.barcode === code));
    const hit = barcodeHit ?? products.find((p) => p.sku.toLowerCase() === code.toLowerCase()) ?? (filtered.length === 1 ? filtered[0] : undefined);
    if (!hit) { setMsg({ ok: false, text: `ไม่พบสินค้า ${code}` }); setSearch(""); return; }
    const packQty = hit.barcodes.find((b) => b.barcode === code)?.quantity ?? 1;
    setSearch("");
    setMsg(null);
    if (mode === "sell") addToCart(hit, packQty);
    else if (mode === "price") setFound(hit);
    else setFound(hit);
  }

  async function receiveStock(p: Product, qty: number) {
    const r = await fetch("/api/stock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: p.id, type: "PURCHASE", qty, note: "รับเข้าจากหน้าขาย (สแกน)" }) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) return setMsg({ ok: false, text: "รับสต็อกต้องเข้าสู่ระบบผู้ดูแลก่อน" });
    if (!r.ok) return setMsg({ ok: false, text: d.error ?? "รับสต็อกไม่สำเร็จ" });
    setMsg({ ok: true, text: `รับ ${p.name} +${qty} ${unitOf(p)} คงเหลือ ${d.balanceAfter}` });
    setFound(null);
    await load();
    focusSearch();
  }

  async function checkout() {
    if (!canPay) return;
    setSaving(true);
    try {
      const payments: { method: string; amount: number }[] = [];
      const applied = Math.min(received, total + change);
      if (applied > 0) payments.push({ method, amount: method === "CASH" ? applied : Math.min(received, total) });
      if (creditPart > 0) payments.push({ method: "CREDIT", amount: creditPart });
      const r = await fetch("/api/sales", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart.map((i) => ({ productId: i.id, qty: i.qty })), discount: disc, customerId: customer?.id ?? null, payments }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "บันทึกการขายไม่สำเร็จ");
      setMsg({ ok: true, text: `ขายสำเร็จ ${d.receiptNo}${change > 0 ? ` • ทอน ${baht(change)}` : ""}` });
      setLastSale({ id: d.saleId, no: d.receiptNo });
      setCart([]); setPaid(""); setDiscount(""); setCustomer(null); setCustQ("");
      await load();
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "บันทึกการขายไม่สำเร็จ" }); }
    finally { setSaving(false); focusSearch(); }
  }

  const printHere = useCallback((id: string) => setPrintJob((j) => ({ id, n: (j?.n ?? 0) + 1 })), []);

  // The shop PC is the browser opened as localhost (desktop icon): it has the printer
  const [isStation, setIsStation] = useState(true);
  useEffect(() => {
    const station = ["localhost", "127.0.0.1"].includes(location.hostname);
    setIsStation(station);
    if (!station) return;
    const t = setInterval(async () => {
      const d = await fetch("/api/print", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
      if (d?.saleId) printHere(d.saleId);
    }, 3000);
    return () => clearInterval(t);
  }, [printHere]);

  async function printReceipt(id: string) {
    if (isStation) return printHere(id);
    const r = await fetch("/api/print", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ saleId: id }) }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setMsg(r?.ok ? { ok: true, text: "ส่งไปพิมพ์ที่ PC ร้านแล้ว" } : { ok: false, text: d?.error ?? "ส่งพิมพ์ไม่สำเร็จ" });
  }

  async function addCustomer() {
    if (!nc.name.trim()) return;
    const code = `C${String(customers.length + 1).padStart(4, "0")}`;
    const r = await fetch("/api/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, name: nc.name, phone: nc.phone, creditLimit: Number(nc.creditLimit) || 0 }) });
    const d = await r.json();
    if (!r.ok) return setMsg({ ok: false, text: d.error ?? "เพิ่มลูกค้าไม่สำเร็จ" });
    setCustomers((c) => [...c, d]); setCustomer(d); setNewCust(false); setNc({ name: "", phone: "", creditLimit: "" });
  }

  const custMatches = custQ.trim() ? customers.filter((c) => `${c.name} ${c.code} ${c.phone ?? ""}`.toLowerCase().includes(custQ.toLowerCase())).slice(0, 6) : [];

  return (
    <main className="pos-shell">
      <header className="topbar">
        <div><div className="brand">🕯️ วรรณสังฆภัณฑ์</div><div className="muted" style={{ color: "#e9c98a" }}>ระบบขายหน้าร้าน</div></div>
        <div className="top-actions">
          {(["sell", "price", "stock"] as Mode[]).map((m) => (
            <button key={m} className={`chip ${mode === m ? "active" : ""}`} onClick={() => { setMode(m); setFound(null); setMsg(null); focusSearch(); }}>
              {m === "sell" ? "🛒 ขาย" : m === "price" ? "🏷️ เช็คราคา" : "📦 รับสต็อก"}
            </button>
          ))}
          <Link className="admin-link" href="/admin/login">🔐 ผู้ดูแล</Link>
        </div>
      </header>

      {msg && <div className="pos-notice" style={{ background: msg.ok ? undefined : "#fbe3df", color: msg.ok ? undefined : "var(--danger)" }}>
        {msg.text}{msg.ok && lastSale && mode === "sell" && <> • <a href={`/receipt/${lastSale.id}`} target="_blank" style={{ textDecoration: "underline" }}>ดู/พิมพ์ใบเสร็จ {lastSale.no}</a></>}
      </div>}

      <section className="pos-grid">
        <div className="products-panel">
          <div className="panel-head">
            <div><h2>{mode === "sell" ? "สินค้า" : mode === "price" ? "เช็คราคา / จำนวน" : "รับสินค้าเข้าสต็อก"}</h2><span className="muted">สแกนบาร์โค้ดหรือพิมพ์ชื่อ แล้วกด Enter</span></div>
            <input ref={searchRef} className="search" autoFocus placeholder="🔎 สแกน / ค้นหาชื่อ / SKU" value={search}
              onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onEnter()} />
          </div>

          {found && mode !== "sell" && (
            <div style={{ margin: 12, padding: 16, border: "2px solid var(--gold)", background: "var(--gold-soft)", borderRadius: 12 }}>
              <h2 style={{ margin: 0 }}>{found.name}</h2>
              <div className="muted">{found.sku}</div>
              <div style={{ fontSize: 30, fontWeight: 800, color: "var(--teal)" }}>฿{baht(found.sellingPrice)}</div>
              <div>คงเหลือ <b>{found.stockQty}</b> {unitOf(found)}{cartonNote(found.stockQty, found.cartonSize)}</div>
              {mode === "stock" && <StockIn product={found} onSave={receiveStock} onCancel={() => { setFound(null); focusSearch(); }} />}
            </div>
          )}

          {categories.length > 1 && (
            <div className="category-row" style={{ display: "flex", gap: 8, overflowX: "auto", whiteSpace: "nowrap" }}>
              <button className={`chip${cat === "" ? " active" : ""}`} onClick={() => setCat("")}>ทั้งหมด</button>
              {categories.map(([id, name]) => <button key={id} className={`chip${cat === id ? " active" : ""}`} onClick={() => setCat(id)}>{name}</button>)}
            </div>
          )}

          <div className="product-grid">
            {filtered.length === 0 ? <div className="empty">ไม่พบสินค้า</div> : groupProducts(filtered).map((g) => g.items.length > 1 ? (
              // one card for a product sold in several sizes/colours/styles: tap to choose
              <button className="product-card" key={"g:" + g.name} disabled={mode === "sell" && g.items.every((p) => p.stockQty <= 0)} onClick={() => setPicker({ name: g.name!, items: g.items })}>
                <Thumb src={groupImage(g.items)} className="product-img" />
                <div className="product-name">{g.name}</div>
                <div className="product-meta"><b>฿{baht(Math.min(...g.items.map((p) => p.sellingPrice)))}{Math.min(...g.items.map((p) => p.sellingPrice)) !== Math.max(...g.items.map((p) => p.sellingPrice)) ? `–${baht(Math.max(...g.items.map((p) => p.sellingPrice)))}` : ""}</b><span>{g.items.length} แบบ • เหลือรวม {g.items.reduce((n, p) => n + p.stockQty, 0)}</span></div>
                <small>กดเพื่อเลือกแบบ/ขนาด</small>
              </button>
            ) : g.items.map((p) => (
              <button className="product-card" key={p.id} disabled={mode === "sell" && p.stockQty <= 0}
                onClick={() => choose(p)}>
                <Thumb src={p.imageUrl} className="product-img" />
                <div className="product-name">{p.name}</div>
                <div className="product-meta"><b>฿{baht(p.sellingPrice)}</b><span>เหลือ {p.stockQty} {unitOf(p)}{cartonNote(p.stockQty, p.cartonSize)}</span></div>
                <small>{p.sku}</small>
              </button>
            )))}
          </div>
        </div>

        {picker && (
          <div className="modal-backdrop" onClick={() => setPicker(null)}>
            <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 12 }}>
                <Thumb src={groupImage(picker.items)} className="thumb big" />
                <div><h2 style={{ margin: 0 }}>{picker.name}</h2><span className="muted">เลือกแบบ/ขนาด</span></div>
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {[...picker.items].sort((a, b) => a.sellingPrice - b.sellingPrice).map((p) => (
                  <button key={p.id} className="chip" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "12px 16px", borderRadius: 14, textAlign: "left" }}
                    disabled={mode === "sell" && p.stockQty <= 0} onClick={() => { choose(p); setPicker(null); }}>
                    <span><b style={{ color: "var(--ink)" }}>{optionLabel(p)}</b><small style={{ display: "block" }}>เหลือ {p.stockQty} {unitOf(p)}{cartonNote(p.stockQty, p.cartonSize)}</small></span>
                    <b style={{ color: "var(--teal)", fontSize: "1.1rem" }}>฿{baht(p.sellingPrice)}</b>
                  </button>
                ))}
              </div>
              <div className="modal-actions"><button className="secondary-button" onClick={() => setPicker(null)}>ปิด</button></div>
            </div>
          </div>
        )}

        {mode === "sell" && (
          <aside className="cart-panel">
            <div className="cart-head">
              <div><h2>ตะกร้าสินค้า</h2><span className="muted">{cart.length} รายการ</span></div>
              <button className="clear" onClick={() => { setCart([]); setPaid(""); setDiscount(""); focusSearch(); }}>ล้าง</button>
            </div>

            <div style={{ padding: "8px 14px", borderBottom: "1px solid var(--line)" }}>
              {customer ? (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div><b>👤 {customer.name}</b><div className="muted">ลูกค้าประจำ {customer.code}{customer.balance > 0 && ` • ค้าง ${baht(customer.balance)}`}</div></div>
                  <button className="clear" onClick={() => setCustomer(null)}>เปลี่ยน</button>
                </div>
              ) : (
                <div>
                  <div className="muted" style={{ marginBottom: 4 }}>ลูกค้าทั่วไป — หรือเลือกลูกค้าประจำ</div>
                  <input className="search" style={{ width: "100%" }} placeholder="ค้นหาชื่อ / เบอร์ลูกค้าประจำ" value={custQ} onChange={(e) => setCustQ(e.target.value)} />
                  {custMatches.map((c) => <button key={c.id} className="chip" style={{ display: "block", width: "100%", textAlign: "left", marginTop: 4 }} onClick={() => { setCustomer(c); setCustQ(""); focusSearch(); }}>{c.name} {c.phone && `• ${c.phone}`}</button>)}
                  {!newCust ? <button className="clear" style={{ marginTop: 6 }} onClick={() => setNewCust(true)}>+ ลูกค้าประจำใหม่</button> : (
                    <div style={{ display: "grid", gap: 4, marginTop: 6 }}>
                      <input className="search" placeholder="ชื่อ" value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} />
                      <input className="search" placeholder="เบอร์โทร" value={nc.phone} onChange={(e) => setNc({ ...nc, phone: e.target.value })} />
                      <input className="search" type="number" placeholder="วงเงินเครดิต (0 = ไม่ให้เชื่อ)" value={nc.creditLimit} onChange={(e) => setNc({ ...nc, creditLimit: e.target.value })} />
                      <div><button className="pay-button" style={{ padding: 8 }} onClick={addCustomer}>บันทึกลูกค้า</button> <button className="clear" onClick={() => setNewCust(false)}>ยกเลิก</button></div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="cart-list">
              {cart.length === 0 ? <div className="empty"><div>🛒</div><b>ยังไม่มีสินค้า</b><span>สแกนบาร์โค้ดหรือเลือกสินค้า</span></div> : cart.map((i) => (
                <div className="cart-item" key={i.id}>
                  <Thumb src={i.imageUrl} className="item-img" />
                  <div className="item-main"><b>{i.name}</b><small>฿{baht(i.sellingPrice)} / {unitOf(i)}</small>
                    <div className="qty"><button onClick={() => setQty(i.id, i.qty - 1)}>-</button>
                      <input value={i.qty} onChange={(e) => setQty(i.id, Number(e.target.value) || 1)} /><button onClick={() => setQty(i.id, i.qty + 1)}>+</button></div></div>
                  <div className="item-total"><b>฿{baht(i.sellingPrice * i.qty)}</b><button onClick={() => setCart((c) => c.filter((x) => x.id !== i.id))}>×</button></div>
                </div>
              ))}
            </div>

            <div className="checkout">
              <div className="summary"><span>ยอดรวม</span><b>฿{baht(subtotal)}</b></div>
              <label className="summary"><span>ส่วนลด (บาท)</span><input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} style={{ width: 100, textAlign: "right" }} /></label>
              <div className="grand"><span>ยอดสุทธิ</span><strong>฿{baht(total)}</strong></div>
              <div style={{ display: "flex", gap: 6, margin: "6px 0" }}>
                {METHODS.map(([k, label]) => <button key={k} className={`chip ${method === k ? "active" : ""}`} onClick={() => { setMethod(k); if (k === "TRANSFER") setQr({ version: Date.now(), missing: false }); }}>{label}</button>)}
              </div>
              <label className="pay-label">{method === "CASH" ? "รับเงินสด" : "ยอดที่ชำระ"}
                <input type="number" min="0" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder={baht(total)} /></label>
              <div style={{ display: "flex", gap: 6 }}><button className="chip" onClick={() => setPaid(String(total))}>พอดี</button>
                {[100, 500, 1000].map((n) => <button key={n} className="chip" onClick={() => setPaid(String(n))}>{n}</button>)}</div>
              {change > 0 && <div className="summary change"><span>เงินทอน</span><b>฿{baht(change)}</b></div>}
              {creditPart > 0 && <div className="summary"><span>ค้างชำระ (เครดิต)</span><b>฿{baht(creditPart)}</b></div>}
              {shortfall > 0 && !customer && cart.length > 0 && <div className="muted" style={{ color: "var(--danger)" }}>รับเงินไม่ครบ — เลือกลูกค้าประจำเพื่อขายเชื่อ</div>}
              {shortfall > 0 && customer && customer.creditLimit <= 0 && <div className="muted" style={{ color: "var(--danger)" }}>ลูกค้ารายนี้ไม่มีวงเงินเครดิต</div>}
              <button className="pay-button" disabled={!canPay} onClick={checkout}>{saving ? "กำลังบันทึก..." : "💵 รับชำระเงิน"}</button>
              {lastSale && <button className="chip" style={{ width: "100%", marginTop: 8 }} onClick={() => { printReceipt(lastSale.id); focusSearch(); }}>🖨️ พิมพ์ใบเสร็จ {lastSale.no}{!isStation && " (ที่ PC ร้าน)"}</button>}
            </div>
          </aside>
        )}
      </section>

      {qr && (
        <div className="modal-backdrop" onClick={() => { setQr(null); focusSearch(); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="QR รับเงินโอน" style={{ maxWidth: 420, textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>สแกนเพื่อโอนเงิน</h2>
            {total > 0 && <div style={{ fontSize: 32, fontWeight: 800, color: "var(--teal)" }}>฿{baht(total)}</div>}
            {qr.missing ? <p>ยังไม่มีรูป QR ของร้าน<br />เพิ่มได้ที่ ผู้ดูแล &gt; ตั้งค่าร้าน</p> : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrUrl(qr.version)} alt="QR รับเงินของร้าน" style={{ width: "100%", maxHeight: "60vh", objectFit: "contain" }} onError={() => setQr({ ...qr, missing: true })} />
            )}
            <button className="pay-button" autoFocus onClick={() => { setQr(null); focusSearch(); }}>ปิด</button>
          </div>
        </div>
      )}

      {printJob && <iframe key={printJob.n} src={`/receipt/${printJob.id}?print=1`} title="print" style={{ position: "fixed", width: 0, height: 0, border: 0, right: 0, bottom: 0 }} />}
    </main>
  );
}

function StockIn({ product, onSave, onCancel }: { product: Product; onSave: (p: Product, q: number) => void; onCancel: () => void }) {
  const [q, setQ] = useState("1");
  return (
    <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center" }}>
      <input className="search" type="number" min="0" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && Number(q) > 0 && onSave(product, Number(q))} style={{ width: 120 }} />
      <span>{unitOf(product)}</span>
      <button className="pay-button" style={{ width: "auto", padding: "10px 18px" }} onClick={() => Number(q) > 0 && onSave(product, Number(q))}>+ รับเข้า</button>
      <button className="clear" onClick={onCancel}>ยกเลิก</button>
    </div>
  );
}

function Thumb({ src, className }: { src: string | null; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <ZoomImg src={src} className={className} /> : <div className={`${className} ph`}>🕯️</div>;
}
