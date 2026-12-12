/* door.test.mjs - a model's door leaf, the object "door". */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACM, readAcm } from '../lib/acm.mjs';
import { glbToAcm } from '../lib/convert.mjs';
import { doorLeafWarnings } from '../lib/check.mjs';
import { glb, box } from './glb.mjs';

/* A 3x3-tile body on the anchor's tile and the two around it, the front wall at
 * z +60 (Blender y -60), and a leaf of 20 by 30 in it, as the kit makes it. */
function building(leaf = [[-10, 0, 59], [10, 30, 61]], name = 'door') {
  return glb({
    meshes: [
      { name: 'walls', prims: [box([-60, 0, -60], [60, 80, 60], 0)] },
      { name, prims: [box(leaf[0], leaf[1], 1)] },
    ],
    materials: [{ name: 'walls' }, { name: 'wood' }],
  });
}

const parts = (acm) => readAcm(acm).model.groups.map((g) => g.joint);

test('the object "door" becomes the door part; the rest stays the body', () => {
  const r = glbToAcm(building(), 'model/house.glb');
  assert.deepEqual(r.problems, []);
  assert.deepEqual(parts(r.acm).sort(), [ACM.PART_DOOR, ACM.PART_BODY].sort());
  assert.deepEqual(r.door, { min: [-10, 0, 59], max: [10, 30, 61] });
  const door = readAcm(r.acm).model.groups.find((g) => g.joint === ACM.PART_DOOR);
  assert.equal(door.batches.reduce((n, b) => n + b.tris.length, 0), 12, 'the leaf box is its 12 triangles');
});

test('a model with no "door" is the v1 mesh it always was', () => {
  const r = glbToAcm(building(undefined, 'gate'), 'model/house.glb');
  assert.equal(r.door, null);
  assert.deepEqual([...new Set(parts(r.acm))], [ACM.PART_BODY]);
});

test('"Door" in any case is the leaf; "door.001" is not', () => {
  assert.ok(glbToAcm(building(undefined, 'Door'), 'a.glb').door);
  assert.equal(glbToAcm(building(undefined, 'door.001'), 'a.glb').door, null);
});

test('readAcm takes the body and door parts on a static mesh and nothing else', () => {
  const r = glbToAcm(building(), 'a.glb');
  const u = r.acm.slice();
  const groups = new DataView(u.buffer).getUint32(48);
  u[groups + 1] = 1; /* group 0, the leaf (parts sort door first) */
  assert.match(readAcm(u).error, /has group 0 on joint 1/);
});

const doc = (door) => ({ buildings: { bakery: { body: { model: 'model/house.acm', collision: { cells: [[0, 0]], door } } } } });
const conv = (door) => [{ from: 'model/house.glb', to: 'model/house.acm', door }];

test('check is quiet when the leaf fills the doorway in the front wall', () => {
  assert.deepEqual(doorLeafWarnings(doc({ dx: 0, dz: 2, facing: 'south' }), conv({ min: [-20, 0, 59], max: [20, 60, 61] })), []);
});

test('check says, with the numbers, when the leaf is beside the doorway', () => {
  const w = doorLeafWarnings(doc({ dx: 0, dz: 2, facing: 'south' }), conv({ min: [20, 0, 59], max: [60, 60, 61] }));
  assert.equal(w.length, 1);
  assert.equal(w[0].file, 'model/house.glb');
  assert.match(w[0].message, /spans x 20 to 60, but the door \(collision\.door dx 0\) is the doorway from x -20 to 20/);
});

test('check says when the leaf is not in the front wall, in Blender\'s y too', () => {
  const w = doorLeafWarnings(doc({ dx: 0, dz: 2, facing: 'south' }), conv({ min: [-20, 0, 39], max: [20, 60, 41] }));
  assert.equal(w.length, 1);
  assert.match(w[0].message, /stands at z 40 \(Blender y -40\), but the door \(collision\.door dz 2\) is in the front wall at z 60 \(Blender y -60\)/);
});

test('check says when the leaf has no width to turn on', () => {
  const w = doorLeafWarnings(doc({ dx: 0, dz: 2, facing: 'south' }), conv({ min: [0, 0, 40], max: [1, 30, 80] }));
  assert.match(w[0].message, /is 1 units wide/);
});

test('check says when the leaf is much smaller than the game\'s 40 x 60 doors', () => {
  const small = doorLeafWarnings(doc({ dx: 0, dz: 2, facing: 'south' }), conv({ min: [-10, 0, 59], max: [10, 30, 61] }));
  assert.equal(small.length, 1);
  assert.match(small[0].message, /is 20 wide and 30 tall, much smaller than the game's doors, which are 40 wide and 60 tall/);
  assert.match(small[0].message, /x -20 to 20 for this door/);
  /* narrow but tall enough, and wide enough but short: each is said */
  assert.equal(doorLeafWarnings(doc({ dx: 0, dz: 2, facing: 'south' }), conv({ min: [-12, 0, 59], max: [12, 60, 61] })).length, 1);
  assert.equal(doorLeafWarnings(doc({ dx: 0, dz: 2, facing: 'south' }), conv({ min: [-20, 0, 59], max: [20, 40, 61] })).length, 1);
  /* a little under the game's size is fine: 30 x 45 is the line */
  assert.deepEqual(doorLeafWarnings(doc({ dx: 0, dz: 2, facing: 'south' }), conv({ min: [-15, 0, 59], max: [15, 45, 61] })), []);
});

test('a door on another side is refused, not measured: no leaf warning for it', () => {
  assert.deepEqual(doorLeafWarnings(doc({ dx: 1, dz: 0, facing: 'east' }), conv({ min: [20, 0, 59], max: [60, 60, 61] })), []);
});

test('a building without a leaf, or a shell, says nothing', () => {
  assert.deepEqual(doorLeafWarnings(doc({ dx: 0, dz: 2, facing: 'south' }), conv(null)), []);
  assert.deepEqual(doorLeafWarnings({ buildings: { a: { body: { shell: 'tailor' } } } }, conv({ min: [0, 0, 0], max: [1, 1, 1] })), []);
});
