// Generates the PWA/app icons from the original "ascending A" brand mark (same paths as <Brand/>).
// Run: npm run icons  — output is committed under public/icons/.
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BACKGROUND = '#101311';
const ACCENT = '#C9F76B';
// Bounds are the paths' actual extent (x 2–38, y 3–38), so the mark is optically centred.
const MARK = { minX: 2, minY: 3, width: 36, height: 35, paths: ['M20 3 38 38H27L20 23 13 38H2L20 3Z', 'm20 30 5 8H15l5-8Z'] };
const OUT = new URL('../public/icons/', import.meta.url);

/** @param {number} markRatio share of the canvas height the mark occupies */
function iconSvg(markRatio) {
  const size = 512;
  const scale = (size * markRatio) / MARK.height;
  const x = (size - MARK.width * scale) / 2 - MARK.minX * scale;
  const y = (size - MARK.height * scale) / 2 - MARK.minY * scale;
  const paths = MARK.paths.map((d) => `<path d="${d}" fill="${ACCENT}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${BACKGROUND}"/><g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)})">${paths}</g></svg>`;
}

async function png(svg, size, file) {
  await sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toFile(new URL(file, OUT).pathname);
}

await mkdir(OUT, { recursive: true });
const standard = iconSvg(0.5);
const maskable = iconSvg(0.38); // keeps the mark inside the 80% maskable safe zone
await writeFile(new URL('icon.svg', OUT), standard + '\n');
await png(standard, 192, 'icon-192.png');
await png(standard, 512, 'icon-512.png');
await png(maskable, 512, 'maskable-512.png');
await png(standard, 180, 'apple-touch-icon.png');
console.log('Icons written to public/icons/');
