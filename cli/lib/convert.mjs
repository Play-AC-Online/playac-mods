/* convert.mjs - a .glb to a .acm mesh.
 *
 * The rules are the contract's, docs/development/mod-buildings-and-villagers.md
 * "Models: .acm v1", section "The CLI: glTF in". In short: every mesh node of the
 * default scene, positions in model units (glTF x 100), textures quantised to
 * CI4 / CI8 / RGB5A3 or named on the disc, a skinned mesh mapped onto the
 * villager rig with one joint per vertex and one per triangle.
 *
 * in a model with no armature, the triangles of the node named "door" (the
 * Blender object "door", any case) are the door leaf, the .acm's PART_DOOR; the
 * rest is the body. The result's `door` is the leaf's bounds in world units, or
 * null when the model has none.
 *
 * glbToAcm(bytes, file) -> { acm, problems: [msg], warnings: [msg], stats }.
 * Every message starts with the file in quotes, so check.mjs files it, and
 * carries a phrase errors/catalogue.mjs matches (area "models"). */
import { Gltf, GltfError, M4 } from './gltf.mjs';
import { ACM, TEX, PAL, ALPHA, WRAP, DISC, VILLAGER_JOINT_NAMES, writeAcm, readAcm } from './acm.mjs';
import { decodePng, encodeTexture, rgb5a3 } from './gxtex.mjs';

const WRAP_GL = { 10497: WRAP.REPEAT, 33071: WRAP.CLAMP, 33648: WRAP.MIRROR };
const FORMATS = ['ci4', 'ci8', 'rgb5a3'];
const SECOND_WEIGHT_MAX = 0.25;

const linearToSrgb = (c) => {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
};

class Refused extends Error {}

function hexColour(s) {
  const m = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(String(s));
  if (!m) return null;
  const v = parseInt(m[1], 16);
  return rgb5a3((v >> 16) & 255, (v >> 8) & 255, v & 255, m[2] ? parseInt(m[2], 16) : 255);
}

/* The joint a glTF joint name maps to on the villager rig, or -1. */
export function villagerJoint(name) {
  const n = String(name || '').trim().toLowerCase();
  const i = VILLAGER_JOINT_NAMES.findIndex((j) => j.toLowerCase() === n);
  if (i >= 0) return i;
  const m = /^joint_?(\d+)$/.exec(n);
  return m && Number(m[1]) < ACM.VILLAGER_JOINTS ? Number(m[1]) : -1;
}

