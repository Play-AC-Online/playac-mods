// @ts-nocheck: plain JS the frontend imports (svelte-check reads .mjs it imports)
/* rig.mjs - the villager reference rig as a skinned glTF binary.
 *
 * A mod villager's `look.model` is an .acm rigged to the 26-joint villager
 * skeleton, and the engine binds it in ONE pose: the base species' joint table in
 * the first frame of the villagers' idle (the game engine). An author can
 * only hit that pose by starting from a file that is in it, so this writes one:
 *
 *   rigGlb({ rest, parent, mesh?, name?, animations? }) -> Uint8Array (.glb)
 *
 *   rest    26 matrices, 3x4 rows (12 numbers), model units: the engine's bind pose,
 *           as pc_viewer_villager_rig (the /viewer) or the host test hands it over
 *   parent  26 parent indices, -1 for the root
 *   mesh    optional, a body skinned to it: { positions, normals?, uvs?, joints,
 *           triangles: [[a, b, c, material]], materials: [{ name, png?, w?, h?, color? }] }
 *           positions in model units in the bind pose, uvs in texels of their
 *           material's texture (w x h), one joint a vertex
 *   animations  optional, each { name, frames, data, loop? }: data an Int16Array
 *           of frames x 27 x 3, a frame being what the game's keyframe player hands
 *           the draw (pc_viewer_villager_anim): the root's translation in model
 *           units, then each joint's rotation x y z in binary angles (65536 a turn,
 *           applied Rz x Ry x Rx). Written as glTF animations at RIG_FPS, a rotation
 *           channel a joint and a translation channel on the root; a channel that
 *           never changes is one key.
 *
 * The joints are nodes named as the converter matches them (VILLAGER_JOINT_NAMES),
 * each a translation and rotation from its parent, so Blender shows the rig standing
 * and every bone in place; the skin's inverse bind matrices are the same pose's, so
 * the mesh sits on it with no offset. Units are glTF's world units (a model unit is
 * 1/100), which is what the converter multiplies back. No Node or DOM: the /viewer
 * page, export-model.js and the tests all import it. */
import { VILLAGER_JOINT_NAMES } from './villager-joints.mjs';

export const RIG_JOINTS = VILLAGER_JOINT_NAMES.length;
/* A model unit is 1/100 of a glTF (world) unit, the .acm rule. */
export const RIG_UNITS = 100;
/* Animation frames a second: the game steps a villager's animation half a frame
 * a 60 Hz tick (ac_npc_anime.c_inc, frame_speed 0.5). */
export const RIG_FPS = 30;
/* One frame of an animation: the root's translation and 26 rotations, x y z each. */
export const ANIM_ROW = (RIG_JOINTS + 1) * 3;

/* 3x4 rows -> 4x4 column-major (glTF), scaled to glTF units. */
function toGl(m, units = RIG_UNITS) {
  return [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, m[3] / units, m[7] / units, m[11] / units, 1];
}

/* The inverse of a rigid 3x4 (rotation and translation): rows. */
export function invertRigid(m) {
  const r = [[m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]];
  const t = [m[3], m[7], m[11]];
  const o = [];
  for (let i = 0; i < 3; i++) {
    const row = [r[0][i], r[1][i], r[2][i]];
    o.push(...row, -(row[0] * t[0] + row[1] * t[1] + row[2] * t[2]));
  }
  return o;
}

/* a x b, 3x4 rows each. */
export function mul34(a, b) {
  const o = new Array(12);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) {
      o[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
    }
  }
  return o;
}

/* A rotation's quaternion [x, y, z, w] from a 3x4's 3x3 (rows). */
export function quatOf(m) {
  const m00 = m[0], m01 = m[1], m02 = m[2], m10 = m[4], m11 = m[5], m12 = m[6], m20 = m[8], m21 = m[9], m22 = m[10];
  const tr = m00 + m11 + m22;
  let x, y, z, w;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = s / 4; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s; x = s / 4; y = (m01 + m10) / s; z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s; x = (m01 + m10) / s; y = s / 4; z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = s / 4;
  }
  const n = Math.hypot(x, y, z, w) || 1;
  return [x / n, y / n, z / n, w / n];
}

/* The quaternion [x, y, z, w] of Rz x Ry x Rx, binary angles (65536 a turn), the
 * game's joint rotation (the game engine pcvr_local). */
