#!/usr/bin/env node
/* example-assets.mjs - writes the pictures and the glTF model of the two
 * building and villager examples, and the pictures of the two starter kits
 * for them. Each example is a repository of its own, cloned beside
 * playac-mods, or in the folder EXAMPLE_REPOS names:
 *
 *   playac-example-driftwood-kiosk/source/kiosk.glb  the kiosk's model (the repository
 *                                                    keeps model/kiosk.acm, converted from it)
 *   playac-example-driftwood-kiosk/art/*.png         its floor, wall and map icon
 *   playac-example-juniper/look/*.png                Juniper's coat, eyes and mouths
 *   templates/building-kit/art/*.png           the building kit's palette, sign, room and map icon
 *   templates/villager-kit/look/*.png          the villager kit's coat, eyes and mouths
 *
 * They were made by this script rather than in Blender or a paint program so
 * anyone can make them again byte for byte. A model you make in Blender follows the same
 * rules (MAKING-A-MOD.md, "Models"):
 *
 *   - 40 units to a tile (in Blender, a tile is 40 m), y up, the door facing +z
 *     (south, toward the camera), the origin on the ground at the anchor tile's
 *     centre;
 *   - each material's base colour texture a PNG, 8 to 128 pixels a side, a
 *     power of two;
 *   - KHR_materials_unlit for a part that should not be shaded (the lamp);
 *   - double-sided for a thin part seen from both sides (the awning).
 *
 * Every pixel and vertex is painted here; nothing comes from the game.
 *
 *   node tools/example-assets.mjs */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

/* ---- PNG and GLB writers, the least each needs ---- */

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function png(w, h, fn) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) Buffer.from(fn(x, y)).copy(raw, y * (w * 4 + 1) + 1 + x * 4);
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* One mesh, one primitive per material. prims: [{ pos, uv, idx, material }] */
function glb(name, prims, materials, images) {
  const bin = [];
  let len = 0;
  const json = { asset: { version: '2.0', generator: 'playac-mods tools/example-models.mjs' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name, mesh: 0 }], meshes: [], accessors: [], bufferViews: [], buffers: [], materials };
  const view = (bytes) => {
    const pad = (4 - (len % 4)) % 4;
    if (pad) { bin.push(Buffer.alloc(pad)); len += pad; }
    json.bufferViews.push({ buffer: 0, byteOffset: len, byteLength: bytes.length });
    bin.push(bytes); len += bytes.length;
    return json.bufferViews.length - 1;
  };
  const acc = (rows, type, comp) => {
    const flat = rows.flat();
    const bytes = comp === 5126 ? Buffer.from(Float32Array.from(flat).buffer) : Buffer.from(Uint16Array.from(flat).buffer);
    const a = { bufferView: view(bytes), componentType: comp, count: rows.length, type };
    if (type === 'VEC3') {
      a.min = [0, 1, 2].map((k) => Math.min(...rows.map((r) => r[k])));
      a.max = [0, 1, 2].map((k) => Math.max(...rows.map((r) => r[k])));
    }
    json.accessors.push(a);
    return json.accessors.length - 1;
  };
  json.images = images.map((b, i) => ({ name: `texture${i}`, mimeType: 'image/png', bufferView: view(b) }));
  json.textures = images.map((_, i) => ({ source: i, sampler: 0 }));
  json.samplers = [{ wrapS: 10497, wrapT: 10497 }];
  json.meshes.push({
    name,
    primitives: prims.filter((p) => p.idx.length).map((p) => ({
      attributes: { POSITION: acc(p.pos, 'VEC3', 5126), TEXCOORD_0: acc(p.uv, 'VEC2', 5126) },
      indices: acc(p.idx.map((i) => [i]), 'SCALAR', 5123),
      material: p.material,
    })),
  });
  const pad = (4 - (len % 4)) % 4;
  if (pad) { bin.push(Buffer.alloc(pad)); len += pad; }
  json.buffers.push({ byteLength: len });
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const body = Buffer.concat(bin);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + body.length, 8);
  head.writeUInt32LE(js.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(body.length, 0); binHead.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, js, binHead, body]);
}

