#!/usr/bin/env node
/* example-rigged-villager.mjs - writes Sprocket's model, a villager whose look
 * is a model of its own rather than pictures over the species' body:
 *
 *   playac-example-sprocket/source/sprocket.glb   a tin wind-up cat, skinned to the
 *       villager skeleton (the repository keeps look/sprocket.acm, converted from it)
 *
 * The example is a repository of its own, cloned beside playac-mods or in
 * the folder EXAMPLE_REPOS names.
 *
 * A villager's model is a set of rigid parts, each on one bone of the 26-bone
 * skeleton every species shares, modelled in the pose the game binds it in: the
 * species standing in the first frame of the villagers' idle. In Blender you get
 * that pose from the model viewer's "Save rig" (MAKING-A-MOD.md, "A villager's
 * model"); this script computes it for the cat from the same numbers the game
 * does, so the example can be made again byte for byte without anyone's disc:
 *
 *   - the cat's joint table (each bone's offset from its parent and how many
 *     children it has), from the decompiled game's cat model;
 *   - the idle's first frame (the root's height and each bone's turn, in tenths
 *     of a degree), from the decompiled game's npc_1_wait1 animation.
 *
 * Every part is a box placed by hand in that pose: nothing here comes from the
 * game's meshes or pictures. Units are glTF's: 1 = one world unit, a tile is 40.
 *
 *   node tools/example-rigged-villager.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* ---- the bind pose ---- */

/* The bones, in the order of the game's joint table. */
const NAMES = ['root', 'base', 'Lleg', 'Lfoot1', 'Lfoot2', 'Lfoot3', 'Rleg', 'Rfoot1', 'Rfoot2', 'Rfoot3',
  'tail_root', 'tail1', 'tail2', 'chest', 'Lshoulder', 'Larm1', 'Larm2', 'Rshoulder', 'Rarm1', 'Rarm2',
  'hand', 'neck', 'mouth_root', 'mouth', 'head', 'head_end'];
/* The cat's joint table: [children, x, y, z], model units (100 to a world unit). */
const CAT = [[1, 0, 1000, 0], [4, 0, 0, 0], [1, 0, -250, 0], [1, 0, 0, 0], [1, 500, 0, 0], [0, 400, 0, 0],
  [1, 0, 250, 0], [1, 0, 0, 0], [1, 500, 0, 0], [0, 400, 0, 0], [1, 75, 0, -475], [1, 0, 0, 0], [0, 650, 0, 0],
  [3, 325, 0, 0], [1, 425, -450, 0], [1, 0, 0, 0], [0, 350, 0, 0], [1, 425, 450, 0], [1, 0, 0, 0], [1, 350, 0, 0],
  [0, 350, 0, 0], [2, 675, 0, 0], [1, 500, 0, 600], [0, 0, 0, 0], [1, 0, 0, 0], [0, 1200, 0, 0]];
/* The idle's first frame: the root's offset, then each bone's turn about x, y, z
 * in tenths of a degree, applied z, then y, then x. */
const ROOT_AT = [0, 1000, 0];
const TURN = [[0, 0, 900], [0, 0, 0], [0, 0, 1800], [-175, -100, 25], [0, 200, 0], [0, -100, 0], [0, 0, 1800],
  [175, -100, -25], [0, 200, 0], [0, -100, 0], [0, 900, 0], [0, 60, 0], [0, 82, 0], [0, 2, 0], [0, 0, -900],
  [0, 58, -564], [0, -57, 0], [0, 0, 900], [0, 58, 564], [0, -57, 0], [0, 0, 0], [0, 0, 0], [0, -900, 0], [0, 0, 0],
  [0, 0, 0], [0, 0, -900]];

