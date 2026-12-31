// One drawcord follows a closed neck, then emerges from alternate eyelets.
// Match the hole centres on the cut in art/character/canvas.py. Both ends
// exit towards his waist. The cord never takes a shortcut across the well.
import { Vector3 } from "three";
import { U, NECK, ease } from "./pattern.js";
import { tape, shuttle } from "./tape.js";

const stops = [44, 50, 56, 62, 68, 74, 81, 88, 95, 102, 109, 116, 123, 130, 136];
const { min, max, PI, sin, cos, ceil, exp } = Math;
const V = () => new Vector3();
const tau = PI * 2, L = 8, N = (stops.length - 1) * L;
const theta = Float32Array.from({ length: N + 1 }, (_, i) => {
  const a = min(stops.length - 2, (i / L) | 0);
  return stops[a] + (stops[a + 1] - stops[a]) * (i / L - a);
});
const bend = Float32Array.from(theta, (_, i) => {
  const wind = sin(PI * (i / L));
  return wind / (.29 + .71 * Math.abs(wind));
});
const tauCos = Float32Array.from(theta, u => cos(tau * u / U));
const tauSin = Float32Array.from(theta, u => sin(tau * u / U));
const rope = (i, t) => [shuttle(i, 9), .6686 + .079 * t];

function hanger(part, side) {
  const K = 11;
  const tail = tape(part, K, "end", 7, (i, t) => [shuttle(i, 5), .669 + .078 * t]);
  const { path, radius } = tail, at = V(), out = V(), axis = V(), normal = V();
  const v = path.map(V), prev = path.map(V), anchor = V(), here = V(), dir = V();
  let last = null, segment = 0;
  const u = side ? stops.at(-1) : stops[0], start = side ? N : 0;
  // A ragged overhand knot and a short tail.
  radius.set([.79, .78, .73, .7, .71, .73, .76, 1.32, 1.49, .93, .48]);
  for (let i = 0; i < K; i++) radius[i] *= .001;
  return function step(rope, dt, opened, floor, on) {
    const goal = rope[start], distance = side ? .029 : .036;
    const length = (distance - .015 * opened) / (K - 1);
    on(u, NECK, .001, at, normal);
    axis.subVectors(goal, rope[start + (side ? -1 : 1)]).normalize();
    axis.addScaledVector(normal, .62).setY(-1.8).normalize();
    if (!last || dt > .14 || anchor.distanceToSquared(goal) > .0056) {
      for (let i = 0; i < K; i++) {
        path[i].copy(goal).addScaledVector(axis, i * length);
        path[i].y = max(path[i].y, floor + radius[i]);
        v[i].setScalar(0);
      }
      anchor.copy(goal);
      last = true;
      segment = length;
    }
    // Follow even a coarse rendering step with short constrained updates.
    const duration = min(.1, max(.0001, dt));
    const n = ceil(120 * duration), h = duration / n, damp = exp(-h * 5.9);
    for (let s = 1; s <= n; s++) {
      path[0].lerpVectors(anchor, goal, s / n);
      const spacing = segment + (length - segment) * s / n;
      for (let i = 1; i < K; i++) {
        const p = path[i];
        prev[i].copy(p);
        v[i].y -= 9.8 * h;
        p.addScaledVector(v[i], h);
      }
      // The little stop lies against the cloth and points away from the
      // fold. The remaining tips are free to swing with the wearer's gait.
      here.copy(path[0]).addScaledVector(axis, spacing);
      path[1].lerp(here, 1 - exp(-h * 54));
      for (let pass = 0; pass < 4; pass++) {
        for (let i = K - 1; i > 0; i--) {
          const a = path[i - 1], b = path[i];
          dir.subVectors(b, a);
          const len = dir.length();
          if (len < 1e-8) continue;
          dir.multiplyScalar((len - spacing) / len * (i === 1 ? 1 : .5));
          if (i > 1) a.add(dir);
          b.sub(dir);
        }
      }
      for (let i = 1; i < K; i++) {
        const a = path[i - 1], p = path[i];
        dir.subVectors(p, a).setLength(spacing);
        p.copy(a).add(dir);
        // Project only onto the local free side. A large turn can put the
        // neck over a folded tail. Limit the correction to the available yarn.
        on(u, NECK + i * spacing / .00254, radius[i] + .0001, at, out);
        const off = dir.subVectors(p, at).dot(out);
        if (off < 0) {
          p.addScaledVector(out, min(-off, .65 * spacing));
          p.sub(a).setLength(spacing).add(a);
        }
        p.y = max(floor + radius[i] + .0001, p.y);
        v[i].subVectors(p, prev[i]).multiplyScalar(damp / h).clampLength(0, 1.52);
      }
    }
    segment = length;
    anchor.copy(goal);
    tail.sweep(normal);
  };
}

// Find the support of the gathered folds about the neck. Relative angular
// position is carried through the entire opening. The earlier two-wrap
// path crossed the opening as it changed its winding number.
function cinch() {
  const centre = V(), axis = V(), right = V(), front = V(), p = V(), dir = V();
  const k = 32, width = new Float32Array(k);
  function wrap(at) {
    centre.setScalar(0);
    axis.setScalar(0);
    right.setScalar(0);
    for (let i = 0; i < U; i++) {
      const n = 3 * (NECK * U + i);
      p.fromArray(at, n);
      centre.add(p);
      axis.add(p);
      right.addScaledVector(p, cos(tau * i / U));
      axis.sub(p.fromArray(at, n + 3 * U * 4));
    }
    centre.multiplyScalar(1 / U);
    axis.normalize();
    right.addScaledVector(axis, -right.dot(axis)).normalize();
    front.crossVectors(right, axis);
    for (let j = 0; j < k; j++) {
      const a = tau * j / k;
      dir.copy(right).multiplyScalar(cos(a)).addScaledVector(front, sin(a));
      let r = .002;
      for (let i = 3 * U * (NECK - 1); i < 3 * U * (NECK + 2); i += 3) {
        r = max(r, (at[i] - centre.x) * dir.x + (at[i+1] - centre.y) * dir.y + (at[i+2] - centre.z) * dir.z);
      }
      width[j] = r * .965 + .00059;
    }
  }
  function tighten(i, point, amount) {
    const u = theta[i] * k / U, j = u | 0, f = u - j;
    const r = width[j % k] * (1 - f) + width[(j + 1) % k] * f;
    p.copy(centre).addScaledVector(right, r * tauCos[i]).addScaledVector(front, r * tauSin[i]);
    p.addScaledVector(axis, .00037 * tauSin[i] + .00016 * bend[i]);
    point.lerp(p, amount);
  }
  return { wrap, tighten };
}

export function drawcord(part) {
  const cord = tape(part, N + 1, "cord", 7, rope);
  const tie = cinch(), ends = [hanger(part, false), hanger(part, true)];
  const normal = V(), guide = V();
  return function draw(at, open, floor, dt, on) {
    const tight = 1 - ease(open, .09, .76);
    if (tight > 0) tie.wrap(at);
    for (let i = 0; i <= N; i++) {
      const hole = !i || i === N;
      const p = cord.path[i];
      const out = hole ? .00087 : .00096 * bend[i];
      on(theta[i], NECK, out, p, normal);
      if (!i) guide.copy(normal);
      if (tight > 0) tie.tighten(i, p, tight);
      const r = .000701 + .000146 * tight + .00007 * Math.abs(bend[i]);
      cord.radius[i] = r;
      p.y = max(floor + r, p.y);
    }
    cord.sweep(guide);
    for (const tip of ends) tip(cord.path, dt, open, floor, on);
  };
}
