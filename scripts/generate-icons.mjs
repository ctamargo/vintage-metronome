import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "icons");
mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function writePng(path, size, paint) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = paint(x, y, size);
      const i = y * (size * 4 + 1) + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function paint(x, y, size) {
  const nx = x / (size - 1);
  const ny = y / (size - 1);
  const cx = nx - 0.5;
  const cy = ny - 0.5;
  const inRound = Math.abs(cx) < 0.46 && Math.abs(cy) < 0.46 && cx * cx + cy * cy < 0.42;
  if (!inRound && (nx < 0.08 || nx > 0.92 || ny < 0.08 || ny > 0.92)) {
    return [18, 10, 6, 255];
  }
  let r = mix(42, 18, ny);
  let g = mix(22, 10, ny);
  let b = mix(12, 6, ny);

  const top = 0.12;
  const bot = 0.82;
  const half = ((ny - top) / (bot - top)) * 0.34;
  const inPyramid = ny >= top && ny <= bot && Math.abs(nx - 0.5) <= half;
  if (inPyramid) {
    const grain = 0.08 * Math.sin(nx * 70 + ny * 8);
    r = mix(138, 62, ny) + grain * 40;
    g = mix(78, 32, ny) + grain * 20;
    b = mix(38, 14, ny);
    const plateHalf = half * 0.52;
    const inPlate = ny > 0.24 && ny < 0.72 && Math.abs(nx - 0.5) <= plateHalf;
    if (inPlate) {
      r = 236;
      g = 220;
      b = 186;
    }
    if (Math.abs(nx - 0.5) < 0.018 && ny > 0.2 && ny < 0.7) {
      r = 212;
      g = 177;
      b = 90;
    }
    const wt = 0.46;
    if (ny > wt && ny < wt + 0.07 && Math.abs(nx - 0.5) < 0.07) {
      r = 232;
      g = 196;
      b = 96;
    }
  }
  if (ny > 0.84 && ny < 0.9 && nx > 0.28 && nx < 0.72) {
    r = 58;
    g = 30;
    b = 16;
  }
  return [Math.max(0, Math.min(255, r | 0)), Math.max(0, Math.min(255, g | 0)), Math.max(0, Math.min(255, b | 0)), 255];
}

writePng(join(outDir, "icon-192.png"), 192, paint);
writePng(join(outDir, "icon-512.png"), 512, paint);
writePng(join(outDir, "apple-touch-icon.png"), 180, paint);
console.log("Wrote PNG icons");
