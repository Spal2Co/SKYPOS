"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ean13Modules } from "@/lib/ean13";

type Product = { id: string; name: string; sku: string; sellingPrice: number; barcodes: { barcode: string }[] };

export default function LabelsPage() {
  const [product, setProduct] = useState<Product | null>(null);
  const [count, setCount] = useState(24);
  const [error, setError] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    fetch("/api/products").then(r => r.json()).then(d => {
      const p = (d.products as Product[]).find(x => x.id === id);
      if (p) setProduct(p); else setError("ไม่พบสินค้า");
    }).catch(() => setError("โหลดข้อมูลไม่สำเร็จ"));
  }, []);

  const barcode = product?.barcodes[0]?.barcode ?? "";
  const modules = ean13Modules(barcode);

  return <main style={{ padding: 16 }}>
    <style>{`@media print { .no-print { display: none } main { padding: 0 !important } } @page { size: A4; margin: 8mm }
      .labels { display: grid; grid-template-columns: repeat(4, 46mm); gap: 2mm } .label { border: 1px dashed #bbb; padding: 2mm; text-align: center; font-size: 9pt; break-inside: avoid; background: #fff; color: #000 }`}</style>
    <div className="no-print toolbar">
      <Link href="/admin/products" className="secondary-button">← สินค้า</Link>
      <label>จำนวนดวง <input className="admin-input" type="number" min={1} max={200} value={count} onChange={e => setCount(Math.min(200, Math.max(1, Number(e.target.value) || 1)))} /></label>
      <button className="primary-button" disabled={!modules} onClick={() => window.print()}>🖨️ พิมพ์</button>
    </div>
    {error && <p>{error}</p>}
    {product && !modules && <p>บาร์โค้ด &quot;{barcode}&quot; ไม่ใช่ EAN-13 / UPC จึงพิมพ์ป้ายไม่ได้</p>}
    {product && modules && <div className="labels">{Array.from({ length: count }, (_, i) => <div className="label" key={i}>
      <div style={{ overflow: "hidden", whiteSpace: "nowrap" }}>{product.name}</div>
      {/* 9 modules of quiet zone on each side */}
      <svg viewBox="-9 0 113 40" width="100%" height="12mm" preserveAspectRatio="none" shapeRendering="crispEdges">
        {[...modules].map((m, x) => m === "1" && <rect key={x} x={x} width={1} height={40} />)}
      </svg>
      <div>{barcode}</div>
      <b>฿{product.sellingPrice.toLocaleString()}</b>
    </div>)}</div>}
  </main>;
}
