// Moves a point and a heading the way such an old body can: slowly up to speed,
// slowly round, slowly to a stop. For the mind, or for a film.
import { abs, atan2, clamp, cos, hypot, min, max, sign, sin, sqrt, wrap } from "./maths.js";
export const LIMITS = { walk: 0.45, hurry: 0.75, push: 0.35, turn: 0.75, turnPush: 1.2 };
export function makeSteer({ x = 0, z = 0, heading = 0, speed = LIMITS.walk } = {}) {
  const s = { x, z, heading, speed: 0, spin: 0, top: speed, goal: null, want: heading, there: true };
  s.to = (x, z, through = false) => { s.goal = { x, z, through }; s.there = false; };
  s.face = (h) => { s.goal = null; s.want = h; s.there = false; };
  s.stop = () => { s.goal = null; s.want = s.heading + (s.spin * abs(s.spin)) / (2 * LIMITS.turnPush); };
  s.update = (dt) => {
    let want = 0, left = 0;
    if (s.goal) {
      const dx = s.goal.x - s.x, dz = s.goal.z - s.z, far = hypot(dx, dz);
      if (far > 0.06) s.want = atan2(-dx, -dz);
      left = far; const off = abs(wrap(s.want - s.heading));
      want = off > 1.05 ? 0 : s.top * clamp(cos(off) * 1.25 - 0.2);
      if (!s.goal.through) want = min(want, sqrt(max(0, 2 * LIMITS.push * 0.8 * (left - 0.01))));
      if (far < (s.goal.through ? 0.3 : 0.03) || (far < 0.12 && off > 1)) { s.goal = null; s.there = true; if (!0) s.want = s.heading; }
    }
    s.speed += clamp(want - s.speed, -LIMITS.push * dt, LIMITS.push * dt);
    const off = wrap(s.want - s.heading), spin = sign(off) * min(LIMITS.turn, sqrt(2 * LIMITS.turnPush * 0.7 * abs(off)));
    s.spin += clamp(spin - s.spin, -LIMITS.turnPush * dt, LIMITS.turnPush * dt); s.heading += s.spin * dt;
    s.x -= sin(s.heading) * s.speed * dt; s.z -= cos(s.heading) * s.speed * dt;
    if (!s.goal && abs(off) < 0.02 && abs(s.spin) < 0.03 && s.speed < 0.01) s.there = true;
    return s;
  };
  return s;
}