/* 3x4 matrices, rows */
const mul = (a, b) => [0, 1, 2].flatMap((i) => [0, 1, 2, 3].map((j) => a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0)));
function local(t, [rx, ry, rz]) {
  /* as the game turns them: a tenth of a degree, to its 16-bit angle */
  const ang = (v) => { const d = v * 0.1, m = d - Math.trunc(d / 360) * 360; return ((Math.trunc(m * 65536 / 360) << 16) >> 16) * Math.PI / 32768; };
  const [x, y, z] = [ang(rx), ang(ry), ang(rz)];
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, t[0],
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, t[1],
    -sy, cy * sx, cy * cx, t[2]];
}
const parent = [], rest = [];
{
  const stack = [], left = [];
  CAT.forEach(([child, ...t], j) => {
    while (stack.length && left[stack.at(-1)] === 0) stack.pop();
    const p = stack.length ? stack.at(-1) : -1;
    if (p >= 0) left[p]--;
    const m = local(j === 0 ? ROOT_AT : t, TURN[j]);
    rest.push(p < 0 ? m : mul(rest[p], m));
    parent.push(p);
    left[j] = child;
    if (child) stack.push(j);
  });
}
/* Where each bone starts, in world units. */
const at = (j) => [rest[j][3] / 100, rest[j][7] / 100, rest[j][11] / 100];

/* ---- the parts ---- */

