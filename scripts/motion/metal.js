// Geometry checks independent of the rig. The lamp is rigid, so read it once
// in its local frame. Floor and doorway probes operate on actual vertices.
import { Box3, Matrix4, Ray, Triangle, Vector3 } from "three";
import { segmentGap } from "./measure.js";
import { patch } from "./skin.js";

function pointsOf(lamp, names) {
  const points = [];
  lamp.updateMatrixWorld(true);
  const inverse = lamp.matrixWorld.clone().invert();
  for (const name of names) {
    const part = lamp.getObjectByName(name);
    const local = new Matrix4().multiplyMatrices(inverse, part.matrixWorld);
    for (let i = 0; i < part.geometry.attributes.position.count; i++) {
      points.push(part.getVertexPosition(i, new Vector3()).applyMatrix4(local));
    }
  }
  return points;
}

// Signed Euclidean distance to an axis-aligned solid in the original plan.
// A negative distance is an actual vertex inside a box, a positive sample
// cannot exclude an edge or face crossing between vertices.
export function boxDistance(p, o) {
  const a = Math.max(o.min[0] - p.x, p.x - o.max[0]);
  const b = Math.max(o.min[1] - p.y, p.y - o.max[1]);
  const c = Math.max(o.min[2] - p.z, p.z - o.max[2]);
  return Math.hypot(Math.max(0, a), Math.max(0, b), Math.max(0, c)) + Math.min(0, Math.max(a, b, c));
}

export function lampProbe(lamp, solids = []) {
  const tin = pointsOf(lamp, ["tin"]);
  const metal = tin.concat(pointsOf(lamp, ["wire", "horn"]));
  const p = new Vector3(), center = new Vector3();
  const ring = tin.filter(p => p.y < -0.222);
  const nearby = [];
  return () => {
    const m = lamp.matrixWorld;
    let gap = Infinity, room = Infinity;
    for (const row of ring) gap = Math.min(gap, p.copy(row).applyMatrix4(m).y);
    if (solids.length) {
      center.set(0, -0.113, 0).applyMatrix4(m);
      nearby.length = 0;
      for (const box of solids) if (
        box.min[0] < center.x + 0.168 && box.max[0] > center.x - 0.168 &&
        box.min[2] < center.z + 0.168 && box.max[2] > center.z - 0.168 &&
        box.min[1] < center.y + 0.168 && box.max[1] > center.y - 0.168
      ) nearby.push(box);
      if (nearby.length) {
        for (const vertex of metal) {
          p.copy(vertex).applyMatrix4(m);
          for (const o of nearby) room = Math.min(room, boxDistance(p, o));
        }
      }
    }
    return { gap, room };
  };
}

// Centreline of the bent wire, running from the left ear on the housing to
// the right one in mm. Each span is compared with the triangles of the GLB
// hand. Only use this slower test at calibration samples.
const path = [
  [-53.50, -108, 0], [-53.83, -95, -0.17], [-50.67, -68.83, -0.92],
  [-43.42, -37, -1.33], [-34.92, -14.17, -0.92], [-25.33, -3.23, -0.08],
  [-13, 0.07, 0.50], [0.17, 0.23, 0.75], [13.83, 0.12, 0.03],
  [26.33, -3.70, -0.53], [35.92, -15.08, 0.03], [44.33, -38, 0.67],
  [51.17, -69.67, 0.17], [53.92, -95.17, 0],
].map(p => new Vector3(...p));
const bars = path.slice(1).map((b, i) => {
  const a = path[i];
  return {
    a, b, ray: new Ray(a, b.clone().sub(a).normalize()), length: a.distanceTo(b),
    box: new Box3().setFromPoints([a, b]).expandByScalar(5),
  };
});

export function wireSweep(root) {
  const skin = patch(root.getObjectByName("limbs"), n => /^(hand|f\d\d)_L$/.test(n));
  const inverse = new Matrix4();
  const tri = new Triangle(), point = new Vector3(), box = new Box3();
  function distance(a, b, c, bar) {
    const r = bar.a, s = bar.b;
    if (bar.ray.intersectTriangle(a, b, c, false, point) && r.distanceTo(point) < bar.length) return 0;
    tri.set(a, b, c);
    return Math.min(tri.closestPointToPoint(r, point).distanceTo(r),
      tri.closestPointToPoint(s, point).distanceTo(s),
      segmentGap(r, s, a, b), segmentGap(r, s, b, c), segmentGap(r, s, c, a));
  }
  return matrix => {
    const { points, triangles } = skin.read(inverse.copy(matrix).invert());
    const gaps = bars.map(() => Infinity);
    let cap = Infinity;
    for (const p of points) {
      p.multiplyScalar(1000);
      if (Math.hypot(p.x, p.z) < 19) cap = Math.min(cap, p.y + 57.297);
    }
    for (let i = 0; i < triangles.length; i += 3) {
      const a = points[triangles[i]], b = points[triangles[i + 1]], c = points[triangles[i + 2]];
      box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
      for (let j = 0; j < bars.length; j++) {
        if (box.intersectsBox(bars[j].box)) gaps[j] = Math.min(gaps[j], distance(a, b, c, bars[j]) - 1.55);
      }
    }
    return { gaps, cap };
  };
}