/* ---- the kiosk's textures ---- */

const planks = png(32, 32, (x, y) => {
  const board = x >> 3;
  if ((x & 7) === 7) return [104, 84, 70, 255];
  const base = [[176, 160, 140], [190, 174, 152], [168, 150, 132], [184, 168, 146]][board];
  const grain = ((y * 5 + board * 13) % 11 === 0) ? -18 : 0;
  return [...base.map((c) => c + grain), 255];
});
const awning = png(32, 16, (x, y) => {
  if (y >= 13) return (x & 3) < 2 ? [240, 236, 222, 255] : [64, 124, 168, 255];
  return ((x >> 3) & 1) ? [240, 236, 222, 255] : [64, 124, 168, 255];
});
const thatch = png(32, 32, (x, y) => {
  const v = ((x * 7 + (y >> 2) * 5) % 9);
  const shade = [[214, 186, 120], [198, 168, 104], [226, 200, 134]][v % 3];
  return (y & 3) === 3 ? [160, 128, 76, 255] : [...shade, 255];
});
const door = png(32, 64, (x, y) => {
  if (x < 2 || x > 29 || y < 2) return [84, 60, 44, 255];
  if (x >= 22 && x <= 25 && y >= 32 && y <= 35) return [230, 196, 92, 255];
  return (x & 7) === 0 ? [104, 74, 52, 255] : [134, 96, 66, 255];
});
/* a shell on a sand board */
const sign = png(64, 32, (x, y) => {
  if (x < 2 || x > 61 || y < 2 || y > 29) return [104, 84, 70, 255];
  const dx = (x - 32) / 13, dy = (y - 19) / 11;
  if (dy <= 0.35 && dx * dx + dy * dy <= 1) {
    const rib = Math.round(Math.atan2(y - 26, x - 32) * 4) & 1;
    return rib ? [242, 150, 132, 255] : [250, 190, 168, 255];
  }
  return [236, 222, 190, 255];
});

/* ---- geometry: 40 units to a tile, origin at the anchor tile's centre ---- */

const MAT = { planks: 0, awning: 1, thatch: 2, door: 3, sign: 4, lamp: 5 };
const prims = Object.values(MAT).map((m) => ({ pos: [], uv: [], idx: [], material: m }));