export function angleQuat(rx, ry, rz) {
  const k = Math.PI / 65536; /* half the angle, in radians */
  const sx = Math.sin(rx * k), cx = Math.cos(rx * k);
  const sy = Math.sin(ry * k), cy = Math.cos(ry * k);
  const sz = Math.sin(rz * k), cz = Math.cos(rz * k);
  /* qz * qy * qx */
  return [
    cz * cy * sx - sz * sy * cx,
    cz * sy * cx + sz * cy * sx,
    sz * cy * cx - cz * sy * sx,
    cz * cy * cx + sz * sy * sx,
  ];
}

/* Each joint's transform from its parent (3x4 rows, model units). */
export function localPose(rest, parent) {
  return rest.map((m, j) => (parent[j] < 0 ? m.slice() : mul34(invertRigid(rest[parent[j]]), m)));
}

function check(rest, parent) {
  if (!Array.isArray(rest) || rest.length !== RIG_JOINTS || rest.some((m) => !m || m.length !== 12 || m.some((v) => !Number.isFinite(v)))) {
    throw new Error(`rigGlb: rest must be ${RIG_JOINTS} matrices of 12 numbers`);
  }
  if (!Array.isArray(parent) || parent.length !== RIG_JOINTS || parent[0] !== -1 || parent.some((p, j) => j > 0 && !(p >= 0 && p < j))) {
    throw new Error(`rigGlb: parent must be ${RIG_JOINTS} indices, the root -1 and every other joint after its parent`);
  }
}

export function rigGlb({ rest, parent, mesh = null, name = 'villager-rig', animations = [] }) {
  check(rest, parent);
  checkAnimations(animations);
  const bin = [];
  let binLen = 0;
  const json = {
    asset: { version: '2.0', generator: 'playac-mod rig.mjs' },
    scene: 0,
    scenes: [{ name, nodes: [] }],
    nodes: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
  };
  const view = (bytes, target) => {
    const pad = (4 - (binLen % 4)) % 4;
    if (pad) { bin.push(new Uint8Array(pad)); binLen += pad; }
    const v = { buffer: 0, byteOffset: binLen, byteLength: bytes.length };
    if (target) v.target = target;
    json.bufferViews.push(v);
    bin.push(bytes); binLen += bytes.length;
    return json.bufferViews.length - 1;
  };
  const acc = (flat, type, comp, extra = {}) => {
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    let bytes;
    if (comp === 5126) bytes = new Uint8Array(Float32Array.from(flat).buffer);
    else if (comp === 5121) bytes = Uint8Array.from(flat);
    else if (comp === 5123) bytes = new Uint8Array(Uint16Array.from(flat).buffer);
    else bytes = new Uint8Array(Uint32Array.from(flat).buffer);
    json.accessors.push({ bufferView: view(bytes, extra.target), componentType: comp, count: flat.length / n, type, ...(extra.minmax ? minmax(flat, n) : {}) });
    return json.accessors.length - 1;
  };

  /* The joints: a node each, translation and rotation from the parent. */
  const local = localPose(rest, parent);
  const jointNode = [];
  for (let j = 0; j < RIG_JOINTS; j++) {
    const m = local[j];
    const node = { name: VILLAGER_JOINT_NAMES[j], translation: [m[3] / RIG_UNITS, m[7] / RIG_UNITS, m[11] / RIG_UNITS] };
    const q = quatOf(m);
    if (Math.abs(q[3]) < 1 - 1e-9) node.rotation = q;
    json.nodes.push(node);
    jointNode.push(json.nodes.length - 1);
  }
  for (let j = 1; j < RIG_JOINTS; j++) {
    const p = json.nodes[jointNode[parent[j]]];
    (p.children = p.children || []).push(jointNode[j]);
  }
  json.scenes[0].nodes.push(jointNode[0]);
  const ibm = rest.flatMap((m) => toGl(invertRigid(m)));
  json.skins = [{ name: 'villager', joints: jointNode, skeleton: jointNode[0], inverseBindMatrices: acc(ibm, 'MAT4', 5126) }];

  if (mesh) writeMesh(json, mesh, acc, view);
  if (animations.length) writeAnimations(json, animations, jointNode, view);

  json.buffers.push({ byteLength: binLen });
  const jb = new TextEncoder().encode(JSON.stringify(json));
  const jPad = (4 - (jb.length % 4)) % 4;
  const bPad = (4 - (binLen % 4)) % 4;
  const total = 12 + 8 + jb.length + jPad + 8 + binLen + bPad;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jb.length + jPad, true);
  dv.setUint32(16, 0x4e4f534a, true);
  out.set(jb, 20);
  out.fill(0x20, 20 + jb.length, 20 + jb.length + jPad);
  let o = 20 + jb.length + jPad;
  dv.setUint32(o, binLen + bPad, true);
  dv.setUint32(o + 4, 0x004e4942, true);
  o += 8;
  for (const b of bin) { out.set(b, o); o += b.length; }
  return out;
}