function convertMaterial(g, mi, q, warn) {
  const m = mi === undefined ? { name: '(default)' } : (g.json.materials || [])[mi];
  if (!m) throw new Refused(`names material ${mi}, which it does not have`);
  const label = `material "${m.name || mi}"`;
  const x = (m.extras && m.extras.acm) || {};
  const pbr = m.pbrMetallicRoughness || {};
  const f = pbr.baseColorFactor || [1, 1, 1, 1];
  const out = {
    texture: TEX.NONE, lit: !(m.extensions && m.extensions.KHR_materials_unlit) && x.lit !== false,
    doubleSided: !!m.doubleSided, alpha: { OPAQUE: ALPHA.OPAQUE, MASK: ALPHA.MASK, BLEND: ALPHA.BLEND }[m.alphaMode || 'OPAQUE'],
    wrapS: WRAP.REPEAT, wrapT: WRAP.REPEAT, width: 0, height: 0,
    rgba: [linearToSrgb(f[0]), linearToSrgb(f[1]), linearToSrgb(f[2]), Math.round(Math.max(0, Math.min(1, f[3])) * 255)],
    palette: PAL.NONE, label,
  };
  if (out.alpha === undefined) throw new Refused(`has ${label} with alphaMode ${m.alphaMode}`);
  const disc = x.disc || (typeof m.name === 'string' && m.name.startsWith('disc:') ? m.name.slice(5) : '');
  const ti = pbr.baseColorTexture;
  if (ti) {
    if ((ti.texCoord || 0) !== 0) throw new Refused(`has ${label} reading texture coordinates set ${ti.texCoord}: use the first UV map`);
    if (ti.extensions && ti.extensions.KHR_texture_transform) throw new Refused(`has ${label} with a texture transform (KHR_texture_transform): apply it to the UVs before exporting`);
    const t = (g.json.textures || [])[ti.index];
    const s = t && t.sampler !== undefined ? (g.json.samplers || [])[t.sampler] || {} : {};
    out.wrapS = WRAP_GL[s.wrapS ?? 10497] ?? WRAP.REPEAT;
    out.wrapT = WRAP_GL[s.wrapT ?? 10497] ?? WRAP.REPEAT;
  }
  if (disc) {
    const d = DISC.textures[disc];
    if (!d) throw new Refused(`has ${label} sampling disc:${disc}, which is not on the engine's allowlist of disc textures (${Object.keys(DISC.textures).join(', ')})`);
    Object.assign(out, { texture: TEX.DISC, disc, width: d.width, height: d.height });
    const p = x.palette;
    if (p === undefined || p === null || p === '') out.palette = PAL.NONE;
    else if (p === 'actor') {
      if (d.format !== 'ci4') throw new Refused(`has ${label} on the actor's palette, but disc:${disc} is not CI4`);
      out.palette = PAL.ACTOR;
    } else if (typeof p === 'string') {
      const name = p.startsWith('disc:') ? p.slice(5) : p;
      const dp = DISC.palettes[name];
      if (!dp) throw new Refused(`has ${label} with palette disc:${name}, which is not on the engine's allowlist of disc palettes (${Object.keys(DISC.palettes).join(', ')})`);
      out.palette = PAL.DISC;
      out.paletteDisc = name;
    } else if (Array.isArray(p)) {
      const want = d.format === 'ci4' ? 16 : 256;
      const e = p.map(hexColour);
      if (p.length !== want || e.some((v) => v === null)) throw new Refused(`has ${label} with a palette of ${p.length} entries: disc:${disc} takes ${want} colours written "#rrggbb" or "#rrggbbaa"`);
      out.palette = PAL.OWN;
      out.paletteEntries = e;
    } else throw new Refused(`has ${label} with a palette that is not "actor", a disc palette name or a list of colours`);
    return out;
  }
  if (!ti) {
    if (x.palette !== undefined) warn(`has ${label} with a palette but no texture: the palette is not used`);
    return out;
  }
  const t = (g.json.textures || [])[ti.index];
  if (!t || t.source === undefined) throw new Refused(`has ${label} with a texture that has no image`);
  const img = g.image(t.source);
  let png;
  try { png = decodePng(img.bytes); } catch (e) { throw new Refused(`has ${label} whose texture "${img.name}" ${e.message}`); }
  if (!ACM.TEX_SIDES.includes(png.w) || !ACM.TEX_SIDES.includes(png.h)) {
    throw new Refused(`has ${label} whose texture "${img.name}" is ${png.w}x${png.h}: a model texture is a power of two from 8 to 128 a side. Scale it`);
  }
  const fmt = x.format ? String(x.format).toLowerCase() : '';
  if (fmt && !FORMATS.includes(fmt)) throw new Refused(`has ${label} asking for texture format "${x.format}": use ci4, ci8 or rgb5a3`);
  if (x.palette === 'actor') {
    if (fmt && fmt !== 'ci4') throw new Refused(`has ${label} on the actor's palette with format ${fmt}: the actor's palette is for CI4`);
  }
  const enc = encodeTexture(png, x.palette === 'actor' ? 'ci4' : fmt);
  if (enc.lossy) warn(`has ${label} whose texture "${img.name}" has ${enc.colours} colours, more than ${enc.texture === TEX.CI4 ? 16 : 256}: it is reduced to fit and may band`);
  Object.assign(out, { texture: enc.texture, texels: enc.texels, width: png.w, height: png.h });
  if (x.palette === 'actor') out.palette = PAL.ACTOR;
  else if (enc.palette) { out.palette = PAL.OWN; out.paletteEntries = enc.palette; }
  q.textureBytes += enc.texels.length + (enc.palette ? enc.palette.length * 2 : 0);
  return out;
}

