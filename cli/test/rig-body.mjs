/* rig-body.mjs - a test body for the reference rig: on each joint asked
 * for, a box in the joint's own space (x 40..120, y and z -30..30, model units),
 * placed in the bind pose by that joint's rest matrix. Bound by the engine, every
 * vertex must land back on those numbers (pc/tests/test_pc_villager_rig.c --bind). */
import { box } from './glb.mjs';

export const BOX_JOINTS = [1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15, 16, 18, 19, 20, 23, 24];

const apply = (m, p) => [0, 1, 2].map((r) => m[r * 4] * p[0] + m[r * 4 + 1] * p[1] + m[r * 4 + 2] * p[2] + m[r * 4 + 3]);
const turn = (m, p) => [0, 1, 2].map((r) => m[r * 4] * p[0] + m[r * 4 + 1] * p[1] + m[r * 4 + 2] * p[2]);
const FACE_NORMALS = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];

export function boxBody(rest, joints = BOX_JOINTS) {
  const positions = [], normals = [], joint = [], triangles = [];
  for (const j of joints) {
    const b = box([40, -30, -30], [120, 30, 30], 0);
    const base = positions.length;
    for (let i = 0; i < b.pos.length; i++) {
      positions.push(apply(rest[j], b.pos[i]));
      normals.push(turn(rest[j], FACE_NORMALS[Math.floor(i / 4)]));
      joint.push(j);
    }
    for (let t = 0; t < b.idx.length; t += 3) triangles.push([base + b.idx[t], base + b.idx[t + 1], base + b.idx[t + 2], 0]);
  }
  return { positions, normals, joints: joint, triangles, materials: [{ name: 'test', color: [0.8, 0.5, 0.3, 1] }] };
}