function minmax(flat, n) {
  const min = new Array(n).fill(Infinity), max = new Array(n).fill(-Infinity);
  for (let i = 0; i < flat.length; i++) { const k = i % n; if (flat[i] < min[k]) min[k] = flat[i]; if (flat[i] > max[k]) max[k] = flat[i]; }
  return { min, max };
}

function writeMesh(json, mesh, acc, view) {
  const { positions, normals = null, uvs = null, joints, triangles, materials = [] } = mesh;
  if (!positions || !joints || positions.length !== joints.length) throw new Error('rigGlb: mesh needs positions and one joint a vertex');
  if (joints.some((j) => !(j >= 0 && j < RIG_JOINTS))) throw new Error(`rigGlb: a vertex's joint is not 0..${RIG_JOINTS - 1}`);
  json.materials = [];
  json.images = [];
  json.textures = [];
  json.samplers = [{ magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 }];
  for (const m of materials) {
    const mat = { name: m.name || `material${json.materials.length}`, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } };
    if (m.png) {
      json.images.push({ name: mat.name, mimeType: 'image/png', bufferView: view(m.png) });
      json.textures.push({ source: json.images.length - 1, sampler: 0 });
      mat.pbrMetallicRoughness.baseColorTexture = { index: json.textures.length - 1 };
    } else if (m.color) {
      mat.pbrMetallicRoughness.baseColorFactor = m.color;
    }
    json.materials.push(mat);
  }
  if (!json.images.length) { delete json.images; delete json.textures; delete json.samplers; }
  if (!json.materials.length) delete json.materials;
  /* One primitive a material, each with only the vertices it uses. */
  const byMat = new Map();
  for (const t of triangles) {
    const k = t[3] ?? 0;
    if (!byMat.has(k)) byMat.set(k, []);
    byMat.get(k).push(t);
  }
  const prims = [];
  for (const [k, tris] of [...byMat.entries()].sort((a, b) => a[0] - b[0])) {
    const remap = new Map();
    const P = [], N = [], T = [], J = [], W = [], I = [];
    const m = materials[k] || {};
    for (const t of tris) {
      for (let c = 0; c < 3; c++) {
        const v = t[c];
        if (!(v >= 0 && v < positions.length)) throw new Error('rigGlb: a triangle names a vertex the mesh does not have');
        if (!remap.has(v)) {
          remap.set(v, remap.size);
          P.push(...positions[v].map((x) => x / RIG_UNITS));
          if (normals) {
            const n = normals[v], l = Math.hypot(...n) || 1;
            N.push(n[0] / l, n[1] / l, n[2] / l);
          }
          if (uvs) T.push(uvs[v][0] / (m.w || 1), uvs[v][1] / (m.h || 1));
          J.push(joints[v], 0, 0, 0);
          W.push(1, 0, 0, 0);
        }
        I.push(remap.get(v));
      }
    }
    const attributes = { POSITION: acc(P, 'VEC3', 5126, { minmax: true, target: 34962 }), JOINTS_0: acc(J, 'VEC4', 5121, { target: 34962 }), WEIGHTS_0: acc(W, 'VEC4', 5126, { target: 34962 }) };
    if (normals) attributes.NORMAL = acc(N, 'VEC3', 5126, { target: 34962 });
    if (uvs) attributes.TEXCOORD_0 = acc(T, 'VEC2', 5126, { target: 34962 });
    const prim = { attributes, indices: acc(I, 'SCALAR', remap.size > 65535 ? 5125 : 5123, { target: 34963 }) };
    if (json.materials && materials[k]) prim.material = k;
    prims.push(prim);
  }
  json.meshes = [{ name: mesh.name || 'body', primitives: prims }];
  json.nodes.push({ name: mesh.name || 'body', mesh: 0, skin: 0 });
  json.scenes[0].nodes.push(json.nodes.length - 1);
}

/* ---- the animations ---- */

