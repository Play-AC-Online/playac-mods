/* rig.test.mjs - the villager reference rig writer (lib/rig.mjs).
 *
 * What an author gets from the /viewer must convert back to the bind pose the
 * engine computes. The real pose is pinned in C (pc/tests/test_pc_villager_rig.c,
 * the game's build runs the whole chain); here a made-up pose with turns in
 * every joint checks the writer and the converter agree on any pose at all. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAcm, VILLAGER_JOINT_NAMES } from '../lib/acm.mjs';
import { glbToAcm } from '../lib/convert.mjs';
import { Gltf } from '../lib/gltf.mjs';
import {
  rigGlb, ci4ToRgba, engineMaterials, pow2Side, localPose, mul34, invertRigid, quatOf, RIG_JOINTS,
  angleQuat, animName, readEngineAnim, talkAnimation, villagerAnimations, ANIM_ROW, RIG_FPS,
} from '../lib/rig.mjs';
import { boxBody } from './rig-body.mjs';

/* The 26-joint tree (child counts of every species' table). */
const PARENT = [-1, 0, 1, 2, 3, 4, 1, 6, 7, 8, 1, 10, 11, 1, 13, 14, 15, 13, 17, 18, 19, 13, 21, 22, 21, 24];

function rot(ax, ay, az) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  /* Rz Ry Rx, the game's order */
  return [
    cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
    -sy, cy * sx, cy * cx,
  ];
}

/* A pose with a different turn and offset on every joint. */
function madeUpRest() {
  const rest = [];
  for (let j = 0; j < RIG_JOINTS; j++) {
    const r = rot(0.1 * j, -0.07 * j, 0.13 * (j % 5));
    const local = [r[0], r[1], r[2], 30 * (j % 4), r[3], r[4], r[5], 100 + 10 * j, r[6], r[7], r[8], -20 * (j % 3)];
    rest.push(PARENT[j] < 0 ? local : mul34(rest[PARENT[j]], local));
  }
  return rest;
}

const close = (a, b, eps) => a.every((v, i) => Math.abs(v - b[i]) <= eps);

test('the joints are named for the converter, and posed: each node world matrix is the rest pose', () => {
  const rest = madeUpRest();
  const g = new Gltf(rigGlb({ rest, parent: PARENT, mesh: boxBody(rest) }));
  const byName = new Map(g.nodes().map((n) => [n.node.name, n.world]));
  for (let j = 0; j < RIG_JOINTS; j++) {
    const w = byName.get(VILLAGER_JOINT_NAMES[j]);
    assert.ok(w, `joint ${VILLAGER_JOINT_NAMES[j]}`);
    /* column-major, glTF units -> rows, model units */
    const rows = [w[0], w[4], w[8], w[12] * 100, w[1], w[5], w[9], w[13] * 100, w[2], w[6], w[10], w[14] * 100];
    assert.ok(close(rows, rest[j], 1e-3), `${VILLAGER_JOINT_NAMES[j]}: ${rows.map((v) => v.toFixed(3))} vs ${rest[j].map((v) => v.toFixed(3))}`);
  }
});

test('a body on the rig converts to the bind pose, each vertex on its own joint', () => {
  const rest = madeUpRest();
  const body = boxBody(rest);
  const r = glbToAcm(rigGlb({ rest, parent: PARENT, mesh: body }));
  assert.ok(r.acm, r.problems.join(' '));
  assert.deepEqual(r.warnings, []);
  const { model, error } = readAcm(r.acm);
  assert.ok(!error, error);
  assert.equal(model.rig, 1);
  /* bound as the engine binds (inverse rest), every vertex is back on its box */
  for (const v of model.vertices) {
    const inv = invertRigid(rest[v.joint]);
    const p = [0, 1, 2].map((k) => inv[k * 4] * v.x + inv[k * 4 + 1] * v.y + inv[k * 4 + 2] * v.z + inv[k * 4 + 3]);
    assert.ok(Math.abs(Math.abs(p[0] - 80) - 40) <= 2 && Math.abs(Math.abs(p[1]) - 30) <= 2 && Math.abs(Math.abs(p[2]) - 30) <= 2,
      `joint ${v.joint}: (${p.map((x) => x.toFixed(1))})`);
  }
  assert.equal(new Set(model.vertices.map((v) => v.joint)).size, 17);
});

