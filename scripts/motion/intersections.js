// Test the skinned body, independent of the arm solver's avoidance
// capsules. Coarse mode keeps one surface vertex per bind-space cell.
// Dense mode reads all vertices on every sixth handling sample.
import { Matrix4, Vector3 } from "three";
const mm = 1000;

function patch(mesh, cell) {
  const point = new Vector3(), keys = new Set(), samples = [];
  const position = mesh.geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    if (cell) {
      mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
      const key = point.toArray().map(v => Math.floor(v / cell)).join("/");
      if (keys.has(key)) continue;
      keys.add(key);
    }
    samples.push(i);
  }
  return { mesh, samples, point };
}

export function intersections(figure, hands, dense) {
  const fields = {
    headDepthMM: ["headskin", "headcloth"],
    clothDepthMM: ["cloth", "skin"],
    sleeveDepthMM: ["sleeves"],
  };
  const parts = Object.entries(fields).map(([key, names]) => [key, names.map(name => {
    const mesh = (name === "sleeves" ? hands : figure).object.getObjectByName(name);
    return patch(mesh, dense ? 0 : 0.0035);
  })]);
  const world = new Matrix4();
  let i = 0;
  return (m, shape, inverse) => {
    if (i++ % (dense ? 6 : 2)) return;
    const { lo, hi } = shape;
    for (const [key, group] of parts) {
      let worst = 0;
      for (const { mesh, samples, point } of group) {
        world.multiplyMatrices(inverse, mesh.matrixWorld);
        for (const index of samples) {
          const p = mesh.getVertexPosition(index, point).applyMatrix4(world);
          if (p.x < lo.x || p.y < lo.y || p.z < lo.z ||
              p.x > hi.x || p.y > hi.y || p.z > hi.z) continue;
          worst = Math.max(worst, -shape.away(p));
        }
      }
      m.row(key, worst * mm);
    }
  };
}
