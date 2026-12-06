// Draw the LK Ranch launcher icon (an orange kitty on a sky-and-grass tile)
// and write every size Android wants: legacy square/round icons plus the
// adaptive foreground/background layers (Android 8+ crops those to the middle
// two thirds, so the kitty is drawn smaller there).
import sharp from 'sharp';
import { mkdirSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RES = join(ROOT, 'android/app/src/main/res');

const kitty = `
  <path d="M14 46 L18 8 L44 26 Z" fill="#f4a259" stroke="#5b4636" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M86 46 L82 8 L56 26 Z" fill="#f4a259" stroke="#5b4636" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M21 36 L23 17 L36 27 Z" fill="#f7b6c2"/><path d="M79 36 L77 17 L64 27 Z" fill="#f7b6c2"/>
  <ellipse cx="50" cy="56" rx="38" ry="33" fill="#f4a259" stroke="#5b4636" stroke-width="2.5"/>
  <path d="M44 24 l3 10 M52 22 l0 11 M60 24 l-3 10" stroke="#e08a3c" stroke-width="3.5" stroke-linecap="round"/>
  <ellipse cx="36" cy="52" rx="5" ry="6.5" fill="#2d2420"/><ellipse cx="64" cy="52" rx="5" ry="6.5" fill="#2d2420"/>
  <circle cx="38" cy="49.5" r="1.8" fill="#fff"/><circle cx="66" cy="49.5" r="1.8" fill="#fff"/>
  <ellipse cx="26" cy="64" rx="6" ry="3.5" fill="#f7b6c2" opacity=".7"/><ellipse cx="74" cy="64" rx="6" ry="3.5" fill="#f7b6c2" opacity=".7"/>
  <path d="M46 61 L54 61 L50 66 Z" fill="#f08aa0"/>
  <path d="M50 66 q-4 6 -9 3 M50 66 q4 6 9 3" stroke="#5b4636" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M14 60 L30 62 M14 68 L30 66 M86 60 L70 62 M86 68 L70 66" stroke="#5b4636" stroke-width="1.6" stroke-linecap="round"/>`;

const bg = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#cdeefd"/><stop offset=".62" stop-color="#cdeefd"/><stop offset=".62" stop-color="#9fd67f"/><stop offset="1" stop-color="#7fc062"/></linearGradient></defs>
  <rect width="100" height="100" fill="url(#g)"/>`;

// kitty scaled by s, centred in a 100x100 tile
const placed = s => `<g transform="translate(${50 - 50 * s} ${52 - 52 * s}) scale(${s})">${kitty}</g>`;
const svg = inner => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inner}</svg>`);

const legacy = svg(`<clipPath id="r"><rect width="100" height="100" rx="22"/></clipPath><g clip-path="url(#r)">${bg}${placed(0.8)}</g>`);
const round = svg(`<clipPath id="c"><circle cx="50" cy="50" r="50"/></clipPath><g clip-path="url(#c)">${bg}${placed(0.78)}</g>`);
const fore = svg(placed(0.55));
const back = svg(bg);

const LEGACY = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const ADAPT = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

async function put(buf, size, file) {
  // delete first: Capacitor's template icons can refuse to be overwritten in place
  if (existsSync(file)) rmSync(file);
  mkdirSync(dirname(file), { recursive: true });
  await sharp(buf, { density: 600 }).resize(size, size).png().toFile(file);
}

for (const [d, n] of Object.entries(LEGACY)) {
  await put(legacy, n, join(RES, `mipmap-${d}/ic_launcher.png`));
  await put(round, n, join(RES, `mipmap-${d}/ic_launcher_round.png`));
}
for (const [d, n] of Object.entries(ADAPT)) {
  await put(fore, n, join(RES, `mipmap-${d}/ic_launcher_foreground.png`));
  await put(back, n, join(RES, `mipmap-${d}/ic_launcher_background.png`));
}
// adaptive icon uses the background PNG rather than a flat colour
const xml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
for (const f of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
  const p = join(RES, 'mipmap-anydpi-v26', f);
  if (existsSync(p)) rmSync(p);
  writeFileSync(p, xml);
}
// a 512px copy for looking at
await put(legacy, 512, join(ROOT, 'icon.png'));
console.log('icons written');
