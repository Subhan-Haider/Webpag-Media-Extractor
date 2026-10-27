const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const iconsDir = path.join(__dirname, 'icons');
const outputSizes = [16, 32, 48, 128];
const supersampling = 4;
const colors = {
  backgroundTop: [25, 45, 36],
  backgroundBottom: [10, 18, 15],
  tile: [224, 244, 231],
  tileInterior: [20, 39, 29],
  landscape: [115, 201, 146],
  lens: [172, 237, 195],
  handle: [113, 209, 151],
  highlight: [240, 255, 245]
};

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  return c >>> 0;
});
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const output = Buffer.alloc(12 + data.length);
  output.writeUInt32BE(data.length, 0);
  output.write(type, 4, 4, 'ascii');
  data.copy(output, 8);
  output.writeUInt32BE(crc32(output.subarray(4, 8 + data.length)), 8 + data.length);
  return output;
}
function roundedSquareDistance(x, y, radius) {
  const qx = Math.abs(x - 0.5) - (0.5 - radius);
  const qy = Math.abs(y - 0.5) - (0.5 - radius);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}
function roundedRectDistance(x, y, left, top, right, bottom, radius) {
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const halfWidth = (right - left) / 2 - radius;
  const halfHeight = (bottom - top) / 2 - radius;
  const qx = Math.abs(x - centerX) - halfWidth;
  const qy = Math.abs(y - centerY) - halfHeight;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}
function segmentDistance(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}
function line(x, y, x1, y1, x2, y2, width) {
  return segmentDistance(x, y, x1, y1, x2, y2) <= width / 2;
}
function sample(x, y) {
  const edge = roundedSquareDistance(x, y, 0.22);
  if (edge > 0) return null;

  const gradient = Math.max(0, Math.min(1, y * 0.8 + x * 0.2));
  let color = colors.backgroundTop.map((value, i) => Math.round(value * (1 - gradient) + colors.backgroundBottom[i] * gradient));
  const glow = Math.max(0, 1 - Math.hypot(x - 0.28, y - 0.2) / 0.65) * 0.11;
  color = color.map(value => Math.min(255, Math.round(value + 255 * glow)));

  if (edge > -0.012) color = [77, 131, 101];

  // Media frame with a simple landscape thumbnail.
  const frame = roundedRectDistance(x, y, 0.2, 0.22, 0.72, 0.78, 0.045);
  if (frame < 0) color = colors.tileInterior;
  if (frame <= 0.032 && frame >= -0.006) color = colors.tile;
  const sunDistance = Math.hypot(x - 0.37, y - 0.39);
  if (sunDistance < 0.064) color = colors.tile;
  if (line(x, y, 0.25, 0.68, 0.43, 0.52, 0.033) ||
      line(x, y, 0.43, 0.52, 0.52, 0.61, 0.033) ||
      line(x, y, 0.49, 0.66, 0.6, 0.54, 0.033) ||
      line(x, y, 0.6, 0.54, 0.69, 0.64, 0.033)) color = colors.landscape;

  // Lens handle sits under the lens ring.
  if (line(x, y, 0.79, 0.76, 0.91, 0.88, 0.078)) color = colors.handle;
  const lensDistance = Math.hypot(x - 0.67, y - 0.63);
  if (lensDistance <= 0.215) color = colors.tileInterior;
  if (lensDistance <= 0.215 && lensDistance >= 0.158) color = colors.lens;
  if (lensDistance <= 0.105) color = [33, 65, 47];
  if (lensDistance <= 0.052) color = colors.highlight;
  return color;
}
function createPng(size) {
  const channels = 4;
  const rowBytes = 1 + size * channels;
  const raw = Buffer.alloc(size * rowBytes);
  for (let py = 0; py < size; py++) {
    const row = py * rowBytes;
    raw[row] = 0;
    for (let px = 0; px < size; px++) {
      let red = 0, green = 0, blue = 0, alpha = 0;
      for (let sy = 0; sy < supersampling; sy++) {
        for (let sx = 0; sx < supersampling; sx++) {
          const x = (px + (sx + 0.5) / supersampling) / size;
          const y = (py + (sy + 0.5) / supersampling) / size;
          const value = sample(x, y);
          if (!value) continue;
          red += value[0]; green += value[1]; blue += value[2]; alpha++;
        }
      }
      const index = row + 1 + px * channels;
      if (alpha) {
        raw[index] = Math.round(red / alpha);
        raw[index + 1] = Math.round(green / alpha);
        raw[index + 2] = Math.round(blue / alpha);
        raw[index + 3] = Math.round(alpha * 255 / (supersampling * supersampling));
      }
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

fs.mkdirSync(iconsDir, { recursive: true });
for (const size of outputSizes) {
  const file = path.join(iconsDir, `hiddenmedia-${size}.png`);
  fs.writeFileSync(file, createPng(size));
  console.log(`Generated ${path.relative(__dirname, file)} (${size}x${size})`);
}
