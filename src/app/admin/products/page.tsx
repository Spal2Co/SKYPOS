"use client";

import Link from "next/link";
import { cartonNote } from "@/lib/carton";
import ZoomImg from "@/components/ZoomImg";
import { useEffect, useRef, useState } from "react";
import { resizeToJpeg } from "@/lib/resize-image";
import { groupImage, splitOptions, variantName } from "@/lib/variant";

type Product = { id: string; sku: string; name: string; groupName: string | null; color: string | null; size: string | null; style: string | null; imageUrl: string | null; costPrice: number; minPrice: number | null; minStock: number; cartonSize: number | null; reorderPoint: number; sellingPrice: number; stockQty: number; active: boolean; category: { id: string; name: string }; unit: { id: string; name: string; symbol: string | null }; barcodes: { id: string; barcode: string; quantity: number }[] };
type Option = { id: string; name: string; symbol?: string | null };

const emptyBulk = { groupName: "", categoryId: "", unitId: "", colors: "", sizes: "", styles: "", costPrice: "0", sellingPrice: "0", reorderPoint: "0" };
const OPTIONS = [["สี", "colors"], ["ขนาด", "sizes"], ["แบบ", "styles"]] as const;
// grey example text inside the empty fields
const OPTION_HINT: Record<string, string> = { colors: "เช่น แดง, เหลือง, ชมพู", sizes: "เช่น เล็ก=70, กลาง=190, ใหญ่=290  (ใส่ =ราคา ต่อท้ายได้)", styles: "เช่น ปางสมาธิ, ปางไสยาสน์" };
const FIELD_HINT: Record<string, string> = { groupName: "เช่น พระพุทธรูป (เว้นว่างถ้าเป็นสินค้าชิ้นเดียว)", color: "เช่น แดง", size: "เช่น 5 นิ้ว (ราคาเดียว)", style: "เช่น ปางสมาธิ", name: "เช่น ธูปหอม", costPrice: "0", sellingPrice: "0", minPrice: "ไม่ตั้งก็ได้", minStock: "0", reorderPoint: "0", cartonSize: "เช่น 48", sku: "", barcode: "" };

