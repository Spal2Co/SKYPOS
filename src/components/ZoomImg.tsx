"use client";
import { useState } from "react";

// Product photo that opens full size when tapped (the tap does not reach a parent button/row)
export default function ZoomImg({ src, className, alt = "" }: { src: string; className?: string; alt?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className={className} loading="lazy" style={{ cursor: "zoom-in" }} onClick={(e) => { e.stopPropagation(); e.preventDefault(); setOpen(true); }} />
      {open && (
        <div role="dialog" aria-label="ดูรูปสินค้า" onClick={(e) => { e.stopPropagation(); setOpen(false); }}
          style={{ position: "fixed", inset: 0, background: "#000c", zIndex: 100, display: "grid", placeItems: "center", padding: 16, cursor: "zoom-out" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 8, background: "#fff" }} />
          <button type="button" aria-label="ปิด" onClick={(e) => { e.stopPropagation(); setOpen(false); }} style={{ position: "fixed", top: 12, right: 12, width: 44, height: 44, borderRadius: 22, border: 0, fontSize: 22 }}>×</button>
        </div>
      )}
    </>
  );
}
