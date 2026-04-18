/**
 * SVG → PNG converter for app icons.
 *
 * Usage:
 *   node assets/source/build-icons.mjs
 *
 * Outputs to assets/:
 *   - icon.png           (1024×1024)  — main app icon
 *   - adaptive-icon.png  (1024×1024)  — Android foreground
 *   - splash-icon.png    (1024×1024)  — Splash (transparent bg)
 *   - favicon.png        (48×48)      — Web favicon
 */

import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = __dirname;
const OUT = resolve(__dirname, '..');

async function svgToPng(svgFile, outFile, size) {
  const svg = await readFile(resolve(SRC, svgFile));
  await sharp(svg, { density: 384 })
    .resize(size, size)
    .png()
    .toFile(resolve(OUT, outFile));
  console.log(`  ✔ ${outFile} (${size}×${size})`);
}

async function main() {
  console.log('Building PNG icons from SVG sources…');
  await svgToPng('icon.svg', 'icon.png', 1024);
  await svgToPng('adaptive-icon.svg', 'adaptive-icon.png', 1024);
  await svgToPng('splash-icon.svg', 'splash-icon.png', 1024);
  await svgToPng('icon.svg', 'favicon.png', 48);
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