/* bytes of a .glb -> { acm, problems, warnings, stats } */
export function glbToAcm(bytes, file = 'model.glb') {
  const problems = [];
  const warnings = [];
  const q = `"${file}"`;
  const warn = (s) => warnings.push(`${q} ${s}.`);
  try {
    const g = new Gltf(bytes);
    /* a model kit can preview the game's animations, saved from the model
     * viewer. They are the game's own: the .glb should never carry them out. */
    const clips = (g.json.animations || []).length;
    if (clips) warn(`carries ${clips} animation${clips === 1 ? '' : 's'}, which the game does not read (a villager moves with the game's own). Export with Animation off: animations saved from the model viewer are the game's and must not be shared`);
    const nodes = g.nodes().filter((n) => n.node.mesh !== undefined);
    if (!nodes.length) throw new Refused('has no mesh in its scene');
    const stats = { textureBytes: 0 };
    const matIndex = new Map(); /* glTF material index (or 'none') -> acm index */
    const materials = [];
    const corners = []; /* triangles: [{ mat, c: [corner x3] }] */
    let skinned = null;
    for (const { node, world } of nodes) {
      const door = node.skin === undefined && String(node.name || '').trim().toLowerCase() === 'door';
      const mesh = (g.json.meshes || [])[node.mesh];
      if (!mesh) throw new Refused(`names mesh ${node.mesh}, which it does not have`);
      const isSkinned = node.skin !== undefined;
      if (skinned === null) skinned = isSkinned;
      else if (skinned !== isSkinned) throw new Refused('mixes skinned and unskinned meshes: a model is either a building or prop (no armature) or a villager (every mesh on the armature)');
      let skinMats = null, jointMap = null;
      if (isSkinned) {
        const skin = (g.json.skins || [])[node.skin];
        if (!skin) throw new Refused(`names skin ${node.skin}, which it does not have`);
        const worldOf = new Map(g.nodes().map((n) => [n.index, n.world]));
        const ibm = skin.inverseBindMatrices !== undefined ? g.accessor(skin.inverseBindMatrices) : null;
        skinMats = skin.joints.map((j, k) => M4.mul(worldOf.get(j) || M4.identity(), ibm ? ibm[k] : M4.identity()));
        const unknown = [];
        jointMap = skin.joints.map((j) => {
          const name = ((g.json.nodes || [])[j] || {}).name;
          const r = villagerJoint(name);
          if (r < 0) unknown.push(name || `node ${j}`);
          return r;
        });
        if (unknown.length) {
          throw new Refused(`has joints the villager rig does not have: ${unknown.slice(0, 6).join(', ')}${unknown.length > 6 ? ` and ${unknown.length - 6} more` : ''}. Name each bone as the reference rig does (${VILLAGER_JOINT_NAMES.join(' ')}) or joint0 to joint${ACM.VILLAGER_JOINTS - 1}`);
        }
      }
      const nrmMat = M4.normal(world);
      const flip = !isSkinned && M4.det3(world) < 0;
      for (const prim of mesh.primitives || []) {
        const mode = prim.mode ?? 4;
        if (mode !== 4) throw new Refused(`draws mesh "${mesh.name || node.mesh}" as ${['points', 'lines', 'line loops', 'line strips', '', 'triangle strips', 'triangle fans'][mode] || `mode ${mode}`}. Export triangles`);
        const at = prim.attributes || {};
        if (at.POSITION === undefined) throw new Refused(`has a mesh with no positions`);
        const P = g.accessor(at.POSITION);
        const N = at.NORMAL !== undefined ? g.accessor(at.NORMAL) : null;
        const UV = at.TEXCOORD_0 !== undefined ? g.accessor(at.TEXCOORD_0) : null;
        const C = at.COLOR_0 !== undefined ? g.accessor(at.COLOR_0) : null;
        const J = isSkinned && at.JOINTS_0 !== undefined ? g.accessor(at.JOINTS_0) : null;
        const W = isSkinned && at.WEIGHTS_0 !== undefined ? g.accessor(at.WEIGHTS_0) : null;
        if (isSkinned && (!J || !W)) throw new Refused(`has skinned mesh "${mesh.name || node.mesh}" without joints and weights`);
        if (isSkinned && (at.JOINTS_1 !== undefined)) throw new Refused(`has mesh "${mesh.name || node.mesh}" with more than 4 bones a vertex: limit weights to 4 (and the converter takes 1)`);
        const key = prim.material === undefined ? 'none' : prim.material;
        if (!matIndex.has(key)) {
          if (materials.length >= ACM.MAX_MATERIALS) throw new Refused(`uses more than ${ACM.MAX_MATERIALS} materials: a mesh has at most ${ACM.MAX_MATERIALS}. Merge materials or bake them into one texture`);
          matIndex.set(key, materials.length);
          materials.push(convertMaterial(g, prim.material, stats, warn));
        }
        const mat = matIndex.get(key);
        const idx = prim.indices !== undefined ? g.accessor(prim.indices).map((e) => e[0]) : P.map((_, i) => i);
        if (idx.length % 3) throw new Refused(`has a triangle list of ${idx.length} indices, not a multiple of 3`);
        const corner = (i) => {
          if (i >= P.length) throw new Refused('has an index past its vertices');
          let pos, nrm = N ? N[i] : null, joint = 0xff, second = 0;
          if (isSkinned) {
            const js = J[i], ws = W[i];
            const order = [0, 1, 2, 3].sort((a, b) => ws[b] - ws[a]);
            const sum = ws.reduce((s, v) => s + v, 0) || 1;
            joint = jointMap[js[order[0]]];
            second = ws[order[1]] / sum;
            let p = [0, 0, 0], nn = [0, 0, 0];
            for (const k of order) {
              if (ws[k] <= 0) continue;
              const sm = skinMats[js[k]];
              const pk = M4.point(sm, P[i]);
              p = p.map((v, c) => v + pk[c] * ws[k] / sum);
              if (nrm) { const nk = M4.dir(M4.normal(sm), nrm); nn = nn.map((v, c) => v + nk[c] * ws[k] / sum); }
            }
            pos = p;
            if (nrm) nrm = nn;
          } else {
            pos = M4.point(world, P[i]);
            if (nrm) nrm = M4.dir(nrmMat, nrm);
          }
          return { pos, nrm, uv: UV ? UV[i] : [0, 0], col: C ? C[i] : [1, 1, 1, 1], joint, second };
        };
        for (let t = 0; t < idx.length; t += 3) {
          const c = [corner(idx[t]), corner(idx[t + 1]), corner(idx[t + 2])];
          if (flip) [c[1], c[2]] = [c[2], c[1]];
          corners.push({ mat, c, door });
        }
      }
    }
    if (!corners.length) throw new Refused('has no triangles');
    if (corners.length > ACM.MAX_TRIANGLES) throw new Refused(`has ${corners.length} triangles: a mesh has at most ${ACM.MAX_TRIANGLES}. Decimate it`);
    const rigged = !!skinned;
    if (rigged) {
      const heavy = corners.flatMap((t) => t.c).filter((c) => c.second > SECOND_WEIGHT_MAX);
      if (heavy.length) {
        const worst = Math.max(...heavy.map((c) => c.second));
        throw new Refused(`has ${heavy.length} vertex weights where a second bone pulls more than ${SECOND_WEIGHT_MAX} (the most ${worst.toFixed(2)}). A villager part follows one bone: weight each vertex to one bone`);
      }
    }
    /* A rigged triangle is drawn on one joint: the one most of its corners carry. */
    let moved = 0;
    for (const t of corners) {
      if (!rigged) { t.joint = t.door ? ACM.PART_DOOR : ACM.PART_BODY; continue; }
      const js = t.c.map((c) => c.joint);
      t.joint = js[1] === js[2] && js[1] !== js[0] ? js[1] : js[0];
      for (const c of t.c) if (c.joint !== t.joint) moved++;
    }
    if (moved) warn(`has ${moved} triangle corners on another bone than the rest of their triangle: each is drawn on its triangle's bone, so the seam may open a little when the villager moves`);
    /* Corners to vertices. */
    const vertexOf = (t, c) => {
      const m = materials[t.mat];
      const pos = c.pos.map((v) => Math.round(v * ACM.UNITS));
      const far = Math.max(...pos.map(Math.abs));
      if (far > 32767) throw new Refused(`reaches ${Math.round(far / ACM.UNITS)} world units from its origin: a model reaches at most 327 (8 tiles). Check its scale: a tile is 40 units`);
      let s = 0, tt = 0;
      if (m.texture !== TEX.NONE) {
        s = Math.round(c.uv[0] * m.width * 32);
        tt = Math.round(c.uv[1] * m.height * 32);
        if (Math.abs(s) > 32767 || Math.abs(tt) > 32767) throw new Refused(`has UVs on ${m.label} that repeat its texture more than ${Math.floor(1023 / Math.max(m.width, m.height))} times: keep UVs within 1023 texels of 0`);
      }
      let cn;
      const a = Math.round(Math.max(0, Math.min(1, c.col[3] ?? 1)) * 255);
      if (m.lit) cn = null;
      else cn = [linearToSrgb(c.col[0]), linearToSrgb(c.col[1]), linearToSrgb(c.col[2]), a];
      return { x: pos[0], y: pos[1], z: pos[2], s, t: tt, cn, alpha: a, nrm: c.nrm, joint: t.joint };
    };
    /* Lit vertices take their normal, or their face's (Newell) when the glTF has none. */
    let against = 0;
    const tris = corners.map((t) => {
      const v = t.c.map((c) => vertexOf(t, c));
      const p = t.c.map((c) => c.pos);
      const e1 = [0, 1, 2].map((k) => p[1][k] - p[0][k]), e2 = [0, 1, 2].map((k) => p[2][k] - p[0][k]);
      const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      for (const vv of v) {
        if (vv.cn) continue;
        let n = vv.nrm || fn;
        if (vv.nrm && n[0] * fn[0] + n[1] * fn[1] + n[2] * fn[2] < 0) against++;
        const len = Math.hypot(n[0], n[1], n[2]) || 1;
        n = n.map((k) => Math.max(-127, Math.min(127, Math.round((k / len) * 127))));
        vv.cn = [n[0] & 0xff, n[1] & 0xff, n[2] & 0xff, vv.alpha];
      }
      return { mat: t.mat, joint: t.joint, v };
    });
    if (against > tris.length * 0.1) warn(`has ${against} vertex normals pointing against their face's winding: those faces light as if they faced away (dark). Recalculate normals outside, or flip the faces`);
    /* Group by material and joint, then fill batches of at most 32 vertices. */
    const keyOf = (v) => `${v.x},${v.y},${v.z},${v.s},${v.t},${v.cn.join(',')},${v.joint}`;
    const groupMap = new Map();
    for (const t of tris) {
      const k = `${t.joint}/${t.mat}`;
      if (!groupMap.has(k)) groupMap.set(k, { material: t.mat, joint: t.joint, tris: [] });
      groupMap.get(k).tris.push(t);
    }
    const order = [...groupMap.values()].sort((a, b) => (a.joint - b.joint) || (a.material - b.material));
    const vertices = [];
    let collapsed = 0;
    const groups = order.map((gr) => {
      const batches = [];
      let cur = null;
      const open = () => { cur = { first: vertices.length, count: 0, tris: [], index: new Map() }; batches.push(cur); };
      open();
      for (const t of gr.tris) {
        const keys = t.v.map(keyOf);
        if (new Set(keys).size < 3) { collapsed++; continue; } /* two corners equal after rounding */
        const fresh = new Set(keys.filter((k) => !cur.index.has(k)));
        if (cur.count + fresh.size > ACM.MAX_BATCH_VERTICES || cur.tris.length >= ACM.MAX_BATCH_TRIANGLES) open();
        const tri = t.v.map((v) => {
          const k = keyOf(v);
          if (!cur.index.has(k)) {
            cur.index.set(k, cur.count++);
            vertices.push({ x: v.x, y: v.y, z: v.z, s: v.s, t: v.t, c: v.cn, joint: v.joint });
          }
          return cur.index.get(k);
        });
        cur.tris.push(tri);
      }
      return { material: gr.material, joint: gr.joint, batches: batches.filter((b) => b.count) };
    }).filter((gr) => gr.batches.length);
    if (collapsed) warn(`has ${collapsed} triangles too small to survive rounding to model units (1/100 of a world unit): they are left out`);
    if (!vertices.length) throw new Refused('has no triangle big enough to draw');
    if (vertices.length > ACM.MAX_VERTICES) throw new Refused(`has ${vertices.length} vertices once split by material and UVs: a mesh has at most ${ACM.MAX_VERTICES}. Decimate it, or use fewer seams`);
    const model = { rig: rigged ? ACM.RIG_VILLAGER : ACM.RIG_NONE, jointCount: rigged ? ACM.VILLAGER_JOINTS : 0, vertices, materials, groups };
    const acm = writeAcm(model);
    if (acm.length > ACM.MAX_FILE) throw new Refused(`converts to ${acm.length} bytes: a .acm is at most ${ACM.MAX_FILE} (1 MiB). Use smaller textures or fewer vertices`);
    /* the material names in .acm order, for HD pictures named after a material */
    const materialNames = materials.map((mm) => mm.label.slice(10, -1));
    /* the door leaf's bounds, world units, from the vertices as written */
    const leaf = vertices.filter((v) => !rigged && v.joint === ACM.PART_DOOR);
    const door = leaf.length ? {
      min: ['x', 'y', 'z'].map((k) => Math.min(...leaf.map((v) => v[k])) / ACM.UNITS),
      max: ['x', 'y', 'z'].map((k) => Math.max(...leaf.map((v) => v[k])) / ACM.UNITS),
    } : null;
    return { acm, problems, warnings, materialNames, door, stats: { vertices: vertices.length, triangles: tris.length - collapsed, materials: materials.length, bytes: acm.length, rigged } };
  } catch (e) {
    if (e instanceof Refused || e instanceof GltfError) {
      problems.push(`${q} ${e.message}.`);
      return { acm: null, problems, warnings, stats: null };
    }
    throw e;
  }
}

/* A .acm in a mod folder, checked by the engine's rules: '' or the problem. */
export function acmProblem(bytes, file) {
  const r = readAcm(bytes);
  return r.error ? `"${file}" is not a .acm mesh the game reads: it ${r.error}.` : '';
}