test('the local pose recomposes, and the quaternion is the rotation', () => {
  const rest = madeUpRest();
  const local = localPose(rest, PARENT);
  for (let j = 1; j < RIG_JOINTS; j++) assert.ok(close(mul34(rest[PARENT[j]], local[j]), rest[j], 1e-6));
  const [x, y, z, w] = quatOf(rest[7]);
  const m = rest[7];
  assert.ok(Math.abs(1 - 2 * (y * y + z * z) - m[0]) < 1e-6 && Math.abs(2 * (x * y - z * w) - m[1]) < 1e-6);
});

test('a bad pose is refused before anything is written', () => {
  const rest = madeUpRest();
  assert.throws(() => rigGlb({ rest: rest.slice(1), parent: PARENT }), /26 matrices/);
  assert.throws(() => rigGlb({ rest, parent: PARENT.map((p, j) => (j === 5 ? 9 : p)) }), /after its parent/);
});

test('a GX CI4 texture decodes tile by tile through its palette', () => {
  /* 8x8: one tile, row 0 = indices 0,1,0,1..., row 1 = 2,3,... */
  const texels = new Uint8Array(32);
  for (let y = 0; y < 8; y++) for (let k = 0; k < 4; k++) texels[y * 4 + k] = ((y * 2) << 4) | (y * 2 + 1);
  const pal = Array.from({ length: 16 }, (_, i) => 0x8000 | (i << 10));
  const px = ci4ToRgba(texels, 8, 8, pal);
  assert.deepEqual([...px.subarray(0, 4)], [0, 0, 0, 255]);
  assert.equal(px[4], (1 << 3) | (1 >> 2));
  assert.equal(px[(8 * 1) * 4], (2 << 3) | (2 >> 2));
});

test('a guide texture that is not a power of two is stretched to one, uvs kept on the source texels', () => {
  /* Wart Jr's body is 32x40: the CLI refuses a 40-texel side, so the rig carries it as 32x64. */
  assert.deepEqual([4, 8, 32, 40, 64, 100, 128, 200].map(pow2Side), [8, 8, 32, 64, 64, 128, 128, 128]);
  const u8 = new Uint8Array(4096);
  for (let k = 0; k < 16; k++) u8[3000 + k * 2] = 0x80;
  const heap = { u8 };
  const seen = [];
  const [m] = engineMaterials(heap, [{ image: 16, w: 32, h: 40, palette: 3000, kind: 0 }], (w, h, rgba) => {
    seen.push([w, h, rgba.length]);
    return 'png';
  });
  assert.deepEqual(seen, [[32, 64, 32 * 64 * 4]]);
  assert.equal(m.w, 32);
  assert.equal(m.h, 40);
});

/* ---- the animations: made-up clips, no game data ---- */

const BA = 65536 / (2 * Math.PI); /* binary angles a radian */

/* A made-up clip: frames x 27 x 3 int16s, the root's translation then each joint's
 * x y z turn, every joint swinging at its own rate (the joints in `still` do not). */
function madeUpClip(frames, phase = 0, still = []) {
  const data = new Int16Array(frames * ANIM_ROW);
  for (let f = 0; f < frames; f++) {
    data.set([10 * Math.round(Math.sin(f + phase) * 30), 1000 + f * 3, -40], f * ANIM_ROW);
    for (let j = 0; j < RIG_JOINTS; j++) {
      const s = still.includes(j) ? 0 : 1;
      const turn = [
        0.1 * j + s * 0.3 * Math.sin(0.4 * f + j + phase),
        -0.07 * j + s * 0.2 * Math.cos(0.3 * f),
        0.13 * (j % 5) + s * 0.25 * Math.sin(0.2 * f * (j % 3)),
      ];
      data.set(turn.map((r) => Math.round(r * BA)), f * ANIM_ROW + 3 + j * 3);
    }
  }
  return data;
}

/* The game's pose of a clip's frame f, as pcvr_rest builds it: parent x T x Rz Ry Rx,
 * each joint's translation from the table, the root's from the clip. */
