'use client';

import { useEffect, useMemo, useState } from 'react';

type SaleItem = { id: string; productId: string; qty: number; unitPrice: number; total: number; product: { name: string; sku: string; unit: { symbol: string } } };
type Sale = { id: string; receiptNo: string; createdAt: string; total: number; paid: number; change: number; status: string; user: { name: string; username: string }; items: SaleItem[] };

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([]); const [q, setQ] = useState(''); const [selected, setSelected] = useState<Sale | null>(null);
  const [returnQty, setReturnQty] = useState<Record<string, string>>({}); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  async function load() { const res = await fetch(`/api/sales${q ? `?q=${encodeURIComponent(q)}` : ''}`, { cache: 'no-store' }); if (res.ok) setSales(await res.json()); }
  useEffect(() => { load(); }, []);
  const todaySales = useMemo(() => sales.filter((s) => new Date(s.createdAt).toDateString() === new Date().toDateString()), [sales]);
  const todayTotal = todaySales.reduce((n, s) => n + s.total, 0);

  async function doReturn() {
    if (!selected) return; setSaving(true); setError(''); setMessage('');
    const items = selected.items.map((i) => ({ saleItemId: i.id, qty: Number(returnQty[i.id] || 0) })).filter((i) => i.qty > 0);
    if (!items.length) { setSaving(false); return setError('กรุณาระบุจำนวนสินค้าที่ต้องการคืน'); }
    try { const res = await fetch('/api/sales/return', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ saleId: selected.id, items }) }); const data = await res.json(); if (!res.ok) throw new Error(data.error || 'คืนสินค้าไม่สำเร็จ'); setMessage(`คืนสินค้าเรียบร้อย • คืนเงิน ${data.refund.toFixed(2)} บาท`); setSelected(null); setReturnQty({}); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'คืนสินค้าไม่สำเร็จ'); } finally { setSaving(false); }
  }

  return <main className="admin-shell"><header className="admin-topbar"><div><a href="/admin" className="back-link">← ศูนย์จัดการระบบ</a><h1>ประวัติการขาย</h1></div><a href="/" className="dark-button">หน้าขาย POS</a></header><section className="admin-content">
    <section className="stat-grid"><div className="stat-card"><span>ยอดขายวันนี้</span><strong>{todayTotal.toFixed(2)} ฿</strong></div><div className="stat-card"><span>จำนวนบิล</span><strong>{todaySales.length}</strong></div><div className="stat-card"><span>บิลทั้งหมด</span><strong>{sales.length}</strong></div></section>
    <section className="panel"><div className="toolbar"><input className="search-input" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="เลขที่ใบเสร็จ / ผู้ขาย"/><button className="button secondary" onClick={load}>ค้นหา</button></div><div className="table-wrap"><table><thead><tr><th>เลขที่ใบเสร็จ</th><th>วันเวลา</th><th>ผู้ขาย</th><th>ยอดสุทธิ</th><th>ชำระ</th><th></th></tr></thead><tbody>{sales.map((s) => <tr key={s.id} onClick={() => { setSelected(s); setError(''); setMessage(''); }}><td><strong>{s.receiptNo}</strong></td><td>{new Date(s.createdAt).toLocaleString('th-TH')}</td><td>{s.user.name}</td><td>{s.total.toFixed(2)} ฿</td><td>{s.paid.toFixed(2)} ฿</td><td><button className="button secondary" onClick={(e) => { e.stopPropagation(); setSelected(s); }}>ดู / คืนสินค้า</button></td></tr>)}{!sales.length && <tr><td colSpan={6}>ยังไม่มีรายการขาย</td></tr>}</tbody></table></div></section>
    {message && <div className="alert success">{message}</div>}{error && !selected && <div className="alert error">{error}</div>}
    {selected && <div className="modal-backdrop"><section className="modal wide"><div className="panel-header"><div><h2>{selected.receiptNo}</h2><p>{new Date(selected.createdAt).toLocaleString('th-TH')}</p></div><button className="icon-button" onClick={() => setSelected(null)}>×</button></div><div className="table-wrap"><table><thead><tr><th>สินค้า</th><th>ขาย</th><th>ราคา</th><th>คืน</th></tr></thead><tbody>{selected.items.map((i) => <tr key={i.id}><td>{i.product.name}<small>{i.product.sku}</small></td><td>{i.qty} {i.product.unit.symbol}</td><td>{i.unitPrice.toFixed(2)}</td><td><input className="small-input" type="number" min="0" max={i.qty} step="0.001" value={returnQty[i.id] || ''} onChange={(e) => setReturnQty({ ...returnQty, [i.id]: e.target.value })} /></td></tr>)}</tbody></table></div>{error && <div className="alert error">{error}</div>}<div className="modal-actions"><button className="button secondary" onClick={() => setSelected(null)}>ปิด</button><button className="button primary" disabled={saving} onClick={doReturn}>{saving ? 'กำลังบันทึก...' : 'ยืนยันคืนสินค้า'}</button></div></section></div>}
  </section></main>;
}
