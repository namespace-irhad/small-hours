// Unit-aware motion inspection shared by the repeatable studio takes and Node.
// This file is never imported by the game.
import { Vector3 } from "three";

export const degrees = 180 / Math.PI;
const down = new Vector3(0, -1, 0), forward = new Vector3(0, 0, -1);
const up = new Vector3(0, 1, 0);
export const flex = (a, b, c) => b.clone().sub(a).angleTo(c.clone().sub(b)) * degrees;
const local = (a, b, q) => b.clone().sub(a).applyQuaternion(q.clone().invert());
export const left = i => i ? "R" : "L";

export function legAngles(hip, knee, ankle, pelvisTurn, footTurn) {
  const u = local(hip, knee, pelvisTurn), f = local(knee, ankle, footTurn);
  const axis = ankle.clone().sub(hip).normalize();
  const bend = knee.clone().sub(hip);
  bend.addScaledVector(axis, -bend.dot(axis));
  const sign = bend.dot(forward.clone().applyQuaternion(footTurn)) >= 0 ? 1 : -1;
  return {
    hip: Math.atan2(-u.z, -u.y) * degrees,
    hipSide: Math.atan2(u.x, Math.hypot(u.y, u.z)) * degrees,
    knee: sign * flex(hip, knee, ankle),
    ankle: Math.atan2(f.z, -f.y) * degrees,
    ankleSide: Math.atan2(f.x, Math.hypot(f.z, f.y)) * degrees,
  };
}

export function armAngles(shoulder, elbow, wrist, chestTurn, handTurn, rest) {
  const humerus = elbow.clone().sub(shoulder);
  const angles = {
    shoulder: down.clone().applyQuaternion(chestTurn).angleTo(humerus) * degrees,
    elbow: flex(shoulder, elbow, wrist),
  };
  if (rest) {
    const forearm = local(elbow, wrist, handTurn).normalize();
    const fingers = new Vector3(...rest.forward).normalize();
    angles.wrist = forearm.angleTo(fingers) * degrees;
    const side = new Vector3(...rest.side).normalize();
    angles.wristSide = Math.asin(Math.min(1, Math.abs(side.dot(forearm)))) * degrees;
  }
  return angles;
}

// Shortest distance between two finite segments, including endpoint and
// parallel cases. Compare bone capsules as an early warning, then inspect skin.
export function segmentGap(p, q, r, s) {
  const a = q.clone().sub(p), b = s.clone().sub(r), d = p.clone().sub(r);
  const aa = a.lengthSq(), bb = b.lengthSq(), ab = a.dot(b);
  const ad = a.dot(d), bd = b.dot(d), det = aa * bb - ab * ab;
  const unit = x => Math.max(0, Math.min(1, x));
  let t = det > 1e-12 * aa * bb ? unit((ab * bd - bb * ad) / det) : 0;
  const u = bb ? unit((ab * t + bd) / bb) : 0;
  t = aa ? unit((ab * u - ad) / aa) : 0;
  return d.addScaledVector(a, t).addScaledVector(b, -u).length();
}

// A weighted landmark estimate. These visual rigs have no density or forces.
// Place each limb's mass along its segment. Include an optional external load.
export function massCenter(bones, loads = []) {
  const hips = bones.pelvis ?? bones.hips;
  const sum = new Vector3();
  let total = 0;
  const add = (p, w) => {
    if (p) {
      sum.addScaledVector(p, w);
      total += w;
    }
  };
  const segment = (start, end, mass) => {
    if (start && end) {
      add(start, mass * 0.56);
      add(end, mass * 0.44);
    }
  };
  add(hips, 0.23);
  add(bones.chest, 0.27);
  add(bones.head, 0.08);
  for (const suffix of ["_L", "_R"]) {
    const at = name => bones[name + suffix];
    segment(at("thigh"), at("shin"), 0.10);
    segment(at("shin"), at("foot"), 0.045);
    segment(at("foot"), at("toes"), 0.015);
    segment(at("arm1"), at("fore1"), 0.027);
    segment(at("fore1"), at("hand"), 0.017);
    add(at("hand"), 0.006);
  }
  for (const [at, mass] of loads) add(at, mass);
  return sum.divideScalar(total);
}

