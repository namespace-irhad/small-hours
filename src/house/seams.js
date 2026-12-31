import { BufferAttribute } from "three";
import { breakWall } from "../title/wall.js";
// Where two models by different hands meet there was a joint one could see through. The edge of one
// is pushed on until it lies under the other.
const EDGE = {
  // The boards of the two doorways, in the middle of the wall.
  pantry: (v) => sill(v, 2.0, 3.1), bedroom: (v) => sill(v, -1.8, -0.6),
};
const sill = (v, from, to) => { if (v.x < -3.816 || v.x > -3.79 || v.z < from || v.z > to) return false; v.x = -3.784; return true; };
export function seams(name, object) {
  breakWall(name, object); // the hole over which the name is cut
  const push = EDGE[name];
  if (!push) return;
  for (const mesh of object.children) {
    const at = mesh.geometry?.attributes.position;
    if (!at) continue;
    mesh.updateMatrix();
    const back = mesh.matrix.clone().invert(), v = mesh.position.clone(), what = (mesh.userData.name ?? mesh.name).split(".")[0];
    // The file has small whole numbers that end at the edge of the mesh: beyond it they would wrap round.
    const free = new BufferAttribute(new Float32Array(at.count * 3), 3);
    let some = false;
    for (let i = 0; i < at.count; i++) {
      if (push(v.fromBufferAttribute(at, i).applyMatrix4(mesh.matrix), what)) (some = true), v.applyMatrix4(back);
      else v.fromBufferAttribute(at, i);
      free.setXYZ(i, v.x, v.y, v.z);
    }
    if (some) mesh.geometry.setAttribute("position", free), mesh.geometry.computeBoundingSphere(), mesh.geometry.computeBoundingBox();
  }
}
