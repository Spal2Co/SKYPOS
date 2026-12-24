import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";
import { isAdminAuthenticated } from "@/lib/auth";

const cards = [
  ["📦", "สินค้า", "เพิ่ม แก้ไข ราคา บาร์โค้ด และหมวดหมู่", "/admin/products"],
  ["🗂️", "หมวดหมู่และหน่วย", "เพิ่ม/ลบ หมวดหมู่สินค้าและหน่วยนับ", "/admin/categories"],
  ["📊", "สต็อก", "ดูยอดคงเหลือ รับเข้า ปรับยอด และประวัติ", "/admin/stock"],
  ["🧾", "การขาย", "ประวัติใบเสร็จ คืนสินค้า และยอดขาย", "/admin/sales"],
  ["🚚", "จัดซื้อ", "ซัพพลายเออร์และรายการรับสินค้า", "/admin/purchases"],
  ["📤", "เบิกสินค้า", "เบิกของออกไปอีกร้าน หักสต็อก พิมพ์ใบเบิก", "/admin/withdrawals"],
  ["📈", "รายงาน", "ยอดขาย สินค้าขายดี และสินค้าคงเหลือ", "/admin/reports"],
  ["⚙️", "ตั้งค่าร้าน", "ชื่อร้าน ที่อยู่ หัวใบเสร็จ", "/admin/settings"],
  ["👤", "ผู้ใช้งาน", "Admin / Cashier และสิทธิ์การใช้งาน", "/admin/users"],
];

// Stock staff see only the stock-related menus (src/proxy.ts blocks the rest)
const STOCK_MENUS = new Set(["/admin/products", "/admin/categories", "/admin/stock", "/admin/purchases", "/admin/withdrawals"]);

export default async function AdminHome() {
  const admin = await isAdminAuthenticated();
  const shown = admin ? cards : cards.filter((c) => STOCK_MENUS.has(c[3]));
  return <main style={{minHeight:"100vh",background:"var(--bg)"}}><header style={{background:"#fff",borderBottom:"1px solid var(--line)",padding:"18px 28px",display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><b style={{fontSize:22}}>วรรณสังฆภัณฑ์</b><div style={{fontSize:13,color:"var(--muted)"}}>ศูนย์จัดการระบบ</div></div><div style={{display:"flex",gap:10}}><Link href="/" style={{textDecoration:"none",background:"var(--navy)",color:"white",padding:"10px 15px",borderRadius:8,fontSize:14}}>← กลับหน้าขาย</Link><LogoutButton/></div></header><div style={{maxWidth:1100,margin:"auto",padding:28}}><h1 style={{marginBottom:5}}>ภาพรวมระบบ</h1><p style={{color:"var(--muted)",marginTop:0}}>เลือกเมนูที่ต้องการจัดการ</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14,marginTop:25}}>{shown.map(([icon,title,desc,href])=><Link key={title} href={href} style={{textDecoration:"none",color:"inherit",background:"#fff",border:"1px solid var(--line)",borderRadius:14,padding:22}}><div style={{fontSize:30}}>{icon}</div><h2 style={{margin:"12px 0 5px",fontSize:18}}>{title}</h2><div style={{fontSize:13,color:"var(--muted)",lineHeight:1.5}}>{desc}</div></Link>)}</div></div></main>
}
