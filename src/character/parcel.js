// The knitting cannot close through a packed shape. Sample the local
// item meshes once per arrangement. Store a support radius and a shoulder
// height at each station of the cut. The cloth follows the parcel. The
// parcel never follows a simulated wrinkle or a fingertip.
import { Matrix4, Vector3 } from "three";
import { SMALL } from "../pile.js";
import { U, CUT, ease } from "./pattern.js";

const { max, min, round, PI, sqrt, atan2, exp } = Math;
const angle = U / (PI * 2);

export function parcel(food, scale) {
  const p = new Vector3(), s = new Vector3().setScalar(scale * SMALL);
  const pack = new Matrix4(), origin = new Matrix4(), local = new Matrix4();
  const hull = new Float32Array(U), high = new Float32Array(U);
  const radius = hull.slice(), top = high.slice(), ready = high.slice(), swell = high.slice();
  const arc = Float32Array.from({ length: 15 }, (_, k) => exp(-((k - 7) ** 2) * .054));
  let active = false;
  function visit(m) {
    const vertices = m.geometry?.attributes.position;
    if (!vertices) return;
    local.multiplyMatrices(origin, m.matrixWorld);
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyMatrix4(local);
      const r = sqrt(p.x * p.x + p.z * p.z);
      if (r < .008) continue;
      const j = (U + round((atan2(p.z, p.x) + CUT) * angle)) % U;
      hull[j] = max(hull[j], r);
      high[j] = max(high[j], p.y * ease(r, .008, .024));
    }
  }
  function fit(heap) {
    hull.fill(0);
    high.fill(0);
    for (const it of heap.list) {
      const obj = food.get(it.name);
      p.set(it.x, it.y, it.z).multiplyScalar(scale);
      pack.compose(p, it.q, s);
      obj.updateWorldMatrix(true, true);
      origin.copy(obj.matrixWorld).invert().premultiply(pack);
      obj.traverse(visit);
    }
    // Taper the tension on either side of each protrusion, with a little
    // room for the thickness of the cloth and the sparsity of the samples.
    for (let j = 0; j < U; j++) {
      let r = 0, h = 0;
      for (let i = -7; i <= 7; i++) {
        const l = (j + i + U) % U, a = arc[i+7];
        r = max(r, hull[l] - .00023 * i*i);
        h = max(h, high[l] * (.72 + .28 * a));
      }
      radius[j] = min(.055, r + .0028);
      top[j] = h;
    }
  }
  function settle(dt, first, bed, spread) {
    const fast = first || !active || spread < .4;
    const smooth = 1 - exp(-dt / .125);
    for (let i = 0; i < U; i++) {
      const to = bed + top[i];
      ready[i] += (to - ready[i]) * (fast || to >= ready[i] ? 1 : smooth);
      swell[i] += (radius[i] - swell[i]) * (fast || radius[i] >= swell[i] ? 1 : smooth);
    }
    active = true;
  }
  return { fit, settle, top: ready, radius: swell };
}