/* A quad a, b, c, d given counter-clockwise as seen from its front. */
function quad(mat, pts, uvs) {
  const p = prims[mat];
  const b = p.pos.length;
  p.pos.push(...pts);
  p.uv.push(...uvs);
  p.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
const tri = (mat, pts, uvs) => {
  const p = prims[mat];
  const b = p.pos.length;
  p.pos.push(...pts);
  p.uv.push(...uvs);
  p.idx.push(b, b + 1, b + 2);
};

/* Footprint: tiles dx -1..1, dz -1..0, so x -60..60 and z -60..20; the walls
 * stand 2 units inside it. The doorstep is the tile south of the anchor. */
const X = 56, ZN = -56, ZS = 18, H = 46, R = 80;
const wallUv = (u0, u1) => [[u0, 1.5], [u1, 1.5], [u1, 0], [u0, 0]];
quad(MAT.planks, [[-X, 0, ZS], [X, 0, ZS], [X, H, ZS], [-X, H, ZS]], wallUv(0, 3.5)); /* south */
quad(MAT.planks, [[X, 0, ZN], [-X, 0, ZN], [-X, H, ZN], [X, H, ZN]], wallUv(0, 3.5)); /* north */
quad(MAT.planks, [[X, 0, ZS], [X, 0, ZN], [X, H, ZN], [X, H, ZS]], wallUv(0, 2.3)); /* east */
quad(MAT.planks, [[-X, 0, ZN], [-X, 0, ZS], [-X, H, ZS], [-X, H, ZN]], wallUv(0, 2.3)); /* west */

/* a hipped thatch roof past the walls by 8 */
const E = 8, mz = (ZN + ZS) / 2;
const corners = [[-X - E, H, ZS + E], [X + E, H, ZS + E], [X + E, H, ZN - E], [-X - E, H, ZN - E]];
const ridge = [[-X / 2, R, mz], [X / 2, R, mz]];
quad(MAT.thatch, [corners[0], corners[1], ridge[1], ridge[0]], [[0, 2], [4, 2], [3, 0], [1, 0]]);
quad(MAT.thatch, [corners[2], corners[3], ridge[0], ridge[1]], [[0, 2], [4, 2], [3, 0], [1, 0]]);
tri(MAT.thatch, [corners[1], corners[2], ridge[1]], [[0, 2], [2, 2], [1, 0]]);
tri(MAT.thatch, [corners[3], corners[0], ridge[0]], [[0, 2], [2, 2], [1, 0]]);

/* the door and the sign stand a hair proud of the south wall */
const f = ZS + 0.6;
quad(MAT.door, [[-12, 0, f], [12, 0, f], [12, 34, f], [-12, 34, f]], [[0, 1], [1, 1], [1, 0], [0, 0]]);
quad(MAT.sign, [[-24, 36, f], [24, 36, f], [24, 45, f], [-24, 45, f]], [[0, 1], [1, 1], [1, 0], [0, 0]]);

/* a striped awning over the east window, sloping out (double-sided) */
quad(MAT.awning, [[22, 26, ZS + 14], [50, 26, ZS + 14], [50, 36, ZS], [22, 36, ZS]], [[0, 1], [2, 1], [2, 0], [0, 0]]);
/* and a window under it, unlit so it reads as lamplight */
quad(MAT.lamp, [[28, 12, f], [44, 12, f], [44, 24, f], [28, 24, f]], [[0, 0], [0, 0], [0, 0], [0, 0]]);
quad(MAT.lamp, [[-44, 12, f], [-28, 12, f], [-28, 24, f], [-44, 24, f]], [[0, 0], [0, 0], [0, 0], [0, 0]]);

const here = path.dirname(fileURLToPath(import.meta.url));
/* the example repositories, cloned side by side with playac-mods */
const EX = process.env.EXAMPLE_REPOS || path.join(here, '..', '..');
const write = (rel, bytes) => {
  const p = path.join(EX, `playac-example-${rel}`);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, bytes);
  console.log(`wrote ${p} (${bytes.length} bytes)`);
};

/* ---- the kiosk's room and map icon: at most 16 colours each ---- */

/* sand-coloured boards, 128 square */
write('driftwood-kiosk/art/floor.png', png(128, 128, (x, y) => {
  if ((y & 15) === 15) return [150, 120, 90, 255];
  const board = (x + ((y >> 4) & 1) * 32) >> 6;
  return board & 1 ? [214, 190, 150, 255] : [200, 176, 138, 255];
}));
/* the wall, 64 wide and 128 tall: sea blue above a plank wainscot */
write('driftwood-kiosk/art/wall.png', png(64, 128, (x, y) => {
  if (y < 80) return ((x + y) % 16 === 0) ? [120, 176, 196, 255] : [148, 198, 214, 255];
  if (y < 84) return [104, 84, 70, 255];
  return (x & 7) === 7 ? [150, 128, 104, 255] : [190, 170, 140, 255];
}));
/* a shell, grey: the map draws it in its own ink */
write('driftwood-kiosk/art/map-icon.png', png(16, 16, (x, y) => {
  const dx = (x - 7.5) / 6.5, dy = (y - 10) / 6;
  const inShell = dy <= 0.4 && dx * dx + dy * dy <= 1;
  if (!inShell) return [0, 0, 0, 0];
  const rib = Math.round(Math.atan2(y - 14, x - 7.5) * 3) & 1;
  return rib ? [255, 255, 255, 255] : [128, 128, 128, 255];
}));

/* ---- Juniper: an orange tabby. Her body sheet (64 by 32), eyes and mouths
 * (32 by 16) share ONE palette of at most 16 colours, as the game draws all
 * three with one, so every picture here takes its colours from JUNIPER.
 * Stripes read as stripes wherever the body's model samples the sheet. A face
 * picture is fur with the inner ears in its top corners and the eyes in the
 * middle; a mouth picture is fur with the mouth near the bottom. ---- */
