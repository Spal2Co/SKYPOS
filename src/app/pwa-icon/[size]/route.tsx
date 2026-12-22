import { ImageResponse } from "next/og";

// App icon: a gold lotus on deep maroon. Drawn as SVG, so no font or image file is needed.
const petal = "M256 372 C196 312 202 226 256 142 C310 226 316 312 256 372 Z";
const svg = (scale: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<radialGradient id="bg" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#8a2b25"/><stop offset="1" stop-color="#3d110e"/></radialGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".55" stop-color="#f0bd4f"/><stop offset="1" stop-color="#b9791f"/></linearGradient>
<linearGradient id="dark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8b447"/><stop offset="1" stop-color="#8f5a14"/></linearGradient>
</defs>
<rect width="512" height="512" fill="url(#bg)"/>
<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
<circle cx="256" cy="256" r="228" fill="none" stroke="url(#gold)" stroke-width="10"/>
<circle cx="256" cy="256" r="210" fill="none" stroke="#f0bd4f" stroke-opacity=".45" stroke-width="3"/>
<g transform="translate(0 6)">
<path d="${petal}" fill="url(#dark)" transform="rotate(-68 256 372)"/>
<path d="${petal}" fill="url(#dark)" transform="rotate(68 256 372)"/>
<path d="${petal}" fill="url(#gold)" stroke="#8f5a14" stroke-opacity=".5" stroke-width="3" transform="rotate(-36 256 372)"/>
<path d="${petal}" fill="url(#gold)" stroke="#8f5a14" stroke-opacity=".5" stroke-width="3" transform="rotate(36 256 372)"/>
<path d="${petal}" fill="url(#gold)" stroke="#8f5a14" stroke-opacity=".6" stroke-width="3"/>
<path d="M150 384 Q256 430 362 384 Q330 412 256 416 Q182 412 150 384 Z" fill="url(#dark)"/>
</g>
<circle cx="256" cy="108" r="7" fill="#fff0b8"/>
</g>
</svg>`;

export async function GET(request: Request, { params }: { params: Promise<{ size: string }> }) {
  const n = ({ "180": 180, "192": 192, "512": 512 } as Record<string, number>)[(await params).size];
  if (!n) return new Response("not found", { status: 404 });
  // maskable icons get cropped to a circle or squircle: keep the drawing in the middle 60%
  const scale = new URL(request.url).searchParams.has("maskable") ? 0.68 : 1;
  const src = `data:image/svg+xml,${encodeURIComponent(svg(scale))}`;
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={n} height={n} alt="" />,
    { width: n, height: n, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
