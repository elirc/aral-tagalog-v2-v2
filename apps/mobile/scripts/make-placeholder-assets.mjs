// Placeholder store assets (M-11), generated without dependencies: raw RGBA
// → zlib → PNG chunks. Replace with designed artwork before a public launch;
// rerun with `node scripts/make-placeholder-assets.mjs` after a palette change.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const tokens = readFileSync(join(here, "../../../packages/ui/src/index.ts"), "utf8");
const token = (name) => {
  const match = tokens.match(new RegExp(`\\b${name}: "(#[0-9a-f]{6})"`, "i"));
  if (!match) throw new Error(`token ${name} not found in @aral/ui`);
  return [1, 3, 5].map((i) => parseInt(match[1].slice(i, i + 2), 16));
};
const fill = token("primaryFill");
const white = [255, 255, 255];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** size×size RGBA PNG; `pixel(x, y)` returns [r, g, b, a]. */
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0; // filter: none
    for (let x = 0; x < size; x++) raw.set(pixel(x, y), row + 1 + x * 4);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** A ring (the "o" of Aral) centred in the image; `r` and `w` are fractions of the size. */
const ring = (size, r, w) => (x, y) => {
  const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / size;
  return Math.abs(d - r) <= w / 2;
};

const out = (name, buf) => { writeFileSync(join(here, "../assets", name), buf); console.log(name, buf.length, "bytes"); };

// iOS/Android icon: opaque, the platform masks the corners
const iconRing = ring(1024, 0.26, 0.09);
out("icon.png", png(1024, (x, y) => [...(iconRing(x, y) ? white : fill), 255]));
// adaptive foreground: transparent, artwork inside the 66% safe zone
const fgRing = ring(1024, 0.18, 0.065);
out("adaptive-icon.png", png(1024, (x, y) => (fgRing(x, y) ? [...white, 255] : [0, 0, 0, 0])));
// splash: the mark alone on transparent; the background colour comes from app.json
const splashRing = ring(512, 0.3, 0.1);
out("splash-icon.png", png(512, (x, y) => (splashRing(x, y) ? [...fill, 255] : [0, 0, 0, 0])));
