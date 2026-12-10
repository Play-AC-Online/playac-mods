#!/usr/bin/env node
/* test-building.mjs [out.glb] - a small custom building as a .glb, the mesh pipeline's
 * test asset.
 *
 * A cottage about 2.5 tiles wide: plank walls, a shingle roof (double-sided, so its
 * eaves read from below), a door, two lit windows, a stone doorstep, all painted
 * here, and a chimney sampling Able's wall by disc symbol, so one build exercises
 * own CI4 textures, an unlit material, a double-sided one and a disc texture.
 * Every number and pixel is ours. glTF units are world units (40 a tile).
 *
 *   node cli/test/test-building.mjs /tmp/cottage.glb
 *   then convert (glbToAcm in lib/convert.mjs, or pack) and look at it with
 *   the game's source */
import fs from 'node:fs';
import { glb, png, image } from './glb.mjs';

/* ---- textures (ours) ---- */
const planks = image(32, 32, (x, y) => {
  const row = y >> 3, seam = (y & 7) === 7 || ((x + row * 11) & 31) === 0;
  if (seam) return [92, 58, 36, 255];
  const shade = [[196, 146, 96], [184, 134, 86], [206, 158, 104], [176, 128, 82]][(row + ((x + row * 11) >> 5)) & 3];
  return [...shade.map((c) => c - ((x * 7 + y * 3) % 3) * 6), 255];
});
const shingles = image(32, 32, (x, y) => {
  const row = y >> 3, off = row & 1 ? 4 : 0;
  if ((y & 7) === 7 || ((x + off) & 7) === 0) return [110, 30, 34, 255];
  return (y & 7) < 2 ? [214, 84, 74, 255] : [188, 60, 56, 255];
});
const door = image(32, 64, (x, y) => {
  if (x < 2 || x > 29 || y < 2) return [70, 44, 30, 255];
  if (x >= 23 && x <= 26 && y >= 30 && y <= 33) return [236, 200, 90, 255];
  return (x & 7) === 0 ? [96, 60, 40, 255] : [132, 84, 54, 255];
});
const stone = image(16, 16, (x, y) => (((x & 7) === 0 || (y & 7) === 0) ? [96, 96, 104, 255] : [150, 150, 160, 255]));

/* ---- geometry ---- */
const MAT = { planks: 0, shingles: 1, door: 2, stone: 3, glass: 4, chimney: 5 };
const prims = Object.values(MAT).map((m) => ({ pos: [], uv: [], idx: [], material: m }));
const CENTRE = [0, 30, 0];

/* A planar polygon, turned to face away from CENTRE; uv(p) gives each corner's UV. */
function face(mat, pts, uv) {
  const [a, b, c] = pts;
  const e1 = b.map((v, k) => v - a[k]), e2 = c.map((v, k) => v - a[k]);
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const mid = pts.reduce((s, p) => s.map((v, k) => v + p[k] / pts.length), [0, 0, 0]);
  const out = mid.map((v, k) => v - CENTRE[k]);
  const p = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [...pts].reverse() : pts;
  const pr = prims[mat];
  const base = pr.pos.length;
  for (const q of p) { pr.pos.push(q); pr.uv.push(uv(q)); }
  for (let i = 1; i + 1 < p.length; i++) pr.idx.push(base, base + i, base + i + 1);
}
const wallUv = (axis) => (p) => [p[axis] / 20, (55 - p[1]) / 20];
const box = (mat, [x0, y0, z0], [x1, y1, z1], uv) => {
  const c = CENTRE.slice();
  CENTRE.splice(0, 3, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  face(mat, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], uv(0));
  face(mat, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], uv(0));
  face(mat, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], uv(2));
  face(mat, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], uv(2));
  face(mat, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], (p) => [p[0] / 16, p[2] / 16]);
  CENTRE.splice(0, 3, ...c);
};

const W = 50, D = 40, H = 55, R = 85;
face(MAT.planks, [[-W, 0, D], [W, 0, D], [W, H, D], [-W, H, D]], wallUv(0));
face(MAT.planks, [[-W, 0, -D], [W, 0, -D], [W, H, -D], [-W, H, -D]], wallUv(0));
face(MAT.planks, [[W, 0, -D], [W, 0, D], [W, H, D], [W, H, -D]], wallUv(2));
face(MAT.planks, [[-W, 0, -D], [-W, 0, D], [-W, H, D], [-W, H, -D]], wallUv(2));
face(MAT.planks, [[W, H, -D], [W, H, D], [W, R, 0]], wallUv(2));
face(MAT.planks, [[-W, H, -D], [-W, H, D], [-W, R, 0]], wallUv(2));
/* the roof: two planes past the walls by 8 on every side */
const E = 8, eaveY = H - (R - H) * (E / D);
const roofUv = (p) => [p[0] / 24, Math.hypot(p[1] - R, p[2]) / 16];
face(MAT.shingles, [[-W - E, eaveY, D + E], [W + E, eaveY, D + E], [W + E, R, 0], [-W - E, R, 0]], roofUv);
face(MAT.shingles, [[-W - E, eaveY, -D - E], [W + E, eaveY, -D - E], [W + E, R, 0], [-W - E, R, 0]], roofUv);
/* door and windows stand a hair proud of the south wall */
face(MAT.door, [[-12, 0, D + 0.6], [12, 0, D + 0.6], [12, 34, D + 0.6], [-12, 34, D + 0.6]], (p) => [(p[0] + 12) / 24, (34 - p[1]) / 34]);
for (const cx of [-32, 32]) face(MAT.glass, [[cx - 8, 20, D + 0.6], [cx + 8, 20, D + 0.6], [cx + 8, 36, D + 0.6], [cx - 8, 36, D + 0.6]], () => [0, 0]);
box(MAT.stone, [-16, 0, D], [16, 3, D + 10], (axis) => (p) => [p[axis] / 16, p[1] / 16]);
box(MAT.chimney, [22, 60, -18], [34, 100, -6], (axis) => (p) => [p[axis] / 24, (100 - p[1]) / 24]);

const out = process.argv[2] || 'cottage.glb';
const bytes = glb({
  meshes: [{ name: 'cottage', prims }],
  materials: [
    { name: 'planks', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } },
    { name: 'shingles', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 1 } } },
    { name: 'door', pbrMetallicRoughness: { baseColorTexture: { index: 2 } } },
    { name: 'stone', pbrMetallicRoughness: { baseColorTexture: { index: 3 } } },
    { name: 'glass', pbrMetallicRoughness: { baseColorFactor: [1, 0.68, 0.19, 1] }, extensions: { KHR_materials_unlit: {} } },
    { name: 'disc:obj_s_tailor_1_tex_txt' },
  ],
  images: [planks, shingles, door, stone].map((i) => png(i.w, i.h, i.rgba)),
});
fs.writeFileSync(out, bytes);
console.log(`wrote ${out}: ${prims.reduce((s, p) => s + p.idx.length / 3, 0)} triangles`);