function checkAnimations(animations) {
  if (!Array.isArray(animations)) throw new Error('rigGlb: animations must be a list');
  const seen = new Set();
  for (const a of animations) {
    if (!a || typeof a.name !== 'string' || !a.name) throw new Error('rigGlb: an animation needs a name');
    if (seen.has(a.name)) throw new Error(`rigGlb: two animations are named "${a.name}"`);
    seen.add(a.name);
    if (!(Number.isInteger(a.frames) && a.frames >= 1) || !a.data || a.data.length !== a.frames * ANIM_ROW) {
      throw new Error(`rigGlb: animation "${a.name}" needs ${ANIM_ROW} values a frame`);
    }
  }
}

/* One animation a clip: a rotation channel on every joint and a translation
 * channel on the root, sampled at every frame, linear. A channel whose value never
 * changes is a single key (the clip still sets it, so a joint the clip holds still
 * is posed by it, never left where the last clip put it). All of a clip's numbers
 * go in one bufferView, one accessor a channel. */
function writeAnimations(json, animations, jointNode, view) {
  json.animations = [];
  let still = -1; /* the one-key time accessor, [0], shared */
  for (const a of animations) {
    const n = a.frames;
    const floats = [];
    const parts = []; /* { offset, count, type, node, path } */
    const push = (values, type, node, path) => {
      parts.push({ offset: floats.length * 4, count: values.length / (type === 'VEC4' ? 4 : 3), type, node, path });
      for (const v of values) floats.push(v);
    };
    /* The root's translation, glTF units. */
    const tr = [];
    for (let f = 0; f < n; f++) for (let k = 0; k < 3; k++) tr.push(a.data[f * ANIM_ROW + k] / RIG_UNITS);
    push(constant(tr, 3) ? tr.slice(0, 3) : tr, 'VEC3', jointNode[0], 'translation');
    for (let j = 0; j < RIG_JOINTS; j++) {
      const q = [];
      let prev = null;
      for (let f = 0; f < n; f++) {
        const o = f * ANIM_ROW + 3 + j * 3;
        let r = angleQuat(a.data[o], a.data[o + 1], a.data[o + 2]);
        /* the same hemisphere as the frame before, so a linear blend takes the short way */
        if (prev && r[0] * prev[0] + r[1] * prev[1] + r[2] * prev[2] + r[3] * prev[3] < 0) r = r.map((x) => -x);
        q.push(...r);
        prev = r;
      }
      push(constant(q, 4) ? q.slice(0, 4) : q, 'VEC4', jointNode[j], 'rotation');
    }
    const times = Array.from({ length: n }, (_, f) => f / RIG_FPS);
    const bytes = new Uint8Array(Float32Array.from([...times, ...floats]).buffer);
    const bv = view(bytes);
    const at = (byteOffset, count, type, extra = {}) => {
      json.accessors.push({ bufferView: bv, byteOffset, componentType: 5126, count, type, ...extra });
      return json.accessors.length - 1;
    };
    const input = at(0, n, 'SCALAR', { min: [0], max: [times[n - 1]] });
    if (still < 0 && parts.some((p) => p.count === 1)) {
      json.accessors.push({ bufferView: view(new Uint8Array(new Float32Array([0]).buffer)), componentType: 5126, count: 1, type: 'SCALAR', min: [0], max: [0] });
      still = json.accessors.length - 1;
    }
    const samplers = [], channels = [];
    for (const p of parts) {
      samplers.push({ input: p.count === 1 ? still : input, output: at(n * 4 + p.offset, p.count, p.type), interpolation: 'LINEAR' });
      channels.push({ sampler: samplers.length - 1, target: { node: p.node, path: p.path } });
    }
    json.animations.push({ name: a.name, channels, samplers, extras: { frames: n, fps: RIG_FPS, loop: !!a.loop } });
  }
}

/* Every frame of a flat list of size-k values equal to the first? */
function constant(flat, k) {
  for (let i = k; i < flat.length; i++) if (Math.abs(flat[i] - flat[i % k]) > 1e-7) return false;
  return true;
}

/* An animation's name, readable and safe in Blender: the /viewer's label
 * ("Walk happy", "Go!", "4 beats e") as "walk_happy", "go", "4_beats_e". */
export function animName(label) {
  return String(label).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'animation';
}

/* The header pc_viewer_villager_anim returns, read out of the engine's memory.
 * heap as readEngineRig's, plus i16 (HEAP16) -> { seq, frames, start, loop, data
 * (a copy, frames x ANIM_ROW), talkParts (27 numbers: 2 where talking plays the
 * mouth over the clip) }. */