const TABLE = Array.from({ length: RIG_JOINTS }, (_, j) => [30 * (j % 4), 100 + 10 * j, -20 * (j % 3)]);
function poseOf(data, f) {
  const out = [];
  for (let j = 0; j < RIG_JOINTS; j++) {
    const o = f * ANIM_ROW + 3 + j * 3;
    const r = rot(data[o] / BA, data[o + 1] / BA, data[o + 2] / BA);
    const t = j === 0 ? [data[f * ANIM_ROW], data[f * ANIM_ROW + 1], data[f * ANIM_ROW + 2]] : TABLE[j];
    const local = [r[0], r[1], r[2], t[0], r[3], r[4], r[5], t[1], r[6], r[7], r[8], t[2]];
    out.push(PARENT[j] < 0 ? local : mul34(out[PARENT[j]], local));
  }
  return out;
}

/* A channel's key k (a one-key channel holds its key). */
function keyOf(g, anim, node, path, k) {
  const ch = anim.channels.find((c) => c.target.node === node && c.target.path === path);
  const out = g.accessor(anim.samplers[ch.sampler].output);
  return out[Math.min(k, out.length - 1)];
}

const quatClose = (a, b, eps) => Math.abs(Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]) - 1) <= eps;

test('a binary-angle turn is the quaternion of Rz Ry Rx', () => {
  for (const [x, y, z] of [[0, 0, 0], [8192, 0, 0], [0, -16384, 0], [0, 0, 32767], [1234, -5678, 9012], [-30000, 20000, -100]]) {
    const m = rot(x / BA, y / BA, z / BA);
    const q = angleQuat(x, y, z);
    const r = quatOf([m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0]);
    assert.ok(quatClose(q, r, 1e-9), `${x},${y},${z}: ${q} vs ${r}`);
  }
});

test("clips round-trip: every key is the game's pose of that frame, and the idle's first frame is the bind pose", () => {
  const idle = madeUpClip(9, 0, [4, 25]);
  const walk = madeUpClip(5, 2);
  const rest = poseOf(idle, 0); /* the bind pose IS the idle's first frame (pcvr_rest_pose) */
  const g = new Gltf(rigGlb({
    rest, parent: PARENT,
    animations: [{ name: 'idle', frames: 9, data: idle, loop: true }, { name: 'walk', frames: 5, data: walk }],
  }));
  const nodes = g.json.nodes;
  const idxOf = new Map(nodes.map((n, i) => [n.name, i]));
  assert.deepEqual(g.json.animations.map((a) => a.name), ['idle', 'walk']);
  for (const [a, clip, frames] of [[g.json.animations[0], idle, 9], [g.json.animations[1], walk, 5]]) {
    assert.equal(a.channels.length, RIG_JOINTS + 1, 'a rotation a joint, and the root translation');
    assert.equal(a.extras.fps, RIG_FPS);
    for (let f = 0; f < frames; f++) {
      const want = poseOf(clip, f);
      const world = [];
      for (let j = 0; j < RIG_JOINTS; j++) {
        const n = idxOf.get(VILLAGER_JOINT_NAMES[j]);
        const [x, y, z, w] = keyOf(g, a, n, 'rotation', f);
        const t = (j === 0 ? keyOf(g, a, n, 'translation', f) : nodes[n].translation).map((v) => v * 100);
        const local = [
          1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), t[0],
          2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), t[1],
          2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), t[2],
        ];
        world.push(PARENT[j] < 0 ? local : mul34(world[PARENT[j]], local));
        assert.ok(close(world[j], want[j], 2e-3), `${a.name} frame ${f} ${VILLAGER_JOINT_NAMES[j]}`);
      }
    }
  }
  /* the bind pose: the idle's first key on each joint is that node's own rotation */
  for (let j = 0; j < RIG_JOINTS; j++) {
    const n = idxOf.get(VILLAGER_JOINT_NAMES[j]);
    assert.ok(quatClose(keyOf(g, g.json.animations[0], n, 'rotation', 0), nodes[n].rotation || [0, 0, 0, 1], 1e-5), VILLAGER_JOINT_NAMES[j]);
  }
  /* a joint the clip holds still is one key; a moving one a key a frame, 30 a second */
  const idleAnim = g.json.animations[0];
  const still = idleAnim.channels.find((c) => c.target.node === idxOf.get(VILLAGER_JOINT_NAMES[4]));
  assert.equal(g.accessor(idleAnim.samplers[still.sampler].output).length, 1);
  const moving = idleAnim.samplers[idleAnim.channels.find((c) => c.target.node === idxOf.get('chest')).sampler];
  assert.deepEqual(g.accessor(moving.input).map((t) => +t[0].toFixed(5)), [0, 1, 2, 3, 4, 5, 6, 7, 8].map((f) => +(f / RIG_FPS).toFixed(5)));
});