const JUNIPER = {
  fur: [232, 156, 84, 255],
  stripe: [176, 96, 44, 255],
  ear: [240, 160, 170, 255],
  ink: [34, 26, 24, 255],
  white: [255, 255, 255, 255],
  iris: [86, 168, 82, 255],
  mouth: [128, 40, 44, 255],
};
const J = JUNIPER;
write('juniper/look/body.png', png(64, 32, (x, y) => (((x + (y >> 1)) >> 2) % 3 === 0 ? J.stripe : J.fur)));

/* An eye 6 wide at centre x cx; open is 0 (wide), 1 (half) or 2 (shut). */
const eyePixel = (x, y, cx, open) => {
  const dx = x - cx, top = [5, 7, 9][open], bottom = 11;
  if (open === 2) return y === 9 && Math.abs(dx) <= 3 ? J.ink : null;
  if (y < top || y > bottom || Math.abs(dx) > 3) return null;
  if (y === top || y === bottom || Math.abs(dx) === 3) return J.ink;
  if (dx === -1 && y === top + 1) return J.white;
  return Math.abs(dx) <= 1 && y >= top + 1 ? J.ink : J.iris;
};
const face = (open) => png(32, 16, (x, y) => {
  if (y < 6 && (x < 6 - y || x > 25 + y)) return J.ear; /* inner ears */
  const e = eyePixel(x, y, 10, open) || eyePixel(x, y, 21, open);
  if (e) return e;
  if (y >= 12 && y <= 13 && x >= 15 && x <= 16) return J.ear; /* the nose */
  return (x + y) % 9 === 0 && (x < 4 || x > 27) ? J.stripe : J.fur;
});
['eye0', 'eye1', 'eye2'].forEach((n, i) => write(`juniper/look/${n}.png`, face(i)));

/* Mouths: 0 a small smile, 1 open (talking). */
const mouth = (open) => png(32, 16, (x, y) => {
  const dx = Math.abs(x - 15.5);
  if (open) {
    if (y >= 10 && y <= 13 && dx <= 3.5 - (y === 13 ? 1 : 0)) return y === 10 ? J.ink : J.mouth;
  } else if ((y === 11 && dx >= 1 && dx <= 3.5) || (y === 12 && dx < 1)) return J.ink;
  return J.fur;
});
['mouth0', 'mouth1'].forEach((n, i) => write(`juniper/look/${n}.png`, mouth(i)));

write('driftwood-kiosk/source/kiosk.glb', glb('kiosk', prims, [
  { name: 'planks', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } },
  { name: 'awning', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 1 } } },
  { name: 'thatch', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 2 } } },
  { name: 'door', pbrMetallicRoughness: { baseColorTexture: { index: 3 } } },
  { name: 'sign', pbrMetallicRoughness: { baseColorTexture: { index: 4 } } },
  { name: 'lamp', pbrMetallicRoughness: { baseColorFactor: [1, 0.78, 0.36, 1] }, extensions: { KHR_materials_unlit: {} } },
], [planks, awning, thatch, door, sign]));
console.log(`the kiosk has ${prims.reduce((s, p) => s + p.idx.length / 3, 0)} triangles`);

/* ---- the building and villager starter kits (templates/), drawn the same
 * way: every pixel here, nothing from the game ---- */

const TPL = path.join(here, '..', 'templates');
const kit = (rel, bytes) => {
  const p = path.join(TPL, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, bytes);
  console.log(`wrote templates/${rel} (${bytes.length} bytes)`);
};

/* The building kit: the tailor's shell in a sewing shop's colours. The
 * palette is 16 by 2, summer on top and winter below, each pixel one of the
 * 16 entries the shell's textures index (read off Able's textures for the
 * Dream Suite): 0 clear (the cut-out round the sign), 1 to 4 the walls,
 * 5 and 6 the door frame, 7 and 8 the roof's lighter tones, 9 the dark trim,
 * 10 and 11 the trim, 12 the sign frames and window glass, 13 the woodwork
 * (in winter the roof's dark), 14 and 15 the roof's darkest tones (in winter
 * the snow on it). */