// Convex outline in the floor plane. Excludes the airborne foot.
function hull(points) {
  const half = ordered => {
    const h = [];
    for (const p of ordered) {
      while (h.length > 1 && cross(h.at(-2), h.at(-1), p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  const sorted = points.slice().sort((a, b) => a.x - b.x || a.z - b.z);
  return [...half(sorted), ...half(sorted.reverse())];
}
function cross(a, b, c) {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

export function supportError(points, center) {
  if (points.length < 3) return null;
  const edges = hull(points);
  if (edges.length < 3) return null;
  let outside = false, gap = Infinity;
  for (let j = 0; j < edges.length; j++) {
    const a = edges[j], b = edges[(j + 1) % edges.length];
    outside ||= cross(a, b, center) < 0;
    const dx = b.x - a.x, dz = b.z - a.z;
    const x = center.x - a.x, z = center.z - a.z;
    const t = Math.min(1, Math.max(0, (x * dx + z * dz) / (dx * dx + dz * dz)));
    gap = Math.min(gap, Math.hypot(x - dx * t, z - dz * t));
  }
  return outside ? gap : 0;
}

export function soleCorners(foot, yaw, width, heel, toe) {
  const points = [];
  for (const x of [-width, width]) for (const z of [heel, toe]) {
    points.push(new Vector3(x, 0, z).applyAxisAngle(up, yaw).add(foot));
  }
  return points;
}

export const envelopes = {
  hip: [-30, 135], knee: [3, 145], ankle: [-60, 32],
  shoulder: [0, 165], elbow: [3, 150], wrist: [0, 60], wristSide: [0, 35],
};

// Rate-independent extrema, nearest-rank p95, outlier counts and timestamps.
// Keep angular traces private to one run. Empty channels stay absent.
export function recorder(limits = envelopes, keep = false) {
  const channels = new Map(), last = new Map(), trace = [];
  let time = 0, dt = 0, frame;
  const row = (key, value, side) => {
    if (!Number.isFinite(value)) throw Error(key + " invalid at " + time + " " + (side ?? ""));
    let c = channels.get(key);
    if (!c) {
      c = { values: [], out: 0 };
      channels.set(key, c);
    }
    c.values.push(value);
    if (!c.min || c.min.value > value) c.min = { value, time, side };
    if (!c.max || c.max.value < value) c.max = { value, time, side };
    if (limits[key] && (value < limits[key][0] || value > limits[key][1])) {
      c.out++;
      c.first ??= { value, time, side };
    }
    if (keep) frame[side ? key + "_" + side : key] = value;
  };
  return {
    begin(t, delta, state = {}) {
      time = t;
      dt = delta;
      if (keep) trace.push(frame = { time, ...state });
    },
    row, trace,
    cut() { last.clear(); },
    rows(values, side) {
      for (const [key, value] of Object.entries(values)) row(key, value, side);
    },
    // Linear rates in reference lengths/s. Quaternion rates in degrees/s.
    follow(key, point, length = 1, side, switching = false) {
      const token = key + (side ?? ""), prev = last.get(token);
      if (prev && dt > 0) {
        if (point.isQuaternion) {
          row(key + "Rate", point.angleTo(prev) * degrees / dt, side);
        } else {
          const step = point.distanceTo(prev) / length;
          row(key + "Speed", step / dt, side);
          if (switching) row(key + "Switch", step, side);
          if (point.isVector3) row(key + "Vertical", Math.abs(point.y - prev.y) / length / dt, side);
        }
        prev.copy(point);
      } else last.set(token, point.clone());
    },
    finish() {
      const result = {};
      for (const [name, c] of channels) {
        const n = c.values.length;
        c.values.sort((a, b) => a - b);
        const pick = q => c.values[Math.ceil(q * n) - 1];
        result[name] = { n, min: c.min, p50: pick(0.5), p95: pick(0.95), max: c.max, out: c.out, first: c.first };
      }
      return result;
    },
  };
}

export function* timeline(duration, rate) {
  const pattern = rate === "jitter" ? [1 / 24, 1 / 90, 1 / 60, 1 / 120, 1 / 30, 1 / 75]
    : rate === "hitch" ? [0.1, 1 / 60, 1 / 60, 1 / 60, 1 / 120, 1 / 30, 1 / 60]
    : rate === "paused" ? [1 / 60, 1 / 60, 1 / 60, 1 / 60, 0.0001, 0.0001, 0.0001, 0.0001]
    : [1 / rate];
  if (pattern.some(dt => !(dt > 0 && dt <= 0.1))) throw Error("Invalid rig rate " + rate);
  let t = 0, frame = 0;
  while (t < duration - 1e-9) {
    const dt = Math.min(duration - t, pattern[frame % pattern.length]);
    t += dt;
    yield { t, dt, frame: ++frame };
  }
}
