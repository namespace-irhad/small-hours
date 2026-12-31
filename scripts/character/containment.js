// A cut at each azimuth through the actual triangles. Compare packed
// vertices to the outermost radius at their height. Good for finding a
// piece sticking out of the side. The opening itself is left uncovered.
import { section } from "./section.js";
import { Vector3 } from "three";
import { U, V } from "../../src/character/pattern.js";

const W = U + 1, N = V * W;
const { sin, cos, atan2, PI, sqrt, round, min, max } = Math;

export function containment(actor, samples = 384) {
  const sack = actor.hands.object.getObjectByName("sack");
  const position = section(sack, "sack");
  const tri = sack.geometry.index.array.subarray(0, sack.geometry.userData.pattern.sack.length);
  const p = new Vector3();
  const X = new Float64Array(N), Y = X.slice(), Z = X.slice(), theta = X.slice();
  // 0.5 mm sections over 200 mm of real height.
  const H = 400, M = samples, tm = M / (2 * PI);
  const wall = new Float32Array(H * M), top = new Int32Array(M);
  const radius = new Float64Array(2), height = new Float64Array(2);
  function edge(i, j, c, s, k) {
    const a = Z[i] * c - X[i] * s, b = Z[j] * c - X[j] * s;
    if ((a >= 0) === (b >= 0)) return k;
    const t = a / (a - b);
    height[k] = Y[i] + t * (Y[j] - Y[i]);
    radius[k] = (X[i] + t * (X[j] - X[i])) * c + (Z[i] + t * (Z[j] - Z[i])) * s;
    return k + 1;
  }
  function arc(a, b) {
    if (a - b > .5 * M) return a - M;
    if (a - b < -.5 * M) return a + M;
    return a;
  }
  function read(centre) {
    wall.fill(0);
    top.fill(0);
    for (let i = 0; i < N; i++) {
      X[i] = (position.getX(i) - centre.x) * 1000;
      Y[i] = (position.getY(i) - centre.y) * 2000;
      Z[i] = (position.getZ(i) - centre.z) * 1000;
      theta[i] = atan2(Z[i], X[i]) * tm;
    }
    for (let i = 0; i < tri.length; i += 3) {
      const a = tri[i], b = tri[i + 1], d = tri[i + 2];
      const j = theta[a], k = arc(theta[b], j), l = arc(theta[d], j);
      const end = max(j, k, l);
      for (let h = Math.ceil(min(j, k, l)); h <= end; h++) {
        const c = cos(h / tm), s = sin(h / tm);
        let m = edge(a, b, c, s, 0);
        m = edge(b, d, c, s, m);
        if (edge(d, a, c, s, m) !== 2) continue;
        const u = (h + M) % M;
        const y0 = height[0], y1 = height[1], r0 = radius[0], r1 = radius[1];
        for (let y = max(0, round(min(y0, y1))); y <= min(H - 1, round(max(y0, y1))); y++) {
          const t = min(1, max(0, (y - y0) / (y1 - y0 || 1)));
          const r = r0 + t * (r1 - r0);
          const at = u * H + y;
          if (r > wall[at]) {
            wall[at] = r;
            if (y > top[u]) top[u] = y;
          }
        }
      }
    }
  }
  return function measure(stride = 1) {
    const pack = actor.hands.inspector;
    if (!pack?.nest.visible) return [];
    const centre = pack.inspection.centre;
    read(centre);
    const list = [];
    for (const it of actor.game.player.bag) {
      const name = it.name, root = actor.food.get(name);
      if (!root || !root.visible || name === pack.out?.act) continue;
      root.updateMatrixWorld(true);
      let seen = 0, out = 0, worst = 0, over = 0, missing = 0, worstAt;
      root.traverse(mesh => {
        if (!mesh.isMesh || !mesh.visible) return;
        const g = mesh.geometry.attributes.position;
        for (let i = 0; i < g.count; i += stride) {
          p.fromBufferAttribute(g, i).applyMatrix4(mesh.matrixWorld).sub(centre).multiplyScalar(1000);
          const angle = (round(atan2(p.z, p.x) * tm) + M) % M;
          const y = round(2 * p.y);
          seen++;
          if (!top[angle]) { missing++; continue; }
          if (y > top[angle] + 1) { over++; continue; }
          let bound = 0;
          for (let step = max(y - 1, 0); step <= min(H - 1, y + 1); step++) {
            bound = max(bound, wall[angle * H + step]);
          }
          if (!bound) { missing++; continue; }
          const excess = sqrt(p.x * p.x + p.z * p.z) - bound;
          if (excess > .5) out++;
          if (excess > worst) {
            worst = excess;
            worstAt = p.toArray().map(x => round(10 * x) / 10);
          }
        }
      });
      list.push({ name, seen, out, over, missing, worst: round(worst * 100) / 100, worstAt });
    }
    return list;
  };
}