const SHELL_SUMMER = [
  [0, 0, 0, 0],
  [184, 128, 96, 255], [206, 152, 116, 255], [226, 178, 138, 255], [240, 204, 166, 255],
  [90, 56, 40, 255], [130, 84, 58, 255],
  [204, 104, 84, 255], [228, 148, 124, 255],
  [150, 104, 52, 255],
  [230, 178, 72, 255], [255, 246, 218, 255],
  [255, 220, 140, 255],
  [96, 60, 40, 255],
  [120, 44, 40, 255], [150, 58, 50, 255],
];
const SHELL_WINTER = SHELL_SUMMER.map((c, i) => ({
  13: [120, 44, 40, 255],
  14: [214, 228, 240, 255],
  15: [190, 206, 226, 255],
}[i] || c));
kit('building-kit/art/palette.png', png(16, 2, (x, y) => (y ? SHELL_WINTER : SHELL_SUMMER)[x]));

/* The sign, 64 square, drawn upright: the board is rows 0 to 30, the hanging
 * shingle rows 32 to 59 of columns 0 to 29, the rest clear. A big button on a
 * cream board with a needle and thread across it; a thimble on the shingle. */
const S = {
  clear: [0, 0, 0, 0],
  field: [244, 232, 206, 255],
  edge: [74, 48, 40, 255],
  frame: [230, 178, 72, 255],
  button: [168, 72, 60, 255],
  buttonLight: [204, 104, 84, 255],
  hole: [120, 44, 40, 255],
  needle: [150, 156, 168, 255],
  thread: [64, 132, 92, 255],
  shingle: [206, 152, 116, 255],
  thimble: [190, 196, 204, 255],
  dimple: [130, 136, 146, 255],
};
const boardPixel = (x, y) => {
  if (x === 0 || x === 63 || y === 0 || y === 30) return S.edge;
  if (x <= 2 || x >= 61 || y <= 2 || y >= 28) return S.frame;
  /* the button, centre (20, 15), radius 10, with four holes */
  const dx = x - 20, dy = y - 15, r2 = dx * dx + dy * dy;
  if (r2 < 100) {
    for (const [hx, hy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) if (Math.abs(dx - hx) <= 1 && Math.abs(dy - hy) <= 1) return S.hole;
    if (r2 >= 72) return S.hole; /* the rim */
    return dx + dy < -4 ? S.buttonLight : S.button;
  }
  /* a needle from (34, 22) up to (58, 8), its eye near the top */
  const t = (x - 34) / 24, ny = 22 - t * 14;
  if (t >= 0 && t <= 1 && Math.abs(y - ny) <= 0.6) return (x >= 54 && x <= 55) ? S.field : S.needle;
  /* the thread, a wave under it */
  if (x >= 32 && x <= 58 && Math.abs(y - (24 + Math.round(2 * Math.sin((x - 32) / 3)))) < 1) return S.thread;
  return S.field;
};
const shinglePixel = (x, y) => {
  /* the shingle is 30 wide and 28 tall: rows 32 to 59 */
  const sx = x, sy = y - 32;
  if (sx === 0 || sx === 29 || sy === 0 || sy === 27) return S.edge;
  /* a thimble: a dome over a band, centre x 14.5 */
  const dx = Math.abs(sx - 14.5);
  if (sy >= 6 && sy <= 21 && dx <= 5 + (sy - 6) / 5) {
    if (sy >= 19) return S.frame; /* the brass band */
    if (sy <= 8 && dx > 3 + (sy - 6)) return S.shingle; /* round the top */
    return ((Math.round(sx) + sy) % 3 === 0) ? S.dimple : S.thimble;
  }
  return S.shingle;
};
kit('building-kit/art/sign.png', png(64, 64, (x, y) => {
  if (y <= 30) return boardPixel(x, y);
  if (y >= 32 && y <= 59 && x <= 29) return shinglePixel(x, y);
  return S.clear;
}));

/* The room: a parquet floor in two woods (128 square) and a wall of
 * pale stripes over a wood panel (64 wide, 128 tall, the upper half first),
 * each in a few colours. */
kit('building-kit/art/floor.png', png(128, 128, (x, y) => {
  const u = (x + y) & 31, v = (x - y) & 31;
  const along = ((x >> 4) + (y >> 4)) & 1 ? u : v;
  if (along === 0) return [110, 76, 52, 255];
  return ((x >> 4) + (y >> 4)) & 1 ? [176, 128, 86, 255] : [196, 148, 104, 255];
}));
kit('building-kit/art/wall.png', png(64, 128, (x, y) => {
  if (y < 84) return (x & 15) < 8 ? [240, 226, 200, 255] : [228, 206, 176, 255];
  if (y < 88) return [230, 178, 72, 255];
  if (y < 90) return [74, 48, 40, 255];
  return (x & 15) === 15 ? [120, 82, 58, 255] : [160, 112, 78, 255];
}));
/* the map icon: a button, grey (the map draws it in its own ink) */
kit('building-kit/art/map-icon.png', png(16, 16, (x, y) => {
  const dx = x - 7.5, dy = y - 7.5, r2 = dx * dx + dy * dy;
  if (r2 > 49) return [0, 0, 0, 0];
  if ([[-2, -2], [2, -2], [-2, 2], [2, 2]].some(([hx, hy]) => Math.abs(dx - hx) < 1 && Math.abs(dy - hy) < 1)) return [0, 0, 0, 255];
  return r2 > 30 ? [96, 96, 96, 255] : [255, 255, 255, 255];
}));

/* The villager kit: Clover, a cream dog with brown patches. As Juniper's,
 * her body (64 by 32), eyes and mouths (32 by 16) take their colours from
 * ONE set, at most 16, because the game draws all three with one palette. */
const C = {
  fur: [246, 226, 190, 255],
  patch: [150, 96, 58, 255],
  ink: [40, 28, 24, 255],
  white: [255, 255, 255, 255],
  iris: [96, 64, 40, 255],
  nose: [60, 40, 36, 255],
  mouth: [176, 70, 76, 255],
};
const PATCHES = [[10, 8, 7], [30, 22, 6], [50, 6, 8], [44, 26, 5], [20, 28, 4], [60, 18, 5], [2, 20, 5]];
kit('villager-kit/look/body.png', png(64, 32, (x, y) => (
  PATCHES.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 < r * r) ? C.patch : C.fur
)));
/* An eye 7 wide at centre cx; open is 0 (wide), 1 (half) or 2 (shut). */
const cloverEye = (x, y, cx, open) => {
  const dx = x - cx;
  if (open === 2) return (y === 9 && Math.abs(dx) <= 3) || (y === 8 && Math.abs(dx) === 3) ? C.ink : null;
  const top = open ? 7 : 5, bottom = 11;
  if (y < top || y > bottom || Math.abs(dx) > 3) return null;
  if (Math.abs(dx) === 3 && (y === top || y === bottom)) return null; /* rounded corners */
  if (y === top || y === bottom || Math.abs(dx) === 3) return C.ink;
  if (dx === -1 && y === top + 1) return C.white;
  return Math.abs(dx) <= 1 ? C.ink : C.iris;
};
const cloverFace = (open) => png(32, 16, (x, y) => {
  const e = cloverEye(x, y, 9, open) || cloverEye(x, y, 22, open);
  if (e) return e;
  if (x >= 18 && (x - 26) ** 2 + (y - 4) ** 2 < 16) return C.patch; /* a patch over one eye */
  return C.fur;
});
['eye0', 'eye1', 'eye2'].forEach((n, i) => kit(`villager-kit/look/${n}.png`, cloverFace(i)));
/* Mouths: 0 a closed smile under the nose, 1 open (talking). */
const cloverMouth = (open) => png(32, 16, (x, y) => {
  const dx = Math.abs(x - 15.5);
  if (y >= 6 && y <= 7 && dx <= 1.5) return C.nose;
  if (open) {
    if (y >= 10 && y <= 13 && dx <= 3.5 - (y === 13 ? 1 : 0)) return y === 10 ? C.ink : C.mouth;
  } else if ((y === 11 && dx >= 1 && dx <= 3.5) || (y === 12 && dx < 1)) return C.ink;
  return C.fur;
});
['mouth0', 'mouth1'].forEach((n, i) => kit(`villager-kit/look/${n}.png`, cloverMouth(i)));
