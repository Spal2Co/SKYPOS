"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Category = { id: string; name: string; code: string | null; _count: { products: number } };
type Unit = { id: string; name: string };

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [unit, setUnit] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [c, u] = await Promise.all([fetch("/api/categories").then(r => r.json()), fetch("/api/units").then(r => r.json())]);
    setCategories(c.categories || []); setUnits(u.units || []);
  }
  useEffect(() => { load().catch(() => setError("โหลดข้อมูลไม่สำเร็จ")); }, []);

  async function send(url: string, method: string, body?: object) {
    setError("");
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    if (!res.ok) { setError((await res.json().catch(() => ({}))).message || "ทำรายการไม่สำเร็จ"); return false; }
    await load(); return true;
  }

  return <main className="admin-shell"><header className="admin-topbar"><div><Link href="/admin" className="back-link">← ศูนย์จัดการระบบ</Link><h1>หมวดหมู่และหน่วยนับ</h1></div><Link href="/admin/products" className="dark-button">จัดการสินค้า</Link></header><section className="admin-content">
    {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
    <h2>หมวดหมู่</h2>
    <form className="toolbar" onSubmit={async e => { e.preventDefault(); if (await send("/api/categories", "POST", { name, code })) { setName(""); setCode(""); } }}>
      <input className="admin-input" required aria-label="ชื่อหมวดหมู่" placeholder="ชื่อหมวดหมู่" value={name} onChange={e => setName(e.target.value)} />
      <input className="admin-input" aria-label="รหัสหมวด" placeholder="รหัสหมวด (เว้นว่าง = อัตโนมัติ)" maxLength={6} value={code} onChange={e => setCode(e.target.value)} />
      <button className="primary-button">+ เพิ่มหมวดหมู่</button>
    </form>
    <div className="table-card"><table><thead><tr><th>รหัส</th><th>หมวดหมู่</th><th>จำนวนสินค้า</th><th></th></tr></thead><tbody>{categories.map(c => <tr key={c.id}><td>{c.code || "—"}</td><td>{c.name}</td><td>{c._count.products}</td><td><button className="secondary-button" onClick={() => confirm(`ลบหมวดหมู่ "${c.name}"?`) && send(`/api/categories/${c.id}`, "DELETE")}>ลบ</button></td></tr>)}</tbody></table>{!categories.length && <div className="empty">ยังไม่มีหมวดหมู่</div>}</div>
    <h2>หน่วยนับ</h2>
    <form className="toolbar" onSubmit={async e => { e.preventDefault(); if (await send("/api/units", "POST", { name: unit })) setUnit(""); }}>
      <input className="admin-input" required aria-label="ชื่อหน่วยนับ" placeholder="ชื่อหน่วยนับ เช่น ชิ้น กล่อง แพ็ค" value={unit} onChange={e => setUnit(e.target.value)} />
      <button className="primary-button">+ เพิ่มหน่วย</button>
    </form>
    <div className="table-card"><table><thead><tr><th>หน่วย</th><th></th></tr></thead><tbody>{units.map(u => <tr key={u.id}><td>{u.name}</td><td><button className="secondary-button" onClick={() => confirm(`ลบหน่วย "${u.name}"?`) && send(`/api/units/${u.id}`, "DELETE")}>ลบ</button></td></tr>)}</tbody></table>{!units.length && <div className="empty">ยังไม่มีหน่วยนับ</div>}</div>
  </section></main>;
}
