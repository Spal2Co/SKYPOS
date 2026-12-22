import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "วรรณสังฆภัณฑ์ POS",
    short_name: "SKPPOS",
    description: "ระบบจัดการร้านสังฆภัณฑ์",
    lang: "th",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#faf5ea",
    theme_color: "#5a1e1a",
    icons: ([192, 512] as const).flatMap((n) => [
      { src: `/pwa-icon/${n}`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" as const },
      { src: `/pwa-icon/${n}?maskable`, sizes: `${n}x${n}`, type: "image/png", purpose: "maskable" as const },
    ]),
  };
}
