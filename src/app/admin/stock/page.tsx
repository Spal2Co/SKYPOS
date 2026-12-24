'use client';

import { Fragment, useEffect, useState } from 'react';
import { groupProducts } from '@/lib/variant';
import { cartonNote } from '@/lib/carton';

type Product = {
  id: string;
  sku: string;
  name: string;
  groupName: string | null;
  stockQty: number;
  cartonSize: number | null;
  minStock: number;
  reorderPoint: number;
  unit: { symbol: string };
  category: { name: string };
};

type Movement = {
  id: string;
  type: string;
  qty: number;
  balanceBefore: number;
  balanceAfter: number;
  note: string | null;
  createdAt: string;
};

const movementLabels: Record<string, string> = {
  OPENING: 'ยอดตั้งต้น',
  PURCHASE: 'รับเข้า',
  SALE: 'ขายออก',
  SALE_RETURN: 'รับคืนจากลูกค้า',
  PURCHASE_RETURN: 'คืนซัพพลายเออร์',
  ADJUSTMENT: 'ปรับยอด',
  DAMAGE: 'สินค้าเสียหาย',
  TRANSFER_OUT: 'เบิกออก',
  TRANSFER_CANCEL: 'ยกเลิกใบเบิก',
};

export default function StockPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [type, setType] = useState('OPENING');
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load(productId = selectedId) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (productId) params.set('productId', productId);
      const res = await fetch(`/api/stock?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'โหลดสต็อกไม่สำเร็จ');
      setProducts(data.products);
      setMovements(data.movements || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'โหลดสต็อกไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(''); }, []);

  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const toggleGroup = (name: string) => setOpenGroups((s) => { const n = new Set(s); if (!n.delete(name)) n.add(name); return n; });
  const isLow = (p: Product) => p.stockQty <= p.reorderPoint;
  const lowStock = products.filter((p) => p.stockQty <= p.reorderPoint).length;
  const selected = products.find((p) => p.id === selectedId);

  async function selectProduct(id: string) {
    setSelectedId(id);
    setError('');
    await load(id);
  }

  async function saveMovement(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');
    setError('');
    if (!selectedId) return setError('กรุณาเลือกสินค้าก่อน');
    setSaving(true);
    try {
      const res = await fetch('/api/stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: selectedId, type, qty: Number(qty), note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
      setMessage(`บันทึกสำเร็จ • คงเหลือ ${data.balanceAfter}`);
      setQty('');
      await load(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="admin-shell"><header className="admin-topbar"><div><a href="/admin" className="back-link">← ศูนย์จัดการระบบ</a><h1>จัดการสต็อก</h1></div><a href="/" className="dark-button">หน้าขาย POS</a></header><section className="admin-content">

      <section className="stat-grid">
        <div className="stat-card"><span>สินค้าทั้งหมด</span><strong>{products.length}</strong></div>
        <div className="stat-card"><span>ใกล้หมด</span><strong>{lowStock}</strong></div>
        <div className="stat-card"><span>สินค้าที่เลือก</span><strong>{selected ? selected.stockQty + cartonNote(selected.stockQty, selected.cartonSize) : '-'}</strong></div>
      </section>

      <div className="admin-grid">
        <section className="panel">
          <div className="panel-header"><div><h2>ยอดคงเหลือ</h2><p>ค้นหาด้วยชื่อสินค้า, SKU หรือบาร์โค้ด</p></div><button className="button secondary" onClick={() => load('')}>รีเฟรช</button></div>
          <input className="search-input" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load('')} placeholder="ค้นหาสินค้า..." />
          <div className="table-wrap"><table><thead><tr><th>SKU</th><th>สินค้า</th><th>หมวด</th><th>คงเหลือ</th><th>จุดสั่งซื้อ</th></tr></thead><tbody>
            {groupProducts(products).map((g) => {
              const rows = g.items.map((p) => <tr key={p.id} className={p.id === selectedId ? 'selected-row' : ''} onClick={() => selectProduct(p.id)}><td>{p.sku}</td><td>{g.name ? '↳ ' : ''}<strong>{p.name}</strong> <small>{p.unit.symbol}</small></td><td>{p.category.name}</td><td><strong className={isLow(p) ? 'stock-low' : ''}>{p.stockQty}</strong><small>{cartonNote(p.stockQty, p.cartonSize)}</small></td><td>{p.reorderPoint}</td></tr>);
              if (!g.name) return rows;
              const open = openGroups.has(g.name);
              const low = g.items.filter(isLow).length;
              return <Fragment key={g.name}>
                <tr onClick={() => toggleGroup(g.name!)} style={{ cursor: 'pointer', background: 'var(--gold-soft)' }}><td><button type="button" aria-expanded={open} style={{ border: 0, background: 'none' }}>{open ? '▼' : '▶'}</button></td><td><strong>{g.name}</strong> <small>{g.items.length} แบบ{low > 0 && ` • ใกล้หมด ${low}`}</small></td><td>{g.items[0].category.name}</td><td><strong>{g.items.reduce((s, p) => s + p.stockQty, 0)}</strong></td><td></td></tr>
                {open && rows}
              </Fragment>;
            })}
            {!loading && !products.length && <tr><td colSpan={5}>ไม่พบสินค้า</td></tr>}
          </tbody></table></div>
        </section>

        <aside className="panel">
          <div className="panel-header"><div><h2>บันทึกการเคลื่อนไหว</h2><p>{selected ? selected.name : 'เลือกสินค้าจากตาราง'}</p></div></div>
          <form className="form-grid" onSubmit={saveMovement}>
            <label>ประเภท<select value={type} onChange={(e) => setType(e.target.value)}><option value="OPENING">ยอดตั้งต้น</option><option value="PURCHASE">รับเข้า</option><option value="SALE_RETURN">รับคืนจากลูกค้า</option><option value="ADJUSTMENT">ปรับเพิ่ม</option><option value="DAMAGE">ตัดเสียหาย</option><option value="PURCHASE_RETURN">คืนซัพพลายเออร์</option></select></label>
            <label>จำนวน<input type="number" min="0.001" step="0.001" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" /></label>
            <label>หมายเหตุ<textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น นับสต็อกประจำเดือน" /></label>
            <button className="button primary" disabled={saving || !selectedId}>{saving ? 'กำลังบันทึก...' : 'บันทึกสต็อก'}</button>
          </form>
          {message && <div className="alert success">{message}</div>}
          {error && <div className="alert error">{error}</div>}
          <div className="movement-list"><h3>ประวัติล่าสุด</h3>{movements.map((m) => <div className="movement-item" key={m.id}><div><strong>{movementLabels[m.type] || m.type}</strong><small>{new Date(m.createdAt).toLocaleString('th-TH')}{m.note ? ` • ${m.note}` : ''}</small></div><span>{m.type === 'SALE' || m.type === 'TRANSFER_OUT' || m.type === 'DAMAGE' || m.type === 'PURCHASE_RETURN' ? '-' : '+'}{m.qty}<small>คงเหลือ {m.balanceAfter}</small></span></div>)}{selectedId && !movements.length && <p className="muted">ยังไม่มีประวัติ</p>}</div>
        </aside>
      </div>
    </section></main>
  );
}
