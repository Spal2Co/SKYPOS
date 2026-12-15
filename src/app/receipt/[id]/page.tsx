"use client";
import { use, useEffect, useState } from "react";

type R = {
  receiptNo: string; createdAt: string; cashier: string; status: string;
  customer: { code: string; name: string; phone: string | null; address: string | null } | null;
  subtotal: number; discount: number; total: number; paid: number; change: number;
  items: { name: string; sku: string; unit: string; qty: number; unitPrice: number; total: number }[];
  payments: { method: string; amount: number }[];
  shop: Record<string, string>;
};
const METHOD: Record<string, string> = { CASH: "เงินสด", TRANSFER: "โอนเงิน", QR: "QR", CARD: "บัตร", CREDIT: "ค้างชำระ (เครดิต)" };
const baht = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [r, setR] = useState<R | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch(`/api/receipt/${id}`).then(async (res) => {
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setR(d);
    }).catch((e) => setErr(e.message));
  }, [id]);

  // Print once loaded when opened with ?print=1 (silent when browser runs with --kiosk-printing)
  useEffect(() => {
    if (r && new URLSearchParams(location.search).get("print") === "1") {
      const t = setTimeout(() => window.print(), 300);
      return () => clearTimeout(t);
    }
  }, [r]);

  if (err) return <p style={{ padding: 20 }}>{err}</p>;
  if (!r) return <p style={{ padding: 20 }}>กำลังโหลด...</p>;

  return (
    <div className="receipt-wrap">
      <style>{`
        @page { size: A5 portrait; margin: 10mm; }
        .receipt-wrap { background:#eee; min-height:100vh; padding:16px; }
        .receipt { background:#fff; width:148mm; min-height:210mm; margin:0 auto; padding:10mm; color:#000; font-size:12pt; box-sizing:border-box; }
        .receipt h1 { margin:0; font-size:18pt; text-align:center; }
        .receipt .c { text-align:center; margin:0; }
        .receipt table { width:100%; border-collapse:collapse; margin-top:8px; }
        .receipt th, .receipt td { padding:3px 2px; border-bottom:1px solid #999; text-align:left; }
        .receipt .n { text-align:right; white-space:nowrap; }
        .receipt .sum { margin-left:auto; width:70%; margin-top:8px; }
        .receipt .sum div { display:flex; justify-content:space-between; padding:1px 0; }
        .receipt .grand { font-weight:bold; font-size:14pt; border-top:2px solid #000; margin-top:3px; padding-top:3px; }
        .noprint { text-align:center; margin-bottom:12px; }
        @media print { .receipt-wrap { background:#fff; padding:0; } .receipt { width:auto; min-height:0; padding:0; } .noprint { display:none; } }
      `}</style>
      <div className="noprint">
        <button className="button primary" onClick={() => window.print()}>🖨️ พิมพ์ใบเสร็จ (A5)</button>{" "}
        <a className="button secondary" href="/">กลับหน้าขาย</a>
      </div>
      <div className="receipt">
        <h1>{r.shop.shopName || "วรรณสังฆภัณฑ์"}</h1>
        {r.shop.shopAddress && <p className="c">{r.shop.shopAddress}</p>}
        {(r.shop.shopPhone || r.shop.shopTaxId) && <p className="c">{r.shop.shopPhone && `โทร ${r.shop.shopPhone}`} {r.shop.shopTaxId && `เลขผู้เสียภาษี ${r.shop.shopTaxId}`}</p>}
        <p className="c" style={{ fontWeight: "bold", marginTop: 8 }}>ใบเสร็จรับเงิน{r.status === "CANCELLED" ? " (ยกเลิก)" : ""}</p>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
          <span>เลขที่ {r.receiptNo}</span><span>{new Date(r.createdAt).toLocaleString("th-TH")}</span>
        </div>
        <div>ลูกค้า: {r.customer ? `${r.customer.name} (${r.customer.code})` : "ลูกค้าทั่วไป"}{r.customer?.phone ? ` โทร ${r.customer.phone}` : ""}</div>
        <table>
          <thead><tr><th>#</th><th>รายการ</th><th className="n">จำนวน</th><th className="n">ราคา</th><th className="n">รวม</th></tr></thead>
          <tbody>
            {r.items.map((i, k) => (
              <tr key={k}><td>{k + 1}</td><td>{i.name}</td><td className="n">{i.qty} {i.unit}</td><td className="n">{baht(i.unitPrice)}</td><td className="n">{baht(i.total)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="sum">
          <div><span>รวม</span><span>{baht(r.subtotal)}</span></div>
          {r.discount > 0 && <div><span>ส่วนลด</span><span>-{baht(r.discount)}</span></div>}
          <div className="grand"><span>ยอดสุทธิ</span><span>{baht(r.total)}</span></div>
          {r.payments.map((p, k) => <div key={k}><span>{METHOD[p.method] ?? p.method}</span><span>{baht(p.amount)}</span></div>)}
          {r.change > 0 && <div><span>เงินทอน</span><span>{baht(r.change)}</span></div>}
        </div>
        <p className="c" style={{ marginTop: 18 }}>{r.shop.receiptFooter || "ขอบคุณที่อุดหนุน"}</p>
        <p className="c" style={{ fontSize: "9pt" }}>ผู้ขาย: {r.cashier}</p>
      </div>
    </div>
  );
}
