'use client';

import { useEffect, useMemo, useState } from 'react';

type Supplier = { id: string; code: string; name: string };
type Product = { id: string; sku: string; name: string; costPrice: number; stockQty: number; unit: { symbol: string } };
type Line = { productId: string; qty: number; unitCost: number };

export default function PurchasesPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('1');
  const [unitCost, setUnitCost] = useState('');
  const [cartons, setCartons] = useState('');
  const [perCarton, setPerCarton] = useState('');
  const [cartonCost, setCartonCost] = useState('');
  const [discount, setDiscount] = useState('0');
  const [items, setItems] = useState<Line[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [supplierForm, setSupplierForm] = useState({ code: '', name: '', phone: '' });
  const [showSupplier, setShowSupplier] = useState(false);
  const [saving, setSaving] = useState(false);

  async function load() {
    const [s, p] = await Promise.all([fetch('/api/suppliers'), fetch('/api/products?active=true')]);
    setSuppliers(await s.json()); setProducts((await p.json()).products ?? []);
  }
  useEffect(() => { load(); }, []);
  const selected = products.find((p) => p.id === productId);
  const subtotal = useMemo(() => items.reduce((sum, i) => sum + i.qty * i.unitCost, 0), [items]);
  const total = Math.max(0, subtotal - (Number(discount) || 0));

  // Same product added again (e.g. cartons holding different counts) merges into one line with the average cost per piece
  function addLine(q: number, cost: number) {
    if (!selected) return setError('กรุณาเลือกสินค้า');
    if (!Number.isFinite(q) || q <= 0 || !Number.isFinite(cost) || cost < 0) return setError('จำนวนหรือราคาทุนไม่ถูกต้อง');
    setItems((current) => { const existing = current.find((i) => i.productId === selected.id); return existing ? current.map((i) => i.productId === selected.id ? { ...i, qty: i.qty + q, unitCost: (i.qty * i.unitCost + q * cost) / (i.qty + q) } : i) : [...current, { productId: selected.id, qty: q, unitCost: cost }]; });
    setProductId(''); setQty('1'); setUnitCost(''); setCartons(''); setPerCarton(''); setCartonCost('');
  }
  function addItem() { setError(''); addLine(Number(qty), Number(unitCost || selected?.costPrice)); }
  function addCartons() {
    setError('');
    const n = Number(cartons), per = Number(perCarton);
    if (!(n > 0) || !(per > 0)) return setError('กรอกจำนวนลังและจำนวนชิ้นต่อลัง');
    addLine(n * per, cartonCost === '' ? Number(unitCost || selected?.costPrice) : Number(cartonCost) / per);
  }

  async function saveSupplier(e: React.FormEvent) {
    e.preventDefault(); setError('');
    const res = await fetch('/api/suppliers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(supplierForm) });
    const data = await res.json(); if (!res.ok) return setError(data.error || 'เพิ่มซัพพลายเออร์ไม่สำเร็จ');
    setShowSupplier(false); setSupplierForm({ code: '', name: '', phone: '' }); await load(); setSupplierId(data.id);
  }

  async function savePurchase(e: React.FormEvent) {
    e.preventDefault(); setError(''); setMessage('');
    if (!supplierId || !items.length) return setError('กรุณาเลือกซัพพลายเออร์และเพิ่มสินค้า');
    setSaving(true);
    try {
      const res = await fetch('/api/purchases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ supplierId, items, discount: Number(discount) || 0 }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
      setMessage(`บันทึกใบรับสินค้า ${data.purchaseNo} สำเร็จ`); setItems([]); setDiscount('0'); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ'); } finally { setSaving(false); }
  }

  return <main className="admin-shell"><header className="admin-topbar"><div><a href="/admin" className="back-link">← ศูนย์จัดการระบบ</a><h1>จัดซื้อ / รับสินค้า</h1></div><a href="/" className="dark-button">หน้าขาย POS</a></header><section className="admin-content">
    <section className="panel"><div className="panel-header"><div><h2>ใบรับสินค้าใหม่</h2><p>การบันทึกจะเพิ่มสต็อกทันที</p></div><button className="button secondary" onClick={() => setShowSupplier(true)}>+ เพิ่มซัพพลายเออร์</button></div>
      <form onSubmit={savePurchase}><div className="form-grid two"><label>ซัพพลายเออร์<select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">เลือกซัพพลายเออร์</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}</select></label><label>ส่วนลด<input type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} /></label></div>
        <div className="purchase-add-row"><select value={productId} onChange={(e) => { setProductId(e.target.value); const p = products.find((x) => x.id === e.target.value); if (p) setUnitCost(String(p.costPrice)); }}><option value="">เลือกสินค้า</option>{products.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}</select><input type="number" min="0.001" step="0.001" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="จำนวน" /><input type="number" min="0" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="ราคาทุน/หน่วย" /><button type="button" className="button primary" onClick={addItem}>เพิ่มรายการ</button></div>
        <div className="purchase-add-row" aria-label="รับเป็นลัง"><span className="muted" style={{ alignSelf: 'center' }}>หรือรับเป็นลัง (เลือกสินค้าด้านบนก่อน):</span><input type="number" min="1" step="1" value={cartons} onChange={(e) => setCartons(e.target.value)} placeholder="จำนวนลัง" /><input type="number" min="1" step="1" value={perCarton} onChange={(e) => setPerCarton(e.target.value)} placeholder="ชิ้น/ลัง" /><input type="number" min="0" step="0.01" value={cartonCost} onChange={(e) => setCartonCost(e.target.value)} placeholder="ราคาทุน/ลัง" /><button type="button" className="button primary" onClick={addCartons}>เพิ่มเป็นลัง{Number(cartons) > 0 && Number(perCarton) > 0 ? ` = ${Number(cartons) * Number(perCarton)} ชิ้น` : ''}</button></div>
        <p className="muted" style={{ margin: 0 }}>ลังที่จำนวนชิ้นไม่เท่ากัน: เพิ่มทีละกลุ่ม เช่น 2 ลัง × 48 แล้วเพิ่ม 1 ลัง × 40 ระบบรวมเป็นสินค้าเดียวและเฉลี่ยทุนต่อชิ้นให้</p>
        <div className="table-wrap"><table><thead><tr><th>สินค้า</th><th>จำนวน</th><th>ราคาทุน</th><th>รวม</th><th></th></tr></thead><tbody>{items.map((i) => { const p = products.find((x) => x.id === i.productId); return <tr key={i.productId}><td>{p?.name || i.productId}</td><td>{i.qty}</td><td>{i.unitCost.toFixed(2)}</td><td>{(i.qty * i.unitCost).toFixed(2)}</td><td><button type="button" className="icon-button" onClick={() => setItems(items.filter((x) => x.productId !== i.productId))}>×</button></td></tr>; })}{!items.length && <tr><td colSpan={5}>ยังไม่มีรายการ</td></tr>}</tbody></table></div>
        <div className="checkout-summary"><span>รวมก่อนส่วนลด <strong>{subtotal.toFixed(2)}</strong></span><span>ยอดสุทธิ <strong>{total.toFixed(2)} บาท</strong></span><button className="button primary" disabled={saving}>{saving ? 'กำลังบันทึก...' : 'ยืนยันรับสินค้า'}</button></div>
      </form>{message && <div className="alert success">{message}</div>}{error && <div className="alert error">{error}</div>}</section>
      {showSupplier && <div className="modal-backdrop"><form className="modal" onSubmit={saveSupplier}><h2>เพิ่มซัพพลายเออร์</h2><label>รหัส<input required value={supplierForm.code} onChange={(e) => setSupplierForm({ ...supplierForm, code: e.target.value })} /></label><label>ชื่อ<input required value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} /></label><label>โทรศัพท์<input value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} /></label><div className="modal-actions"><button type="button" className="button secondary" onClick={() => setShowSupplier(false)}>ยกเลิก</button><button className="button primary">บันทึก</button></div></form></div>}
  </section></main>;
}