test('a rig with clips binds as one without: the converter makes the same model', () => {
  const rest = madeUpRest();
  const body = boxBody(rest);
  const plain = glbToAcm(rigGlb({ rest, parent: PARENT, mesh: body }));
  const animated = glbToAcm(rigGlb({ rest, parent: PARENT, mesh: body, animations: [{ name: 'walk', frames: 4, data: madeUpClip(4) }] }));
  assert.ok(plain.acm && animated.acm, animated.problems.join(' '));
  assert.deepEqual(Buffer.from(animated.acm), Buffer.from(plain.acm));
});

test('bad clips are refused before anything is written', () => {
  const rest = madeUpRest();
  const clip = { name: 'walk', frames: 2, data: madeUpClip(2) };
  assert.throws(() => rigGlb({ rest, parent: PARENT, animations: [clip, { ...clip }] }), /two animations are named "walk"/);
  assert.throws(() => rigGlb({ rest, parent: PARENT, animations: [{ ...clip, frames: 3 }] }), /81 values a frame/);
  assert.throws(() => rigGlb({ rest, parent: PARENT, animations: [{ ...clip, name: '' }] }), /needs a name/);
});

test('readable names, and talking is the idle with the mouth clip on the mouth joints', () => {
  assert.deepEqual(['Walk', 'Walk happy', 'Go!', '4 beats e', 'Hand over idle f', ''].map(animName),
    ['walk', 'walk_happy', 'go', '4_beats_e', 'hand_over_idle_f', 'animation']);
  const parts = new Array(RIG_JOINTS + 1).fill(0);
  parts[23] = parts[24] = 2; /* rows 23 and 24: joints 22 and 23 (mouth_root, mouth) */
  const idle = { frames: 5, data: madeUpClip(5), loop: true, talkParts: parts };
  const mouth = { frames: 3, data: madeUpClip(3, 1), loop: true, talkParts: parts };
  const t = talkAnimation(idle, mouth, parts, 'talk');
  assert.equal(t.frames, 5);
  for (let f = 0; f < 5; f++) {
    for (let k = 0; k <= RIG_JOINTS; k++) {
      const src = parts[k] === 2 ? mouth.data : idle.data;
      const o = (parts[k] === 2 ? f % 2 : f) * ANIM_ROW + k * 3;
      const got = t.data.subarray(f * ANIM_ROW + k * 3, f * ANIM_ROW + k * 3 + 3);
      assert.deepEqual([...got], [...src.subarray(o, o + 3)], `frame ${f} row ${k}`);
    }
  }
  const list = [
    { seq: 0, name: 'Run', tok: 'aNPC_ANIM_RUN1' },
    { seq: 5, name: 'Idle', tok: 'aNPC_ANIM_WAIT1' },
    { seq: 9, name: 'Nothing here', tok: 'aNPC_ANIM_X' },
    { seq: 244, name: 'Mouth', tok: 'aNPC_ANIM_KUTIPAKU1' },
  ];
  const clips = { 0: { ...idle }, 5: idle, 244: mouth };
  assert.deepEqual(villagerAnimations(list, (seq) => clips[seq] || null).map((a) => a.name), ['run', 'idle', 'mouth', 'talk']);
});

test("a clip is read out of the engine's memory as pc_viewer_villager_anim lays it", () => {
  const buf = new ArrayBuffer(4096);
  const u32 = new Uint32Array(buf), i16 = new Int16Array(buf), u8 = new Uint8Array(buf);
  const HDR = 64, DATA = 256, PARTS = 2048, frames = 3;
  const clip = madeUpClip(frames);
  i16.set(clip, DATA >> 1);
  u8[PARTS + 23] = 2;
  u8[PARTS + 5] = 0xff; /* -1: the table is signed */
  u32.set([1, 5, frames, RIG_JOINTS, DATA, new Uint32Array(new Float32Array([1]).buffer)[0], 1, PARTS], HDR >> 2);
  const a = readEngineAnim({ u8, u32, i16 }, HDR);
  assert.deepEqual([a.seq, a.frames, a.start, a.loop], [5, frames, 1, true]);
  assert.deepEqual([...a.data], [...clip]);
  assert.equal(a.talkParts[23], 2);
  assert.equal(a.talkParts[5], -1);
  assert.throws(() => readEngineAnim({ u8, u32, i16 }, 0), /no villager animation/);
});
