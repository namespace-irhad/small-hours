// Supplement the bearing surface in the game planner with samples of
// the other sides of the digits. In particular the nail-side of a curled
// forefinger may foul the case of a watch during a precision grip.
// The sparse solver and the skeleton stay untouched.
import { Vector3 } from "three";

export function fingerShell(mesh, hand) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const roots = mesh.skeleton.bones.map((bone, index) => {
    const m = /^f([1-5])([1-3])_([LR])$/.exec(bone.name);
    if (!m || m[3] !== hand.s) return null;
    const base = new Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[index].clone().invert());
    return { base, i: Number(m[1]) - 1, j: Number(m[2]) - 1 };
  });
  const bins = hand.bones.map(a => a.map(() => new Map()));
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    let id = 0;
    for (let j = 1; j < 4; j++) {
      if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, id)) id = j;
    }
    const root = roots[skinIndex.getComponent(i, id)];
    if (!root || skinWeight.getComponent(i, id) < .61) continue;
    point.fromBufferAttribute(position, i).sub(root.base);
    const key = point.toArray().map(v => Math.round(v / .00057)).join();
    const bin = bins[root.i][root.j];
    if (!bin.has(key)) bin.set(key, point.clone());
  }
  return bins.map(f => f.map(l => [...l.values()]));
}
