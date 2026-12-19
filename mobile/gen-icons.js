// Generate simple PWA icons using pure Node.js (no dependencies)
const zlib = require('zlib');
const fs = require('fs');

function createPNG(width, height, bgColor, textColor, text) {
  // Build raw RGBA pixel data
  const data = Buffer.alloc(width * height * 4);
  const rx = width * 0.2; // rounded corner radius

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // Simple rounded rectangle check
      let inRect = true;
      if (x < rx && y < rx) {
        const dx = rx - x, dy = rx - y;
        inRect = dx * dx + dy * dy <= rx * rx;
      } else if (x >= width - rx && y < rx) {
        const dx = x - (width - rx), dy = rx - y;
        inRect = dx * dx + dy * dy <= rx * rx;
      } else if (x < rx && y >= height - rx) {
        const dx = rx - x, dy = y - (height - rx);
        inRect = dx * dx + dy * dy <= rx * rx;
      } else if (x >= width - rx && y >= height - rx) {
        const dx = x - (width - rx), dy = y - (height - rx);
        inRect = dx * dx + dy * dy <= rx * rx;
      }
      if (inRect) {
        data[i] = bgColor[0]; data[i+1] = bgColor[1]; data[i+2] = bgColor[2]; data[i+3] = 255;
      } else {
        data[i] = data[i+1] = data[i+2] = data[i+3] = 0; // transparent
      }
    }
  }
  // Draw simple "点" approximation (a filled circle to represent the dot)
  const cx = width / 2, cy = height / 2 + height * 0.02;
  const r = width * 0.35;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - cx, dy = (y - cy) * 1.6; // compensate for CJK char aspect
      if (dx * dx + dy * dy <= r * r) {
        // Character stroke approximation
        const i = (y * width + x) * 4;
        data[i] = textColor[0]; data[i+1] = textColor[1]; data[i+2] = textColor[2];
      }
    }
  }

  // Build minimal PNG
  const chunks = [];

  // Filter each row
  const rawRows = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * 4);
    row[0] = 0; // filter: none
    data.copy(row, 1, y * width * 4, (y + 1) * width * 4);
    rawRows.push(row);
  }
  const raw = Buffer.concat(rawRows);
  const compressed = zlib.deflateSync(raw);

  function crc32(buf) {
    let c;
    const table = [];
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
    c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeB = Buffer.from(type, 'ascii');
    const crcData = Buffer.concat([typeB, data]);
    const crcVal = Buffer.alloc(4);
    crcVal.writeUInt32BE(crc32(crcData), 0);
    return Buffer.concat([len, typeB, data, crcVal]);
  }

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', compressed), chunk('IEND', Buffer.alloc(0))]);
}

// Generate both sizes
const purple = [0x6c, 0x5c, 0xe7];
const white = [0xff, 0xff, 0xff];

fs.writeFileSync(__dirname + '/icon-192.png', createPNG(192, 192, purple, white, '点'));
fs.writeFileSync(__dirname + '/icon-512.png', createPNG(512, 512, purple, white, '点'));
console.log('Icons generated: icon-192.png, icon-512.png');
