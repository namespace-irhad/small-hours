// Check the two shells of each cuff against the actual moving forearm.
// Cast out from the arm's axis through each skinned vertex. The furthest
// crossing is the outside. A negative clearance there means visible skin.
// Limit the test to below the folded lip, leaving the bare wrist free.
import { Ray, Vector3 } from "three";

export function wrists(hands) {
  const skin = hands.object.getObjectByName("arms"), sleeve = hands.object.getObjectByName("sleeves");
  const { skinIndex, skinWeight } = skin.geometry.attributes;
  const { uv } = sleeve.geometry.attributes;
  const p = new Vector3(), axis = new Vector3(), hit = new Vector3(), ray = new Ray();
  const attrs = Array.from({ length: uv.count }, () => ({ at: new Vector3(), z: 0 }));
  const two = {};
  for (const name of ["L", "R"]) {
    const vertices = [], cloth = [], triangles = [];
    for (let i = 0; i < skinIndex.count; i++) {
      let best = 0;
      for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, best)) best = j;
      const bone = skin.skeleton.bones[skinIndex.getComponent(i, best)].name;
      if (bone === "fore1_" + name || bone === "fore2_" + name) vertices.push(i);
    }
    const include = i => uv.getY(i) < .27 && (uv.getX(i) < .5) === (name === "L");
    for (let i = 0; i < uv.count; i++) if (include(i)) cloth.push(i);
    const I = sleeve.geometry.index.array;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2];
      if (include(a) && include(b) && include(c)) triangles.push({ a: attrs[a], b: attrs[b], c: attrs[c] });
    }
    two[name] = { vertices, cloth, triangles };
  }
  return name => {
    const { vertices, cloth, triangles } = two[name], wrist = hands.bones["hand_" + name];
    axis.subVectors(hands.bones["fore1_" + name], wrist).normalize();
    for (const i of cloth) {
      const pt = attrs[i];
      sleeve.getVertexPosition(i, pt.at).applyMatrix4(sleeve.matrixWorld).sub(wrist);
      pt.z = pt.at.dot(axis);
    }
    let minimum = Infinity, seen = 0, lost = 0, at = 0, inside = 0;
    for (const i of vertices) {
      skin.getVertexPosition(i, p).applyMatrix4(skin.matrixWorld).sub(wrist);
      const z = p.dot(axis);
      if (z < .0102 || z > .0177) continue;
      ray.origin.copy(axis).multiplyScalar(z);
      const radius = ray.direction.subVectors(p, ray.origin).length();
      ray.direction.normalize();
      let out = 0;
      for (const { a, b, c } of triangles) {
        if (z < Math.min(a.z, b.z, c.z) || z > Math.max(a.z, b.z, c.z)) continue;
        if (ray.intersectTriangle(a.at, b.at, c.at, false, hit))
          out = Math.max(out, hit.distanceTo(ray.origin));
      }
      if (out === 0) { lost++; continue; }
      const d = out - radius;
      if (d < 0) inside++;
      if (d < minimum) { minimum = d; at = z; }
      seen++;
    }
    if (seen < 40) throw Error("Too few skin samples on the " + name + " wrist");
    return { mm: Math.round(1e5 * minimum) / 100, at: Math.round(1e5 * at) / 100, seen, lost, inside };
  };
}
