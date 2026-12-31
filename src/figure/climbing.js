// Crossing a lip is not a long level step. Keep the point of support
// away from the edge until the toes have cleared the height of the tread.
// The rules supply the path and time of the climb, including small hops.
import { Vector3 } from "three";
import { PI, abs, atan2, clamp, cos, hypot, leg, max, min, mix, sin, smooth, wrap } from "./motion.js";

export function climbingFeet(gait, ground, face) {
  const origin = new Vector3(), along = new Vector3(), across = new Vector3();
  let marks = null, time = 0, lip = 0, height = 0, way = 0, lastY = 0;
  function reset() {
    marks = null;
    time = 0;
  }
  function begin(climb, next) {
    const { from, to } = climb, delta = to.y - from.y;
    way = atan2(from.x - to.x, from.z - to.z);
    origin.copy(from);
    along.set(-sin(way), 0, -cos(way));
    across.set(cos(way), 0, -sin(way));
    // The first interpolation sample can have a partial to.y value.
    // Read the same support the grounded pose will find at the end.
    height = (ground(to.x, to.z, to.y) ?? ground(to.x, to.z, to.y + max(0.036, delta)) ?? to.y) - from.y;
    if (height < 0.001) height = delta;
    lip = face(from, way, from.y, from.y + height) ?? 0.05;
    const first = gait.feet.find(f => f.lifted)?.side ?? next;
    const depth = hypot(from.x - to.x, from.z - to.z);
    marks = gait.feet.map(f => {
      const lead = f.side === first, k = f.side;
      const start = f.at.clone().sub(origin);
      const list = [{ u: 0, v: 0, z: start.dot(along), x: start.dot(across),
        y: start.y + f.high, angle: f.solved ?? f.angle, yaw: f.yaw, kind: null }];
      const hold = (u, v, ratio) => list.push({
        u, v, z: lip - 0.00664, x: k * 0.021, y: ratio * height,
        angle: 0.118, yaw: way - k * 0.052, kind: "wall",
      });
      const step = (u, v, z) => list.push({
        u, v, z, x: k * 0.015, y: height, angle: 0, yaw: way - k * 0.12, kind: "top",
      });
      if (height > leg * 0.82 && !climb.hop) {
        // At least one shoe stays against the log as his arms pull.
        if (lead) {
          hold(0.016, 0.165, 0.295);
          hold(0.32, 0.451, 0.753);
          step(0.566, 0.745, lip + 0.022);
        } else {
          hold(0.165, 0.32, 0.542);
          hold(0.451, 0.566, 0.896);
          step(0.745, 0.944, depth + 0.006);
        }
      } else if (lead) step(0.012, 0.345, lip + 0.022);
      else step(0.345, 0.827, depth + 0.003);
      return list;
    });
  }

  function climbTo(f, out) {
    const list = marks[f.side < 0 ? 0 : 1];
    let i = 1;
    while (i < list.length - 1 && time > list[i + 1].u) i++;
    const a = list[i - 1], b = list[i];
    const t = clamp((time - b.u) / (b.v - b.u));
    const pop = sin(PI * t) ** 2;
    const up = b.kind === "top";
    const u = up ? smooth(0.16, 1, t) : smooth(0, 1, t);
    const y = mix(a.y, b.y, smooth(0, up ? 0.451 : 0.9, t)) + pop * (up ? 0.009 : 0.0037);
    let z = mix(a.z, b.z, u);
    if (!up) z -= 0.005 * pop;
    else if (y < height + 0.001 && t < 0.5) z = min(z, lip - 0.008);
    out.copy(origin).addScaledVector(along, z).addScaledVector(across, mix(a.x, b.x, u) + f.side * pop * 0.004);
    out.y += y;
    out.yaw = a.yaw + wrap(b.yaw - a.yaw) * u;
    out.pitch = mix(a.angle, b.angle, smooth(0, 0.84, t)) - pop * (up ? 0.19 : 0.087);
    out.wall = mix(a.kind === "wall" ? 1 : 0, b.kind === "wall" ? 1 : 0, u);
    out.hold = t === 1 ? b.kind : t === 0 ? a.kind : null;
    out.t = 0;
  }

  function fall(f, out) {
    const dz = -0.016 - 0.006 * f.side;
    out.copy(origin).addScaledVector(across, f.side * 0.017).addScaledVector(along, -dz);
    out.y += 0.004 - 0.003 * f.side;
    out.t = 0.029;
  }
  function place(s, p) {
    const climb = s.climb || s.hop;
    if (climb) {
      if (!marks || climb.t < time || abs(climb.from.y - lastY) > 0.014 || climb.to.y > lastY + height + 0.001) begin(climb, p.foot);
      time = climb.t;
      lastY = climb.from.y;
      return climbTo;
    }
    reset();
    if (s.grounded) return null;
    origin.copy(p);
    along.set(-sin(s.yaw), 0, -cos(s.yaw));
    across.set(cos(s.yaw), 0, -sin(s.yaw));
    return fall;
  }
  return { place, reset };
}