const emptyForm = { groupName: "", color: "", size: "", style: "", sku: "", name: "", categoryId: "", unitId: "", costPrice: "0", sellingPrice: "0", minPrice: "", minStock: "0", cartonSize: "", reorderPoint: "0", barcode: "" };

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [units, setUnits] = useState<Option[]>([]);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [bulk, setBulk] = useState<typeof emptyBulk | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState<{ preview: string | null; dataUrl: string | null; remove: boolean }>({ preview: null, dataUrl: null, remove: false });

  async function load() {
    const [p, c, u] = await Promise.all([
      fetch("/api/products").then(r => r.json()),
      fetch("/api/categories").then(r => r.json()),
      fetch("/api/units").then(r => r.json()),
    ]);
    setProducts(p.products || []); setCategories(c.categories || []); setUnits(u.units || []);
  }
  useEffect(() => { load().catch(() => setError("โหลดข้อมูลไม่สำเร็จ")); }, []);

  // The next new product starts from the last one added (same category, colour, size, prices...): only code, name and barcode are per item
  const [lastAdd, setLastAdd] = useState<typeof emptyForm | null>(null);
  const addAgain = useRef(false);
  const carryOver = (f: typeof emptyForm) => ({ ...f, sku: "", name: "", barcode: "" });
  // switching category starts a fresh form; the item being typed (code, name, barcode) is kept
  function changeCategory(categoryId: string) {
    if (editing) return setForm({ ...form, categoryId });
    setForm({ ...emptyForm, categoryId, unitId: units[0]?.id || "", sku: form.sku, name: form.name, barcode: form.barcode });
  }
  function startAdd() { setEditing(null); setForm(lastAdd && categories.some((c) => c.id === lastAdd.categoryId) ? lastAdd : { ...emptyForm, categoryId: categories[0]?.id || "", unitId: units[0]?.id || "" }); setImage({ preview: null, dataUrl: null, remove: false }); setError(""); setOpen(true); }
  function startEdit(p: Product) { setEditing(p.id); setForm({ groupName:p.groupName ?? "",color:p.color ?? "",size:p.size ?? "",style:p.style ?? "",sku:p.sku,name:p.name,categoryId:p.category.id,unitId:p.unit.id,costPrice:String(p.costPrice),sellingPrice:String(p.sellingPrice),minPrice:p.minPrice===null?"":String(p.minPrice),minStock:String(p.minStock),cartonSize:p.cartonSize?String(p.cartonSize):"",reorderPoint:String(p.reorderPoint),barcode:p.barcodes[0]?.barcode || "" }); setImage({ preview: p.imageUrl, dataUrl: null, remove: false }); setError(""); setOpen(true); }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (/[=,]/.test(form.size) || /[=,]/.test(form.color) || /[=,]/.test(form.style)) return setError("ช่องนี้ใส่ได้ค่าเดียว ถ้ามีหลายขนาด/หลายราคา ให้ปิดหน้าต่างนี้แล้วกด + หลายสี/ขนาด/แบบ");
    setLoading(true);
    try {
      const response = await fetch(editing ? `/api/products/${editing}` : "/api/products", { method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "บันทึกไม่สำเร็จ");
      if (image.dataUrl || image.remove) {
        const up = await fetch(`/api/products/${data.id}/image`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(image.dataUrl ? { dataUrl: image.dataUrl } : { remove: true }) });
        if (!up.ok) throw new Error((await up.json().catch(() => ({}))).error || "บันทึกรูปไม่สำเร็จ");
      }
      if (!editing) {
        setLastAdd(carryOver(form));
        if (addAgain.current) { setForm(carryOver(form)); setImage({ preview: null, dataUrl: null, remove: false }); setNotice(`บันทึก ${data.name} แล้ว กรอกชิ้นถัดไปได้เลย`); await load(); return; }
      }
      setOpen(false); setNotice(""); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ"); } finally { addAgain.current = false; setLoading(false); }
  }

  async function pickImage(file: File | undefined) {
    if (!file) return;
    try {
      const dataUrl = await resizeToJpeg(file, 640, 0.82);
      setImage({ preview: dataUrl, dataUrl, remove: false });
    } catch (e) { setError(e instanceof Error ? e.message : "เปิดไฟล์รูปไม่ได้"); }
  }

  function startBulk() { setImage({ preview: null, dataUrl: null, remove: false }); setBulk({ ...emptyBulk, categoryId: categories[0]?.id || "", unitId: units[0]?.id || "" }); setError(""); setNotice(""); }

  async function saveBulk(e: React.FormEvent) {
    e.preventDefault(); if (!bulk) return; setLoading(true); setError("");
    try {
      const response = await fetch("/api/products/variants", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...bulk, colors: splitOptions(bulk.colors), sizes: splitOptions(bulk.sizes), styles: splitOptions(bulk.styles) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "บันทึกไม่สำเร็จ");
      // one photo for the whole group: kept on the first new variant, the others show it too
      if (image.dataUrl && data.ids?.[0]) await fetch(`/api/products/${data.ids[0]}/image`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataUrl: image.dataUrl }) });
      setBulk(null); setNotice(`สร้าง ${data.created} รายการ${data.skipped ? ` (ข้าม ${data.skipped} ที่มีอยู่แล้ว)` : ""}`); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ"); } finally { setLoading(false); }
  }

  async function toggle(p: Product) {
    const response = await fetch(`/api/products/${p.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !p.active }) });
    if (response.ok) await load();
  }

  async function remove(p: Product) {
    if (!confirm(`ลบสินค้า "${p.name}" ถาวร?`)) return;
    const response = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return setNotice(data.message || "ลบไม่สำเร็จ");
    setNotice(`ลบ ${p.name} แล้ว`); await load();
  }

  const groupNames = [...new Set(products.map(p => p.groupName).filter(Boolean))] as string[];
  const bulkCount = bulk ? OPTIONS.reduce((n, [, k]) => n * (splitOptions(bulk[k]).length || 1), 1) : 0;
  // a variant without its own photo shows the group's
  const shownImage = (p: Product) => p.imageUrl || (p.groupName ? groupImage(products.filter((x) => x.groupName === p.groupName)) : null);
  const rows = products.filter(p => `${p.sku} ${p.name} ${p.category.name}`.toLowerCase().includes(q.toLowerCase()));
  const input = { width:"100%", padding:10, border:"1px solid var(--line)", borderRadius:8 } as React.CSSProperties;

  return <main className="admin-shell"><header className="admin-topbar"><div><Link href="/admin" className="back-link">← ศูนย์จัดการระบบ</Link><h1>จัดการสินค้า</h1></div><Link href="/" className="dark-button">หน้าขาย POS</Link></header><section className="admin-content">
    <div className="toolbar"><input className="admin-input" value={q} onChange={e=>setQ(e.target.value)} placeholder="🔎 ค้นหาสินค้า / SKU / หมวดหมู่"/><Link href="/admin/categories" className="secondary-button">หมวดหมู่ / หน่วย</Link><button className="secondary-button" onClick={startBulk}>+ หลายสี/ขนาด/แบบ</button><button className="primary-button" onClick={startAdd}>+ เพิ่มสินค้า</button></div>{notice&&<p className="muted">{notice}</p>}<datalist id="group-names">{groupNames.map(n=><option key={n} value={n}/>)}</datalist>
    <div className="table-card"><table><thead><tr><th></th><th className="hide-sm">SKU</th><th>สินค้า</th><th className="hide-sm">หมวดหมู่</th><th className="hide-sm">หน่วย</th><th>ราคาขาย</th><th>คงเหลือ</th><th className="hide-sm">สถานะ</th><th></th></tr></thead><tbody>{rows.map(p=><tr key={p.id}><td>{shownImage(p)?<ZoomImg className="thumb" src={shownImage(p)!}/>:<div className="thumb ph">🕯️</div>}</td><td className="hide-sm">{p.sku}</td><td><b>{p.name}</b><div style={{fontSize:12,color:"var(--muted)"}}>{p.barcodes.map(b=>b.barcode).join(", ")}</div></td><td className="hide-sm">{p.category.name}</td><td className="hide-sm">{p.unit.name}</td><td>฿{p.sellingPrice.toLocaleString()}</td><td>{p.stockQty.toLocaleString()}{cartonNote(p.stockQty,p.cartonSize)}</td><td className="hide-sm"><span className={p.active?"badge success":"badge warning"}>{p.active?"ใช้งาน":"ปิดใช้งาน"}</span></td><td><button className="secondary-button" onClick={()=>startEdit(p)}>แก้ไข</button> <Link href={`/admin/labels?id=${p.id}`} className="secondary-button">ป้าย</Link> <button className="secondary-button" onClick={()=>toggle(p)}>{p.active?"ปิด":"เปิด"}</button> <button className="secondary-button" style={{color:"var(--danger)"}} onClick={()=>remove(p)}>ลบ</button></td></tr>)}</tbody></table>{!rows.length&&<div className="empty">ไม่พบสินค้า</div>}</div>
  </section>
  {open && <div className="modal-backdrop"><form onSubmit={save} className="modal"><h2>{editing?"แก้ไขสินค้า":"เพิ่มสินค้า"}</h2><div className="image-field">{image.preview&&!image.remove?<img className="thumb big" src={image.preview} alt=""/>:<div className="thumb big ph">🕯️</div>}<div><label className="secondary-button" style={{display:"inline-block"}}>📷 ถ่ายรูป<input type="file" accept="image/*" capture="environment" hidden onChange={e=>{pickImage(e.target.files?.[0]);e.target.value="";}}/></label> <label className="secondary-button" style={{display:"inline-block"}}>🖼️ เลือกรูป<input type="file" accept="image/*" hidden onChange={e=>{pickImage(e.target.files?.[0]);e.target.value="";}}/></label>{image.preview&&!image.remove&&<> <button type="button" className="secondary-button" onClick={()=>setImage({preview:null,dataUrl:null,remove:true})}>ลบรูป</button></>}<div className="muted" style={{marginTop:6}}>ย่อรูปให้อัตโนมัติ</div></div></div><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
    {([["สินค้าหลัก (ถ้ามีหลายสี/ขนาด/แบบ)","groupName"],["สี","color"],["ขนาด","size"],["แบบ","style"]] as const).map(([label,key])=><label key={key} style={{fontSize:13}}>{label}<input list={key==="groupName"?"group-names":undefined} placeholder={FIELD_HINT[key]} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} style={input}/></label>)}
    {[["รหัสสินค้า (เว้นว่าง = อัตโนมัติ)","sku"],["ชื่อสินค้า","name"],["ราคาทุน","costPrice"],["ราคาขาย","sellingPrice"],["ราคาขั้นต่ำ","minPrice"],["สต็อกขั้นต่ำ","minStock"],["จุดสั่งซื้อ","reorderPoint"],["ชิ้นต่อลัง (ไว้โชว์จำนวนลัง)","cartonSize"],["บาร์โค้ด (เว้นว่าง = อัตโนมัติ)","barcode"]].filter(([,key])=>editing||(key!=="sku"&&key!=="barcode")).map(([label,key])=><label key={key} style={{fontSize:13}}>{label}<input placeholder={FIELD_HINT[key]} required={key==="name"&&!form.groupName} disabled={key==="name"&&!!form.groupName.trim()} type={key.includes("Price")||key.includes("Stock")||key==="reorderPoint"||key==="cartonSize"?"number":"text"} step="0.001" value={key==="name"&&form.groupName.trim()?variantName(form):form[key as keyof typeof form]} onChange={e=>setForm({...form,[key]:e.target.value})} style={input}/></label>)}
    <label style={{fontSize:13}}>หมวดหมู่<select required value={form.categoryId} onChange={e=>changeCategory(e.target.value)} style={input}>{categories.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label style={{fontSize:13}}>หน่วย<select required value={form.unitId} onChange={e=>setForm({...form,unitId:e.target.value})} style={input}>{units.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
  </div>{!editing&&<p className="muted">รหัสสินค้าและบาร์โค้ดโปรแกรมสร้างให้อัตโนมัติ (แก้ได้ภายหลังในหน้าแก้ไข)</p>}{notice&&<p style={{color:"var(--success)"}}>{notice}</p>}{error&&<p style={{color:"var(--danger)"}}>{error}</p>}<div style={{display:"flex",justifyContent:"flex-end",gap:10,marginTop:20}}><button type="button" className="secondary-button" onClick={()=>setOpen(false)}>ยกเลิก</button>{!editing&&<button className="secondary-button" disabled={loading} onClick={()=>{addAgain.current=true;}}>บันทึกและเพิ่มต่อ</button>}<button className="primary-button" disabled={loading}>{loading?"กำลังบันทึก...":"บันทึก"}</button></div></form></div>}
  {bulk && <div className="modal-backdrop"><form onSubmit={saveBulk} className="modal"><h2>เพิ่มหลายสี/ขนาด/แบบ</h2>
    <p className="muted">คั่นแต่ละตัวเลือกด้วยจุลภาค เช่น แดง, เหลือง, ชมพู — ถ้าแต่ละขนาดราคาต่างกัน พิมพ์ราคาต่อท้ายด้วย = เช่น <b>เล็ก=190, กลาง=250, ใหญ่=350</b> (ช่องไหนไม่ใส่ ใช้ราคาขายด้านล่าง) สต็อกแยกตามรายการ รูปที่ใส่ใช้ร่วมกันทั้งกลุ่ม</p>
    <div className="image-field">{image.preview?<img className="thumb big" src={image.preview} alt=""/>:<div className="thumb big ph">🕯️</div>}<div><label className="secondary-button" style={{display:"inline-block"}}>📷 ถ่ายรูป<input type="file" accept="image/*" capture="environment" hidden onChange={e=>{pickImage(e.target.files?.[0]);e.target.value="";}}/></label> <label className="secondary-button" style={{display:"inline-block"}}>🖼️ เลือกรูป<input type="file" accept="image/*" hidden onChange={e=>{pickImage(e.target.files?.[0]);e.target.value="";}}/></label></div></div>
    <div style={{display:"grid",gap:12}}>
      <label style={{fontSize:13}}>ชื่อสินค้าหลัก<input required list="group-names" placeholder="เช่น เทียน" value={bulk.groupName} onChange={e=>setBulk({...bulk,groupName:e.target.value})} style={input}/></label>
      {OPTIONS.map(([label,key])=><label key={key} style={{fontSize:13}}>{label}<input placeholder={OPTION_HINT[key]} value={bulk[key]} onChange={e=>setBulk({...bulk,[key]:e.target.value})} style={input}/></label>)}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        {([["ราคาทุน","costPrice"],["ราคาขาย","sellingPrice"],["จุดสั่งซื้อ","reorderPoint"]] as const).map(([label,key])=><label key={key} style={{fontSize:13}}>{label}<input type="number" min="0" step="0.001" value={bulk[key]} onChange={e=>setBulk({...bulk,[key]:e.target.value})} style={input}/></label>)}
        <label style={{fontSize:13}}>หมวดหมู่<select required value={bulk.categoryId} onChange={e=>setBulk({...bulk,categoryId:e.target.value})} style={input}>{categories.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label style={{fontSize:13}}>หน่วย<select required value={bulk.unitId} onChange={e=>setBulk({...bulk,unitId:e.target.value})} style={input}>{units.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      </div>
    </div>{error&&<p style={{color:"var(--danger)"}}>{error}</p>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setBulk(null)}>ยกเลิก</button><button className="primary-button" disabled={loading}>{loading?"กำลังสร้าง...":`สร้าง ${bulkCount} รายการ`}</button></div></form></div>}
  </main>;
}
