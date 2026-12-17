/* png-make.mjs - whole PNGs for the tests, made in memory. */
import zlib from 'node:zlib';

function crc(b) {
  let c = ~0;
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; }
  return ~c >>> 0;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), Buffer.from(data)]);
  const [n, c] = [Buffer.alloc(4), Buffer.alloc(4)];
  n.writeUInt32BE(data.length);
  c.writeUInt32BE(crc(body));
  return Buffer.concat([n, body, c]);
}
const CHANNELS = { 0: 1, 2: 3, 6: 4 };

/* An 8-bit PNG, blank unless raw (the rows, filter bytes and all) or idat
 * (the image data as stored) says otherwise. ctype: 0 grey, 2 RGB, 6 RGBA. */
export function png(w, h, { idat, ctype = 6, raw } = {}) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = ctype;
  const bytes = raw || Buffer.alloc(h * (1 + w * CHANNELS[ctype]));
  return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', idat || zlib.deflateSync(bytes)), chunk('IEND', [])]));
}
