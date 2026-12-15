"use client";

import Link from "next/link";
import { useState } from "react";

export default function AdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message || "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }
      const next = new URLSearchParams(window.location.search).get("next") || "/admin";
      window.location.href = next;
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }

  return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",background:"var(--bg)",padding:20}}>
    <div style={{width:"100%",maxWidth:420,background:"#fff",border:"1px solid var(--line)",borderRadius:16,padding:30,boxShadow:"0 10px 35px var(--navy)12"}}>
      <Link href="/" style={{textDecoration:"none",color:"var(--muted)",fontSize:14}}>← กลับหน้าขาย</Link>
      <h1 style={{margin:"24px 0 6px"}}>เข้าสู่ระบบผู้ดูแล</h1>
      <p style={{marginTop:0,color:"var(--muted)",fontSize:14}}>จัดการสินค้า สต็อก ซื้อขาย รายงาน และผู้ใช้งาน</p>
      <label style={{display:"block",marginTop:24,fontSize:14}}>ชื่อผู้ใช้<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="admin" onKeyDown={e=>e.key === "Enter" && handleLogin()} style={inputStyle}/></label>
      <label style={{display:"block",marginTop:16,fontSize:14}}>รหัสผ่าน<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" onKeyDown={e=>e.key === "Enter" && handleLogin()} style={inputStyle}/></label>
      {error && <p style={{color:"var(--danger)",background:"#fef3f2",padding:"10px 12px",borderRadius:8,fontSize:13}}>{error}</p>}
      <button onClick={handleLogin} disabled={loading} style={{width:"100%",marginTop:22,padding:14,border:0,borderRadius:9,background:"var(--navy)",color:"white",fontWeight:700,opacity:loading?0.7:1}}>{loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}</button>
    </div>
  </main>
}
const inputStyle={display:"block",width:"100%",marginTop:7,padding:12,border:"1px solid var(--line)",borderRadius:8,outline:"none"};
