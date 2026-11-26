#!/usr/bin/env node
/**
 * Generates the PWA/app icons without external image dependencies.
 * Draws a coral rounded square with a white compass mark and writes PNGs
 * using Node's zlib plus a minimal PNG encoder.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/icons');
mkdirSync(outDir, { recursive: true });

const CORAL = [255, 107, 74, 255];
const WHITE = [255, 255, 255, 255];
const CLEAR = [0, 0, 0, 0];

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function insideRoundedSquare(x, y, size, radius) {
  const min = radius;
  const max = size - radius;
  if (x >= min && x <= max) return true;
  if (y >= min && y <= max) return true;
  const cx = x < min ? min : max;
  const cy = y < min ? min : max;
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

function drawIcon(size, { maskable = false, solid = false } = {}) {
  const pixels = Buffer.alloc(size * size * 4);
  const center = size / 2;
  // Solid icons (iOS apple-touch-icon) keep the full-bleed glyph and fill the
  // whole square; iOS applies its own rounded mask, so transparency only turns
  // to black corners.
  const safeScale = maskable ? 0.72 : 0.9;
  const scale = (size / 2) * safeScale;
  const radius = maskable || solid ? 0 : size * 0.22;
  const ringOuter = scale * 0.72;
  const ringInner = scale * 0.56;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      const bg =
        maskable || solid || insideRoundedSquare(x + 0.5, y + 0.5, size, radius) ? CORAL : CLEAR;
      pixels.set(bg, offset);

      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const distance = Math.hypot(dx, dy);
      let color = null;

      // Outer ring.
      if (distance <= ringOuter && distance >= ringInner) color = WHITE;

      // Compass needle: two triangles meeting at the center.
      const tip = scale * 0.52;
      const width = scale * 0.2;
      const needleUp = pointInTriangle(
        x + 0.5,
        y + 0.5,
        center,
        center - tip,
        center - width,
        center,
        center + width,
        center,
      );
      const needleDown = pointInTriangle(
        x + 0.5,
        y + 0.5,
        center,
        center + tip,
        center - width,
        center,
        center + width,
        center,
      );
      if (needleUp || needleDown) color = WHITE;

      // Hollow center dot.
      if (distance <= scale * 0.08) color = CORAL;

      if (color) pixels.set(color, offset);
    }
  }

  return encodePng(size, size, pixels);
}

const targets = [
  ['icon-192.png', 192, {}],
  ['icon-512.png', 512, {}],
  ['maskable-512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, { solid: true }],
];

for (const [name, size, options] of targets) {
  const file = resolve(outDir, name);
  writeFileSync(file, drawIcon(size, options));
  console.log(`icons: wrote ${file}`);
}
