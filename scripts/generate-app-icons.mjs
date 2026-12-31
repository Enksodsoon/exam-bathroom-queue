import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const APP_DIR = path.join(ROOT, "src", "app");
const PUBLIC_ICONS_DIR = path.join(ROOT, "public", "icons");
fs.mkdirSync(PUBLIC_ICONS_DIR, { recursive: true });

// Canonical ExamQ minimalist monoline "Q" geometry (64x64 viewBox)
const CX = 31.0;
const CY = 31.0;
const R_OUT = 16.4;
const R_IN = 10.0;
const HW = 2.65;

function pt(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [
    +(cx + r * Math.cos(rad)).toFixed(3),
    +(cy + r * Math.sin(rad)).toFixed(3),
  ];
}

function arcExcludingBar(cx, cy, r, hw) {
  const halfAngle = (Math.asin(hw / r) * 180) / Math.PI;
  const [sx, sy] = pt(cx, cy, r, 45 + halfAngle);
  const [ex, ey] = pt(cx, cy, r, 45 - halfAngle + 360);
  return `M ${sx} ${sy} A ${r} ${r} 0 1 1 ${ex} ${ey}`;
}

function diagCapsule(cx, cy, d1, d2, hw) {
  const s = Math.SQRT1_2;
  const p1x = cx + d1 * s;
  const p1y = cy + d1 * s;
  const p2x = cx + d2 * s;
  const p2y = cy + d2 * s;
  const a1x = +(p1x + hw * s).toFixed(3);
  const a1y = +(p1y - hw * s).toFixed(3);
  const a2x = +(p2x + hw * s).toFixed(3);
  const a2y = +(p2y - hw * s).toFixed(3);
  const b2x = +(p2x - hw * s).toFixed(3);
  const b2y = +(p2y + hw * s).toFixed(3);
  const b1x = +(p1x - hw * s).toFixed(3);
  const b1y = +(p1y + hw * s).toFixed(3);
  return `M ${a1x} ${a1y} L ${a2x} ${a2y} A ${hw} ${hw} 0 0 1 ${b2x} ${b2y} L ${b1x} ${b1y} A ${hw} ${hw} 0 0 1 ${a1x} ${a1y} Z`;
}

const OUTER_ARC = arcExcludingBar(CX, CY, R_OUT, HW);
const INNER_ARC = arcExcludingBar(CX, CY, R_IN, HW);
const TAIL_CAPSULE = diagCapsule(CX, CY, 6.4, 21.2, HW);

