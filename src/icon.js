// Draws the Molly cat-face icon into a PNG buffer with no image libraries,
// so the tray icon and the installer icon come from the same code.
const zlib = require('zlib');

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, body) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(body.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), body]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePNG(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function inTri(px, py, a, b, c) {
  const side = (p, q) => (px - q[0]) * (p[1] - q[1]) - (p[0] - q[0]) * (py - q[1]);
  const d1 = side(a, b), d2 = side(b, c), d3 = side(c, a);
  const neg = (d1 < 0) || (d2 < 0) || (d3 < 0);
  const pos = (d1 > 0) || (d2 > 0) || (d3 > 0);
  return !(neg && pos);
}

function inEllipse(px, py, cx, cy, rx, ry) {
  const dx = (px - cx) / rx, dy = (py - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

// Shapes are in a 0..100 unit square; last matching shape wins.
// Molly's face: brown tabby, lynx-tipped ears, golden eyes.
function colorAt(x, y) {
  const fur = [125, 106, 88, 255];
  const ear = [117, 98, 79, 255];
  const inner = [233, 170, 163, 255];
  const tuft = [46, 36, 29, 255];
  const stripe = [58, 46, 37, 255];
  const cream = [234, 223, 207, 255];
  const gold = [240, 170, 60, 255];
  const pupil = [27, 21, 18, 255];
  let c = null;
  if (inTri(x, y, [17, 6], [13, 0], [21, 14])) c = tuft;
  if (inTri(x, y, [83, 6], [87, 0], [79, 14])) c = tuft;
  if (inTri(x, y, [10, 56], [18, 8], [46, 32])) c = ear;
  if (inTri(x, y, [90, 56], [82, 8], [54, 32])) c = ear;
  if (inTri(x, y, [17, 46], [20, 18], [38, 33])) c = inner;
  if (inTri(x, y, [83, 46], [80, 18], [62, 33])) c = inner;
  if (inEllipse(x, y, 50, 60, 42, 36)) c = fur;
  if (Math.abs(x - 50) < 2.2 && y > 28 && y < 42) c = stripe;
  if (Math.abs(x - 41 - (y - 30) * 0.15) < 2 && y > 30 && y < 42) c = stripe;
  if (Math.abs(x - 59 + (y - 30) * 0.15) < 2 && y > 30 && y < 42) c = stripe;
  if (inTri(x, y, [34, 86], [66, 86], [50, 99]) && inEllipse(x, y, 50, 60, 42, 36)) c = cream;
  if (inEllipse(x, y, 35, 60, 11, 11) || inEllipse(x, y, 65, 60, 11, 11)) c = gold;
  if (inEllipse(x, y, 36, 62, 5, 5) || inEllipse(x, y, 66, 62, 5, 5)) c = pupil;
  if (inEllipse(x, y, 32.5, 56.5, 2, 2) || inEllipse(x, y, 62.5, 56.5, 2, 2)) c = [255, 255, 255, 255];
  return c;
}

function makeIconPNG(size) {
  const ss = 4; // supersampling for smooth edges
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / size) * 100;
          const v = ((y + (sy + 0.5) / ss) / size) * 100;
          const c = colorAt(u, v);
          if (c) { r += c[0]; g += c[1]; b += c[2]; a += 255; }
        }
      }
      const n = ss * ss;
      const i = (y * size + x) * 4;
      const cover = a / 255;
      buf[i] = cover ? r / cover : 0;
      buf[i + 1] = cover ? g / cover : 0;
      buf[i + 2] = cover ? b / cover : 0;
      buf[i + 3] = a / n;
    }
  }
  return encodePNG(size, buf);
}

module.exports = { makeIconPNG };