/* sRGB colour -> glTF's linear base colour */
const lin = (hex) => [0, 2, 4].map((k) => { const c = parseInt(hex.slice(1 + k, 3 + k), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).concat(1);
const MATERIALS = [
  ['tin', '#3aa6a0'], ['cream', '#f3e6c4'], ['brass', '#e0b040'], ['ink', '#2a2630'], ['rose', '#e98a9a'], ['collar', '#d2493f'],
].map(([name, hex]) => ({ name, pbrMetallicRoughness: { baseColorFactor: lin(hex), metallicFactor: 0, roughnessFactor: 1 } }));
const M = Object.fromEntries(MATERIALS.map((m, i) => [m.name, i]));

const parts = []; /* { joint, material, corners: 8 points, (ix, iy, iz) order } */

/* A box between corners lo and hi, axis-aligned. */
function box(joint, material, lo, hi) {
  const c = [];
  for (let i = 0; i < 8; i++) c.push([i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]);
  parts.push({ joint, material, c });
}
/* A box narrowing upward: its top rectangle lo2..hi2 at height hi[1]. */
function frustum(joint, material, lo, hi, lo2, hi2) {
  const c = [];
  for (let i = 0; i < 8; i++) {
    const top = i & 2;
    c.push([(i & 1 ? (top ? hi2 : hi) : (top ? lo2 : lo))[0], top ? hi[1] : lo[1], (i & 4 ? (top ? hi2 : hi) : (top ? lo2 : lo))[2]]);
  }
  parts.push({ joint, material, c });
}
/* A square beam from a to b, r either side of the line. */
function beam(joint, material, a, b, r) {
  const u = b.map((v, k) => v - a[k]);
  const L = Math.hypot(...u);
  const ux = u.map((v) => v / L);
  const hint = Math.abs(ux[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  let v = cross(hint, ux); const lv = Math.hypot(...v); v = v.map((x) => x / lv);
  const w = cross(ux, v);
  const c = [];
  /* local x along the beam, y along v, z along w: a right-handed frame */
  for (let i = 0; i < 8; i++) {
    const s = i & 1 ? L : 0, ty = i & 2 ? r : -r, tz = i & 4 ? r : -r;
    c.push([0, 1, 2].map((k) => a[k] + ux[k] * s + v[k] * ty + w[k] * tz));
  }
  parts.push({ joint, material, c });
}

const J = Object.fromEntries(NAMES.map((n, i) => [n, i]));

/* hips and body: a tin can with a cream belly plate */
box(J.base, M.tin, [-3.3, 8.6, -2.6], [3.3, 13.4, 2.6]);
box(J.chest, M.tin, [-3.6, 13.0, -2.8], [3.6, 19.4, 2.8]);
box(J.chest, M.cream, [-2.3, 13.6, 2.8], [2.3, 18.4, 3.0]);
box(J.chest, M.collar, [-3.8, 19.0, -3.0], [3.8, 19.8, 3.0]);
/* the wind-up key on the back */
box(J.chest, M.brass, [-0.3, 16.2, -4.2], [0.3, 16.8, -2.8]);
box(J.chest, M.brass, [-1.7, 15.5, -4.5], [1.7, 17.5, -4.1]);
/* the head: a big tin box (a villager's head is half its height), a cream face,
 * ink eyes, a rose nose, a mouth line, ears */
box(J.head, M.tin, [-8.6, 19.6, -7.2], [8.6, 40.6, 7.2]);
box(J.head, M.cream, [-7.0, 21.4, 7.2], [7.0, 35.0, 7.4]);
box(J.head, M.ink, [-4.6, 29.6, 7.4], [-2.4, 33.0, 7.6]);
box(J.head, M.ink, [2.4, 29.6, 7.4], [4.6, 33.0, 7.6]);
box(J.head, M.rose, [-0.9, 27.0, 7.4], [0.9, 28.4, 8.0]);
box(J.head, M.ink, [-2.2, 24.6, 7.4], [2.2, 25.1, 7.5]);
frustum(J.head, M.tin, [3.6, 40.6, -2.2], [8.2, 46.4, 2.2], [5.6, 0, -0.6], [6.6, 0, 0.6]);
frustum(J.head, M.tin, [-8.2, 40.6, -2.2], [-3.6, 46.4, 2.2], [-6.6, 0, -0.6], [-5.6, 0, 0.6]);
/* arms down at the sides, brass paws */
for (const [up, low, paw] of [[J.Larm1, J.Larm2, J.Larm2], [J.Rarm1, J.Rarm2, J.Rarm2]]) {
  const a = at(up), b = at(low);
  const end = b.map((v, k) => v + (b[k] - a[k]) * (350 / 350));
  beam(up, M.tin, a, b, 1.0);
  beam(low, M.tin, b, end, 0.95);
  box(paw, M.brass, end.map((v) => v - 1.3), end.map((v) => v + 1.3));
}
/* legs and big brass feet pointing forward (+z) */
for (const [thigh, shin, foot] of [[J.Lfoot1, J.Lfoot2, J.Lfoot3], [J.Rfoot1, J.Rfoot2, J.Rfoot3]]) {
  const hip = at(thigh), knee = at(shin), ankle = at(foot);
  beam(thigh, M.tin, hip, knee, 1.2);
  beam(shin, M.tin, knee, ankle, 1.1);
  box(foot, M.brass, [ankle[0] - 1.4, 0, -0.8], [ankle[0] + 1.4, 1.5, 3.4]);
}
/* a tail that curls up, a brass bolt at its tip */
{
  const a = at(J.tail1), b = at(J.tail2), tip = [0, 15.0, -13.4];
  beam(J.tail1, M.tin, a, b, 0.6);
  beam(J.tail2, M.tin, b, tip, 0.55);
  box(J.tail2, M.brass, tip.map((v) => v - 0.9), tip.map((v) => v + 0.9));
}

/* ---- the skinned glTF ---- */

/* The six faces of a part, by corner index (bit 0 x, bit 1 y, bit 2 z), wound
 * counter-clockwise seen from outside. */
const FACES = [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]];

function skinnedGlb() {
  const bin = [];
  let len = 0;
  const json = { asset: { version: '2.0', generator: 'playac-mods tools/example-rigged-villager.mjs' }, scene: 0, scenes: [{ nodes: [] }],
    nodes: [], meshes: [], skins: [], materials: MATERIALS, accessors: [], bufferViews: [], buffers: [] };
  const view = (bytes) => {
    const pad = (4 - (len % 4)) % 4;
    if (pad) { bin.push(Buffer.alloc(pad)); len += pad; }
    json.bufferViews.push({ buffer: 0, byteOffset: len, byteLength: bytes.length });
    bin.push(bytes); len += bytes.length;
    return json.bufferViews.length - 1;
  };
  const acc = (flat, type, comp, n) => {
    const bytes = comp === 5126 ? Buffer.from(Float32Array.from(flat).buffer) : comp === 5121 ? Buffer.from(Uint8Array.from(flat)) : Buffer.from(Uint16Array.from(flat).buffer);
    const a = { bufferView: view(bytes), componentType: comp, count: flat.length / n, type };
    if (type === 'VEC3') {
      a.min = [0, 1, 2].map((k) => Math.min(...flat.filter((_, i) => i % 3 === k)));
      a.max = [0, 1, 2].map((k) => Math.max(...flat.filter((_, i) => i % 3 === k)));
    }
    json.accessors.push(a);
    return json.accessors.length - 1;
  };
  /* bones: each a node offset and turned from its parent, in world units */
  const inv = (m) => {
    const o = [];
    for (let i = 0; i < 3; i++) { const r = [m[i], m[4 + i], m[8 + i]]; o.push(...r, -(r[0] * m[3] + r[1] * m[7] + r[2] * m[11])); }
    return o;
  };
  const quat = (m) => {
    const [a, b, c, d, e, f, g, h, k] = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
    const tr = a + e + k;
    let q;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(h - f) / s, (c - g) / s, (d - b) / s, s / 4]; }
    else if (a > e && a > k) { const s = Math.sqrt(1 + a - e - k) * 2; q = [s / 4, (b + d) / s, (c + g) / s, (h - f) / s]; }
    else if (e > k) { const s = Math.sqrt(1 + e - a - k) * 2; q = [(b + d) / s, s / 4, (f + h) / s, (c - g) / s]; }
    else { const s = Math.sqrt(1 + k - a - e) * 2; q = [(c + g) / s, (f + h) / s, s / 4, (d - b) / s]; }
    const n = Math.hypot(...q);
    return q.map((v) => Math.round((v / n) * 1e6) / 1e6);
  };
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  NAMES.forEach((name, j) => {
    const l = parent[j] < 0 ? rest[j] : mul(inv(rest[parent[j]]), rest[j]);
    const node = { name, translation: [l[3], l[7], l[11]].map((v) => r6(v / 100)) };
    const q = quat(l);
    if (Math.abs(q[3]) < 1) node.rotation = q;
    json.nodes.push(node);
  });
  NAMES.forEach((_, j) => { if (parent[j] >= 0) (json.nodes[parent[j]].children ||= []).push(j); });
  json.scenes[0].nodes.push(0);
  const ibm = rest.flatMap((m) => { const i = inv(m); return [i[0], i[4], i[8], 0, i[1], i[5], i[9], 0, i[2], i[6], i[10], 0, i[3] / 100, i[7] / 100, i[11] / 100, 1].map(r6); });
  json.skins.push({ name: 'villager', joints: NAMES.map((_, j) => j), skeleton: 0, inverseBindMatrices: acc(ibm, 'MAT4', 5126, 16) });
  /* the body: one primitive a material, flat faces (the converter lights each face by its winding) */
  const primitives = MATERIALS.map((_, mi) => {
    const P = [], Jn = [], W = [], I = [];
    for (const p of parts.filter((x) => x.material === mi)) {
      for (const f of FACES) {
        const b = P.length / 3;
        for (const k of f) { P.push(...p.c[k].map(r6)); Jn.push(p.joint, 0, 0, 0); W.push(1, 0, 0, 0); }
        I.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    return { attributes: { POSITION: acc(P, 'VEC3', 5126, 3), JOINTS_0: acc(Jn, 'VEC4', 5121, 4), WEIGHTS_0: acc(W, 'VEC4', 5126, 4) },
      indices: acc(I, 'SCALAR', 5123, 1), material: mi };
  });
  json.meshes.push({ name: 'sprocket', primitives });
  json.nodes.push({ name: 'sprocket', mesh: 0, skin: 0 });
  json.scenes[0].nodes.push(json.nodes.length - 1);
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

const out = path.join(process.env.EXAMPLE_REPOS || path.join(ROOT, '..'), 'playac-example-sprocket', 'source', 'sprocket.glb');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, skinnedGlb());
console.log(`wrote ${out}: ${parts.length} parts, ${parts.length * 12} triangles`);
