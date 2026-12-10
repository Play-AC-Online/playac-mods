// @ts-nocheck: plain JS the frontend imports (svelte-check reads .mjs it imports)
/* villager-joints.mjs - the villager rig's joint names.
 *
 * One hierarchy every species shares (26 joints; the drawn parts' names are the
 * game's own display lists', the rest are ours). A file of its own with no
 * imports, so the model viewer's "Save rig" (rig.mjs in the browser) can use
 * it: acm.mjs reads a JSON file with node:fs and re-exports these. */
export const VILLAGER_JOINT_NAMES = Object.freeze([
  'root', 'base', 'Lleg', 'Lfoot1', 'Lfoot2', 'Lfoot3', 'Rleg', 'Rfoot1', 'Rfoot2', 'Rfoot3',
  'tail_root', 'tail1', 'tail2', 'chest', 'Lshoulder', 'Larm1', 'Larm2', 'Rshoulder', 'Rarm1', 'Rarm2',
  'hand', 'neck', 'mouth_root', 'mouth', 'head', 'head_end',
]);
