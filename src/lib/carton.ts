// Stock is counted in pieces; a product may carry its usual pieces-per-carton just to show "(≈ N ลัง)"
export function cartonNote(qty: number, cartonSize: number | string | null | undefined): string {
  const size = Number(cartonSize);
  if (!(size > 0) || !(qty > 0)) return "";
  const n = Math.round((qty / size) * 10) / 10;
  return ` (≈${n.toLocaleString("th-TH")} ลัง)`;
}