export function readEngineAnim(heap, ptr) {
  const u = (i) => heap.u32[(ptr >> 2) + i];
  if (!ptr || u(0) !== 1 || u(3) !== RIG_JOINTS) throw new Error('the engine has no villager animation here');
  const frames = u(2), at = u(4);
  const data = Int16Array.from(heap.i16.subarray(at >> 1, (at >> 1) + frames * ANIM_ROW));
  const start = new Float32Array(new Uint32Array([u(5)]).buffer)[0];
  const tp = u(7);
  const talkParts = Array.from({ length: RIG_JOINTS + 1 }, (_, k) => (tp ? (heap.u8[tp + k] << 24) >> 24 : 0));
  return { seq: u(1), frames, start, loop: u(6) === 1, data, talkParts };
}

/* What a talking villager plays: `main` with the mouth's joints from `mouth`
 * (the KUTIPAKU clip), where talkParts says 2, as the game's three-clip combine
 * does (cKF_SkeletonInfo_R_T_combine_play). As long as `main`; the mouth loops at
 * its own length (a looped clip's last frame is its first). */
export function talkAnimation(main, mouth, talkParts, name) {
  const data = Int16Array.from(main.data);
  const loop = mouth.frames > 1 ? mouth.frames - 1 : 1;
  for (let f = 0; f < main.frames; f++) {
    const m = (f % loop) * ANIM_ROW;
    for (let k = 0; k <= RIG_JOINTS; k++) {
      if (talkParts[k] !== 2) continue;
      for (let c = 0; c < 3; c++) data[f * ANIM_ROW + k * 3 + c] = mouth.data[m + k * 3 + c];
    }
  }
  return { name, frames: main.frames, data, loop: main.loop };
}

/* Every animation for a rig: list is the /viewer's (VIEWER_NPC_ANIMS: { seq, name,
 * tok }), sample(seq) the engine's sampled clip or null. Each clip is named for its
 * label; then "talk" and "talk_2", the idle with each mouth clip on, which is what a
 * villager plays when it talks standing still (the game's TALK1 is the idle). */
export function villagerAnimations(list, sample) {
  const out = [];
  const byTok = new Map();
  for (const a of list) {
    const s = sample(a.seq);
    if (!s) continue;
    let name = animName(a.name);
    while (out.some((o) => o.name === name)) name += '_';
    out.push({ name, frames: s.frames, data: s.data, loop: s.loop });
    byTok.set(a.tok, s);
  }
  const idle = byTok.get('aNPC_ANIM_WAIT1');
  for (const [tok, name] of [['aNPC_ANIM_KUTIPAKU1', 'talk'], ['aNPC_ANIM_KUTIPAKU2', 'talk_2']]) {
    const mouth = byTok.get(tok);
    if (idle && mouth && !out.some((o) => o.name === name)) out.push(talkAnimation(idle, mouth, mouth.talkParts, name));
  }
  return out;
}

/* ---- the /viewer's readback, decoded ---- */

/* RGB5A3 -> [r, g, b, a] (GX). */
export function rgb5a3(v) {
  if (v & 0x8000) {
    const c = (x) => ((x << 3) | (x >> 2)) & 255;
    return [c((v >> 10) & 31), c((v >> 5) & 31), c(v & 31), 255];
  }
  const c4 = (x) => (x << 4) | x;
  return [c4((v >> 8) & 15), c4((v >> 4) & 15), c4(v & 15), ((v >> 12) & 7) * 36];
}

/* A GX CI4 texture (8x8 tiles, high nibble first) through 16 RGB5A3 colours ->
 * RGBA8 rows, top row first. */
export function ci4ToRgba(texels, w, h, palette) {
  const pal = Array.from({ length: 16 }, (_, i) => rgb5a3(palette[i] || 0));
  const out = new Uint8Array(w * h * 4);
  let o = 0;
  for (let by = 0; by < h; by += 8) {
    for (let bx = 0; bx < w; bx += 8) {
      for (let y = by; y < by + 8; y++) {
        for (let x = bx; x < bx + 8; x += 2) {
          const v = texels[o++];
          if (y < h && x < w) out.set(pal[v >> 4], (y * w + x) * 4);
          if (y < h && x + 1 < w) out.set(pal[v & 15], (y * w + x + 1) * 4);
        }
      }
    }
  }
  return out;
}