function buildSvg({
  bg = "#181817",
  stroke = "#F5F4F0",
  rx = 14.5,
  strokeWidth = 2.05,
  scale = 1,
  adaptive = false,
}) {
  const transformAttr =
    scale === 1
      ? ""
      : ` transform="translate(32 32) scale(${scale}) translate(-32 -32)"`;

  if (adaptive) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <style>
    .bg { fill: #181817; }
    .mark { stroke: #F5F4F0; }
    @media (prefers-color-scheme: dark) {
      .bg { fill: #F3F2EE; }
      .mark { stroke: #181817; }
    }
  </style>
  <rect class="bg" width="64" height="64" rx="${rx}" />
  <g class="mark" fill="none" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${transformAttr}>
    <path d="${OUTER_ARC}" />
    <path d="${INNER_ARC}" />
    <path d="${TAIL_CAPSULE}" />
  </g>
</svg>
`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="${rx}" fill="${bg}" />
  <g fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${transformAttr}>
    <path d="${OUTER_ARC}" />
    <path d="${INNER_ARC}" />
    <path d="${TAIL_CAPSULE}" />
  </g>
</svg>
`;
}

// Pack PNG buffers into a standard multi-size .ico container
function buildIcoFromPngs(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: ICO
  header.writeUInt16LE(entries.length, 4);

  const dirEntries = [];
  let offset = 6 + entries.length * 16;

  for (const { size, buffer } of entries) {
    const dir = Buffer.alloc(16);
    dir.writeUInt8(size >= 256 ? 0 : size, 0);
    dir.writeUInt8(size >= 256 ? 0 : size, 1);
    dir.writeUInt8(0, 2);
    dir.writeUInt8(0, 3);
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(buffer.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirEntries.push(dir);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.buffer)]);
}

async function renderSvgToPng(page, svg, size, omitBackground = true) {
  await page.setViewportSize({ width: size, height: size });
  const sizedSvg = svg
    .replace(/width="64"/, `width="${size}"`)
    .replace(/height="64"/, `height="${size}"`);
  await page.setContent(
    `<!doctype html><html><body style="margin:0;padding:0;background:transparent;overflow:hidden;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">${sizedSvg}</body></html>`,
  );
  return await page.screenshot({
    type: "png",
    omitBackground,
    clip: { x: 0, y: 0, width: size, height: size },
  });
}

async function main() {
  // 1. Adaptive vector website favicon (src/app/icon.svg)
  const faviconSvg = buildSvg({
    rx: 15,
    strokeWidth: 2.55,
    scale: 1.08,
    adaptive: true,
  });
  fs.writeFileSync(path.join(APP_DIR, "icon.svg"), faviconSvg, "utf8");

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });

    // 2. Squircle app icons for PWA / desktop / notifications (purpose: any)
    const squircleSvg = buildSvg({
      bg: "#181817",
      stroke: "#F5F4F0",
      rx: 14.5,
      strokeWidth: 2.05,
      scale: 1,
    });
    const png192 = await renderSvgToPng(page, squircleSvg, 192, true);
    const png512 = await renderSvgToPng(page, squircleSvg, 512, true);
    fs.writeFileSync(path.join(PUBLIC_ICONS_DIR, "icon-192.png"), png192);
    fs.writeFileSync(path.join(PUBLIC_ICONS_DIR, "icon-512.png"), png512);

    // 3. Full-bleed Apple Touch Icon (180x180) — iOS applies its continuous squircle mask
    const appleSvg = buildSvg({
      bg: "#181817",
      stroke: "#F5F4F0",
      rx: 0,
      strokeWidth: 2.05,
      scale: 0.96,
    });
    const apple180 = await renderSvgToPng(page, appleSvg, 180, false);
    fs.writeFileSync(path.join(APP_DIR, "apple-icon.png"), apple180);
    fs.writeFileSync(path.join(PUBLIC_ICONS_DIR, "apple-touch-icon.png"), apple180);

    // 4. Full-bleed Maskable Android Adaptive Icon (512x512, inside 80% safe circle)
    const maskableSvg = buildSvg({
      bg: "#181817",
      stroke: "#F5F4F0",
      rx: 0,
      strokeWidth: 2.05,
      scale: 0.84,
    });
    const maskable512 = await renderSvgToPng(page, maskableSvg, 512, false);
    fs.writeFileSync(
      path.join(PUBLIC_ICONS_DIR, "icon-maskable-512.png"),
      maskable512,
    );

    // 5. Multi-size favicon.ico (16x16 + 32x32) for legacy browsers & Safari fallback
    const fav32Svg = buildSvg({
      bg: "#181817",
      stroke: "#F5F4F0",
      rx: 15,
      strokeWidth: 2.6,
      scale: 1.08,
    });
    const fav16Svg = buildSvg({
      bg: "#181817",
      stroke: "#F5F4F0",
      rx: 15,
      strokeWidth: 3.1,
      scale: 1.12,
    });
    const png32 = await renderSvgToPng(page, fav32Svg, 32, true);
    const png16 = await renderSvgToPng(page, fav16Svg, 16, true);
    const icoBuf = buildIcoFromPngs([
      { size: 16, buffer: png16 },
      { size: 32, buffer: png32 },
    ]);
    fs.writeFileSync(path.join(APP_DIR, "favicon.ico"), icoBuf);

    console.log("Generated ExamQ minimalist monoline icons:");
    console.log(" - src/app/icon.svg");
    console.log(" - src/app/favicon.ico (16x16, 32x32)");
    console.log(" - src/app/apple-icon.png (180x180)");
    console.log(" - public/icons/apple-touch-icon.png (180x180)");
    console.log(" - public/icons/icon-192.png (192x192)");
    console.log(" - public/icons/icon-512.png (512x512)");
    console.log(" - public/icons/icon-maskable-512.png (512x512)");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
