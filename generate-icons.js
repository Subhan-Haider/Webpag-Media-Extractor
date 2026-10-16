const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// CRC32 calculation table
const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createChunk(type, data) {
  const len = data.length;
  const buf = Buffer.alloc(4 + 4 + len + 4);
  buf.writeUInt32BE(len, 0);
  buf.write(type, 4, 4, 'ascii');
  data.copy(buf, 8);
  const crc = crc32(buf.subarray(4, 8 + len));
  buf.writeUInt32BE(crc, 8 + len);
  return buf;
}

function generateIconBuffer(size) {
  // RGBA buffer with filter byte 0 at start of each scanline
  const scanlineWidth = 1 + size * 4;
  const rawData = Buffer.alloc(size * scanlineWidth);

  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.46;

  for (let y = 0; y < size; y++) {
    const rowOffset = y * scanlineWidth;
    rawData[rowOffset] = 0; // Filter type 0 (None)

    for (let x = 0; x < size; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Rounded squircle background
      const cornerR = size * 0.22;
      const qx = Math.max(0, Math.abs(x + 0.5 - cx) - (cx - cornerR));
      const qy = Math.max(0, Math.abs(y + 0.5 - cy) - (cy - cornerR));
      const qDist = Math.sqrt(qx * qx + qy * qy);

      let r = 15, g = 23, b = 42, a = 255; // Slate-900 background

      if (qDist > cornerR) {
        // Outside squircle
        a = 0;
      } else {
        // Anti-aliasing boundary of squircle
        if (qDist > cornerR - 1) {
          a = Math.floor(255 * (cornerR - qDist));
        }

        // Draw Eye / Aperture / Lens symbol
        // Eye shape: intersection of two circular arcs
        const eyeW = size * 0.42;
        const eyeH = size * 0.25;
        const normX = dx / eyeW;
        const normY = dy / eyeH;
        const eyeDist = (normX * normX) + (normY * normY);

        // Pupil / Iris
        const irisRadius = size * 0.16;
        const pupilRadius = size * 0.08;

        if (dist <= pupilRadius) {
          // Pupil: Cyan / Neon Emerald center
          r = 0; g = 245; b = 180; a = 255;
        } else if (dist <= irisRadius) {
          // Iris: Electric Cyan ring
          const t = (dist - pupilRadius) / (irisRadius - pupilRadius);
          r = Math.floor(0 + 14 * t);
          g = Math.floor(220 - 50 * t);
          b = Math.floor(255 - 10 * t);
          a = 255;
        } else if (eyeDist <= 1.05) {
          // Eye White / Glow interior
          const borderDist = Math.abs(1.0 - eyeDist);
          if (borderDist < 0.25) {
            // Neon Eye Contour
            r = 56; g = 189; b = 248; a = 255;
          } else {
            // Eye Inner Glow
            r = 30; g = 41; b = 59; a = 255;
          }
        }

        // Add a modern diagonal "X-Ray scanner line"
        const rayDist = Math.abs((dx - dy) / Math.SQRT2);
        if (rayDist < size * 0.04 && dist <= eyeW) {
          // Glowing scanner beam
          r = 255; g = 100; b = 200; a = 255; // Pink neon beam
        }
      }

      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = a;
    }
  }

  // Header chunk (IHDR)
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 bits per sample
  ihdr[9] = 6; // Color type 6 (RGBA)
  ihdr[10] = 0; // Compression (deflate)
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Interlace (none)

  // Compress IDAT
  const compressedData = zlib.deflateSync(rawData);

  // PNG Signature
  const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    pngSig,
    createChunk('IHDR', ihdr),
    createChunk('IDAT', compressedData),
    createChunk('IEND', Buffer.alloc(0))
  ]);
}

const iconsDir = path.join(__dirname, 'icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

[16, 32, 48, 128].forEach(size => {
  const buf = generateIconBuffer(size);
  const outPath = path.join(iconsDir, `icon${size}.png`);
  fs.writeFileSync(outPath, buf);
  console.log(`Generated ${outPath} (${buf.length} bytes)`);
});
