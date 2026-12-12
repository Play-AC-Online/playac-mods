/* gltf.mjs - a small glTF 2.0 binary (.glb) reader, pure JS.
 *
 * Reads what a mesh converter needs and nothing else: the default scene's node
 * tree (TRS or matrix), mesh primitives (triangles), their accessors (any
 * component type, normalised or not, interleaved or not), materials, textures,
 * samplers, embedded images and skins. Refuses what it cannot read honestly
 * (sparse accessors, external buffers, required extensions) with a reason a
 * modder can act on. */

const COMP = { 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 0], 5126: [4, 'getFloat32', 0] };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
/* The extensions the converter honours or may safely ignore when required. */
const KNOWN_REQUIRED = new Set(['KHR_materials_unlit']);

export class GltfError extends Error {}

/* bytes -> { json, bin } */
export function readGlbContainer(bytes) {
  const b = bytes;
  if (!b || b.length < 20) throw new GltfError('is not a .glb file (too short)');
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new GltfError('is not a .glb file (no glTF header). Export it as glTF Binary (.glb)');
  if (dv.getUint32(4, true) !== 2) throw new GltfError(`is glTF version ${dv.getUint32(4, true)}: the converter reads glTF 2.0`);
  const total = dv.getUint32(8, true);
  if (total > b.length) throw new GltfError('is a .glb cut short');
  let o = 12, json = null, bin = null;
  while (o + 8 <= total) {
    const len = dv.getUint32(o, true), type = dv.getUint32(o + 4, true);
    if (o + 8 + len > total) throw new GltfError('is a .glb cut short');
    const chunk = b.subarray(o + 8, o + 8 + len);
    if (type === 0x4e4f534a && !json) {
      try { json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(chunk)); } catch (e) { throw new GltfError(`has a JSON chunk that does not read (${e.message})`); }
    } else if (type === 0x004e4942 && !bin) bin = chunk;
    o += 8 + ((len + 3) & ~3);
  }
  if (!json) throw new GltfError('has no JSON chunk');
  return { json, bin };
}

/* Column-major 4x4 helpers, as glTF stores matrices. */
export const M4 = {
  identity: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) {
    const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
  },
  trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
    const [x, y, z, w] = q;
    return [
      (1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0,
      (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0,
      (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
      t[0], t[1], t[2], 1,
    ];
  },
  point: (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]),
  dir: (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2]),
  det3: (m) => m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]),
  /* the inverse transpose of the 3x3 part, for normals */
  normal(m) {
    const d = M4.det3(m) || 1;
    const c = (a, b2, c2, d2) => (a * d2 - b2 * c2) / d;
    return [
      c(m[5], m[6], m[9], m[10]), -c(m[4], m[6], m[8], m[10]), c(m[4], m[5], m[8], m[9]), 0,
      -c(m[1], m[2], m[9], m[10]), c(m[0], m[2], m[8], m[10]), -c(m[0], m[1], m[8], m[9]), 0,
      c(m[1], m[2], m[5], m[6]), -c(m[0], m[2], m[4], m[6]), c(m[0], m[1], m[4], m[5]), 0,
      0, 0, 0, 1,
    ];
  },
};

export class Gltf {
  constructor(bytes) {
    const { json, bin } = readGlbContainer(bytes);
    this.json = json;
    this.bin = bin;
    const req = (json.extensionsRequired || []).filter((e) => !KNOWN_REQUIRED.has(e));
    if (req.length) throw new GltfError(`needs ${req.join(', ')}, which the converter does not read. Export without ${req.some((e) => /draco|meshopt/i.test(e)) ? 'mesh compression' : 'that extension'}`);
    if (!json.asset || !/^2\./.test(String(json.asset.version))) throw new GltfError('is not glTF 2.0');
  }

  bufferView(i) {
    const v = (this.json.bufferViews || [])[i];
    if (!v) throw new GltfError(`names bufferView ${i}, which it does not have`);
    if ((v.buffer || 0) !== 0 || !this.bin) throw new GltfError('keeps its data outside the .glb. Export as glTF Binary with everything embedded');
    const o = v.byteOffset || 0;
    if (o + v.byteLength > this.bin.length) throw new GltfError('has a bufferView past the end of its data');
    return { bytes: this.bin.subarray(o, o + v.byteLength), stride: v.byteStride || 0 };
  }

  /* accessor -> array of arrays (each element's components), normalised ints as 0..1 / -1..1 */
  accessor(i) {
    const a = (this.json.accessors || [])[i];
    if (!a) throw new GltfError(`names accessor ${i}, which it does not have`);
    if (a.sparse) throw new GltfError('uses a sparse accessor: apply shape keys / morph targets before exporting');
    const [csize, getter, maxv] = COMP[a.componentType] || [];
    const n = SIZE[a.type];
    if (!csize || !n) throw new GltfError(`has accessor ${i} of a type the converter does not read`);
    const out = [];
    if (a.bufferView === undefined) { for (let k = 0; k < a.count; k++) out.push(new Array(n).fill(0)); return out; }
    const { bytes, stride } = this.bufferView(a.bufferView);
    const step = stride || csize * n;
    const base = a.byteOffset || 0;
    if (a.count > 0 && base + (a.count - 1) * step + csize * n > bytes.length) throw new GltfError(`has accessor ${i} running past its bufferView`);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let k = 0; k < a.count; k++) {
      const e = [];
      for (let c = 0; c < n; c++) {
        let v = dv[getter](base + k * step + c * csize, true);
        if (a.normalized && maxv) v = Math.max(v / maxv, -1);
        e.push(v);
      }
      out.push(e);
    }
    return out;
  }

  image(i) {
    const img = (this.json.images || [])[i];
    if (!img) throw new GltfError(`names image ${i}, which it does not have`);
    if (img.uri !== undefined) throw new GltfError(`keeps image "${img.name || i}" outside the .glb. Export with images embedded`);
    if (img.mimeType && img.mimeType !== 'image/png') throw new GltfError(`has image "${img.name || i}" as ${img.mimeType}: textures must be PNG`);
    return { name: img.name || `image ${i}`, bytes: this.bufferView(img.bufferView).bytes };
  }

  /* The default scene's nodes with their world matrices: [{ index, node, world }] */
  nodes() {
    const j = this.json;
    const scene = (j.scenes || [])[j.scene || 0];
    const roots = scene ? scene.nodes || [] : (j.nodes || []).map((_, i) => i);
    const out = [];
    const seen = new Set();
    const visit = (i, parent) => {
      if (seen.has(i)) throw new GltfError('has a node that is its own ancestor');
      seen.add(i);
      const n = (j.nodes || [])[i];
      if (!n) throw new GltfError(`names node ${i}, which it does not have`);
      const local = n.matrix ? n.matrix.slice() : M4.trs(n.translation, n.rotation, n.scale);
      const world = M4.mul(parent, local);
      out.push({ index: i, node: n, world });
      for (const c of n.children || []) visit(c, world);
    };
    for (const r of roots) visit(r, M4.identity());
    return out;
  }
}