/* The header pc_viewer_villager_rig returns, read out of the engine's memory.
 * heap: { u8: HEAPU8, u32: HEAPU32, f32: HEAPF32 }; ptr the header's address.
 * -> { rest, parent, scale, skipped, mesh } with the mesh's textures as raw
 * { image, w, h, palette, kind } for the caller to make PNGs of. */
export function readEngineRig(heap, ptr) {
  const u = (i) => heap.u32[(ptr >> 2) + i];
  if (!ptr || u(0) !== 1 || u(1) !== RIG_JOINTS) throw new Error('the engine has no villager rig for this model');
  const restAt = u(2) >> 2, parentAt = u(3) >> 2;
  const rest = [];
  for (let j = 0; j < RIG_JOINTS; j++) rest.push(Array.from(heap.f32.subarray(restAt + j * 12, restAt + j * 12 + 12)));
  const parent = Array.from({ length: RIG_JOINTS }, (_, j) => heap.u32[parentAt + j] | 0);
  const nv = u(4), vAt = u(5) >> 2, nt = u(6), tAt = u(7) >> 2, nm = u(8), mAt = u(9) >> 2;
  const positions = [], normals = [], uvs = [], joints = [];
  for (let i = 0; i < nv; i++) {
    const f = heap.f32.subarray(vAt + i * 10, vAt + i * 10 + 10);
    positions.push([f[0], f[1], f[2]]); normals.push([f[3], f[4], f[5]]); uvs.push([f[6], f[7]]); joints.push(f[8] | 0);
  }
  const triangles = [];
  for (let i = 0; i < nt; i++) triangles.push(Array.from(heap.u32.subarray(tAt + i * 4, tAt + i * 4 + 4)));
  const textures = [];
  for (let i = 0; i < nm; i++) {
    const [image, w, h, palette, kind] = heap.u32.subarray(mAt + i * 5, mAt + i * 5 + 5);
    textures.push({ image, w, h, palette, kind });
  }
  const scale = new Float32Array(new Uint32Array([u(11)]).buffer)[0];
  return { rest, parent, scale, skipped: u(10), mesh: { positions, normals, uvs, joints, triangles }, textures };
}

const KIND = ['body', 'eyes', 'mouth', 'clothes', 'texture'];

/* readEngineRig's textures -> rigGlb materials. png(w, h, rgba) encodes; the
 * texels and palette are read from heap (palette in host order, as the asset
 * loader left it). The clothes are the villager's outfit, not the body: grey. */
export function engineMaterials(heap, textures, png) {
  return textures.map((t, i) => {
    const name = `${KIND[t.kind] || 'texture'}${i}`;
    if (!t.image || !t.palette) return { name, color: [0.75, 0.75, 0.75, 1], w: t.w, h: t.h };
    const texels = heap.u8.subarray(t.image, t.image + (t.w * t.h) / 2);
    const palette = Array.from({ length: 16 }, (_, k) => heap.u8[t.palette + k * 2] | (heap.u8[t.palette + k * 2 + 1] << 8));
    const W = pow2Side(t.w), H = pow2Side(t.h);
    const rgba = resampleRgba(ci4ToRgba(texels, t.w, t.h, palette), t.w, t.h, W, H);
    /* w and h stay the source's: rigGlb divides the texel uvs by them, so the
     * uvs land on the same spots of the resampled picture. */
    return { name, png: png(W, H, rgba), w: t.w, h: t.h };
  });
}

/* A model texture is a power of two from 8 to 128 a side (convert.mjs), and a
 * few villagers' own are not (Wart Jr's body is 32x40): the guide picture is
 * stretched to the nearest such side, so the rig a modder saves converts
 * unchanged. */
export function pow2Side(n) {
  let s = 8;
  while (s < 128 && s < n) s *= 2;
  return s;
}

/* Nearest-texel resample of an RGBA picture, w x h to W x H. */
export function resampleRgba(rgba, w, h, W, H) {
  if (w === W && h === H) return rgba;
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const sy = Math.min(h - 1, Math.floor(((y + 0.5) * h) / H));
    for (let x = 0; x < W; x++) {
      const sx = Math.min(w - 1, Math.floor(((x + 0.5) * w) / W));
      const si = (sy * w + sx) * 4, di = (y * W + x) * 4;
      out[di] = rgba[si]; out[di + 1] = rgba[si + 1]; out[di + 2] = rgba[si + 2]; out[di + 3] = rgba[si + 3];
    }
  }
  return out;
}
