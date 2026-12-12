/* glb.mjs - tiny glTF binaries and PNGs built in the test, so no model blob is
 * committed. */
import { fflate } from '../lib/contract.mjs';

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(b) { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/* RGBA8 pixels -> an 8-bit RGBA PNG. */
export function png(w, h, rgba) {
  const raw = new Uint8Array(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    Buffer.from(data).copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', fflate.zlibSync(raw)), chunk('IEND', new Uint8Array(0))]));
}

/* A w x h image filled by fn(x, y) -> [r, g, b, a]. */
export function image(w, h, fn) {
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set(fn(x, y), (y * w + x) * 4);
  return { w, h, rgba: px };
}

/* Build a .glb. spec: { meshes: [{ name, prims: [{ pos, nrm?, uv?, col?, joints?, weights?, idx?, material? }],
 *   node?: { translation, rotation, scale, skin } }], materials: [glTF material], images: [png bytes],
 *   samplers, skins: [{ joints: [names], parent? }], extensionsRequired } */
export function glb(spec) {
  const bin = [];
  let binLen = 0;
  const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [] };
  const view = (bytes) => {
    const pad = (4 - (binLen % 4)) % 4;
    if (pad) { bin.push(new Uint8Array(pad)); binLen += pad; }
    json.bufferViews.push({ buffer: 0, byteOffset: binLen, byteLength: bytes.length });
    bin.push(bytes); binLen += bytes.length;
    return json.bufferViews.length - 1;
  };
  const acc = (arr, type, comp = 5126) => {
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const flat = arr.flat();
    let bytes;
    if (comp === 5126) bytes = new Uint8Array(Float32Array.from(flat).buffer);
    else if (comp === 5121) bytes = Uint8Array.from(flat);
    else if (comp === 5123) bytes = new Uint8Array(Uint16Array.from(flat).buffer);
    else bytes = new Uint8Array(Uint32Array.from(flat).buffer);
    json.accessors.push({ bufferView: view(bytes), componentType: comp, count: flat.length / n, type });
    return json.accessors.length - 1;
  };
  if (spec.materials) json.materials = spec.materials;
  if (spec.images) {
    json.images = spec.images.map((b, i) => ({ name: `img${i}`, mimeType: 'image/png', bufferView: view(b) }));
    json.textures = spec.images.map((_, i) => ({ source: i, sampler: 0 }));
    json.samplers = spec.samplers || [{ wrapS: 10497, wrapT: 10497 }];
  }
  if (spec.extensionsRequired) json.extensionsRequired = spec.extensionsRequired;
  json.skins = [];
  for (const sk of spec.skins || []) {
    const ids = sk.joints.map((name, k) => {
      json.nodes.push({ name, translation: (sk.translations || [])[k] || [0, 0, 0] });
      return json.nodes.length - 1;
    });
    /* a chain: each joint the child of the one before */
    for (let k = 0; k + 1 < ids.length; k++) json.nodes[ids[k]].children = [ids[k + 1]];
    json.scenes[0].nodes.push(ids[0]);
    json.skins.push({ joints: ids });
  }
  if (!json.skins.length) delete json.skins;
  for (const m of spec.meshes) {
    const prims = m.prims.map((p) => {
      const attributes = { POSITION: acc(p.pos, 'VEC3') };
      if (p.nrm) attributes.NORMAL = acc(p.nrm, 'VEC3');
      if (p.uv) attributes.TEXCOORD_0 = acc(p.uv, 'VEC2');
      if (p.col) attributes.COLOR_0 = acc(p.col, 'VEC4');
      if (p.joints) attributes.JOINTS_0 = acc(p.joints, 'VEC4', 5121);
      if (p.weights) attributes.WEIGHTS_0 = acc(p.weights, 'VEC4');
      const prim = { attributes };
      if (p.idx) prim.indices = acc(p.idx.map((i) => [i]), 'SCALAR', 5123);
      if (p.material !== undefined) prim.material = p.material;
      if (p.mode !== undefined) prim.mode = p.mode;
      return prim;
    });
    json.meshes.push({ name: m.name || 'mesh', primitives: prims });
    json.nodes.push({ name: m.name || 'mesh', mesh: json.meshes.length - 1, ...(m.node || {}) });
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }
  const binBytes = new Uint8Array(binLen + ((4 - (binLen % 4)) % 4));
  let o = 0;
  for (const b of bin) { binBytes.set(b, o); o += b.length; }
  json.buffers.push({ byteLength: binBytes.length });
  let js = new TextEncoder().encode(JSON.stringify(json));
  const jpad = (4 - (js.length % 4)) % 4;
  js = Uint8Array.from([...js, ...new Array(jpad).fill(0x20)]);
  const total = 12 + 8 + js.length + 8 + binBytes.length;
  const out = Buffer.alloc(total);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(total, 8);
  out.writeUInt32LE(js.length, 12); out.writeUInt32LE(0x4e4f534a, 16); Buffer.from(js).copy(out, 20);
  const b0 = 20 + js.length;
  out.writeUInt32LE(binBytes.length, b0); out.writeUInt32LE(0x004e4942, b0 + 4); Buffer.from(binBytes).copy(out, b0 + 8);
  return new Uint8Array(out);
}

/* An axis-aligned box from (x0,y0,z0) to (x1,y1,z1), faces wound counter-
 * clockwise seen from outside, each face its own 4 corners, uv 0..1. */
export function box([x0, y0, z0], [x1, y1, z1], material) {
  const faces = [
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], /* +z (south, front) */
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], /* -z */
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], /* +x */
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], /* -x */
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], /* +y */
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], /* -y */
  ];
  const pos = [], uv = [], idx = [];
  for (const f of faces) {
    const b = pos.length;
    pos.push(...f);
    uv.push([0, 1], [1, 1], [1, 0], [0, 0]);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { pos, uv, idx, material };
}
