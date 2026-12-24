"use client";
import { use, useEffect, useState } from "react";

type W = { docNo: string; destination: string; note: string | null; status: string; createdAt: string; items: { qty: number; unit: string; product: { sku: string; name: string } }[]; shop: Record<string, string> };

export default function WithdrawalSlip({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [w, setW] = useState<W | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch(`/api/withdrawals/${id}`).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setW(d); }).catch((e) => setErr(e.message));
  }, [id]);

  // ?print=1 prints right after loading (silent with --kiosk-printing)
  useEffect(() => {
    if (w && new URLSearchParams(location.search).get("print") === "1") { const t = setTimeout(() => window.print(), 300); return () => clearTimeout(t); }
  }, [w]);

  if (err) return <p style={{ padding: 20 }}>{err}</p>;
  if (!w) return <p style={{ padding: 20 }}>กำลังโหลด...</p>;

  return (
    <div className="receipt-wrap">
      <style>{`
        @page { size: A5 portrait; margin: 10mm; }
        .receipt-wrap { background:#eee; min-height:100vh; padding:16px; }
        .slip { background:#fff; width:148mm; min-height:210mm; margin:0 auto; padding:10mm; color:#000; font-size:12pt; box-sizing:border-box; }
        .slip h1 { margin:0; font-size:18pt; text-align:center; }
        .slip .c { text-align:center; margin:0; }
        .slip table { width:100%; border-collapse:collapse; margin-top:8px; }
        .slip th, .slip td { padding:4px 2px; border-bottom:1px solid #999; text-align:left; }
        .slip .n { text-align:right; white-space:nowrap; }
        .slip .sign { display:flex; justify-content:space-between; margin-top:48px; text-align:center; }
        .slip .sign div { width:45%; border-top:1px solid #000; padding-top:4px; }
        .noprint { text-align:center; margin-bottom:12px; }
        @media print { .receipt-wrap { background:#fff; padding:0; } .slip { width:auto; min-height:0; padding:0; } .noprint { display:none; } }
      `}</style>
      <div className="noprint"><button className="button primary" onClick={() => window.print()}>🖨️ พิมพ์ใบเบิก (A5)</button> <a className="button secondary" href="/admin/withdrawals">กลับหน้าเบิกสินค้า</a></div>
      <div className="slip">
        <h1>{w.shop.shopName || "วรรณสังฆภัณฑ์"}</h1>
        <p className="c" style={{ fontWeight: "bold", marginTop: 8 }}>ใบเบิกสินค้า{w.status === "CANCELLED" ? " (ยกเลิก)" : ""}</p>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}><span>เลขที่ {w.docNo}</span><span>{new Date(w.createdAt).toLocaleString("th-TH")}</span></div>
        <div>เบิกไปที่: <b>{w.destination}</b></div>
        {w.note && <div>หมายเหตุ: {w.note}</div>}
        <table>
          <thead><tr><th>#</th><th>รหัส</th><th>รายการ</th><th className="n">จำนวน</th></tr></thead>
          <tbody>{w.items.map((i, k) => <tr key={k}><td>{k + 1}</td><td>{i.product.sku}</td><td>{i.product.name}</td><td className="n">{i.qty} {i.unit}</td></tr>)}</tbody>
        </table>
        <div className="sign"><div>ผู้เบิก</div><div>ผู้รับของ</div></div>
      </div>
    </div>
  );
}
