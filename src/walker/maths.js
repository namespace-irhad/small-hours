import { Matrix4, Quaternion, Vector3 } from "three";
export const { PI, sin, cos, min, max, abs, exp, atan2, hypot, sqrt, sign } = Math;
export const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), V = (a) => new Vector3(...a);
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const softer = (t) => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };
export const wrap = (a) => atan2(sin(a), cos(a));
export const turn = (axis, a) => new Quaternion().setFromAxisAngle(axis, a);
// A value that has weight. zeta below 1 lets it run a little past and settle.
export const heavy = (x = 0) => ({ x, v: 0, go(to, time, dt, zeta = 1) { const w = 2 / time, n = Math.ceil(dt * w * 4) || 1, h = dt / n; for (let i = 0; i < n; i++) { this.v += (w * w * (to - this.x) - 2 * zeta * w * this.v) * h; this.x += this.v * h; } return this.x; } });
// A value that makes one deliberate move at a time: from how it moves now to rest
// at the goal, never a jump in speed or push.
export const glide = (x = 0) => ({ x, v: 0, a: 0, t: 0, T: 0, c: null, to: x,
  move(to, T) { this.to = to; this.T = T; this.t = 0; const { x, v, a } = this, d = to - x; this.c = [x, v * T, (a * T * T) / 2, 10 * d - 6 * v * T - 1.5 * a * T * T, -15 * d + 8 * v * T + 1.5 * a * T * T, 6 * d - 3 * v * T - 0.5 * a * T * T]; },
  go(dt) { if (!this.c) return this.x; this.t = min(this.T, this.t + dt); const s = this.t / this.T, c = this.c, T = this.T; this.x = c[0] + s * (c[1] + s * (c[2] + s * (c[3] + s * (c[4] + s * c[5])))); this.v = (c[1] + s * (2 * c[2] + s * (3 * c[3] + s * (4 * c[4] + s * 5 * c[5])))) / T; this.a = (2 * c[2] + s * (6 * c[3] + s * (12 * c[4] + s * 20 * c[5]))) / (T * T); if (s >= 1) { this.c = null; this.v = this.a = 0; } return this.x; } });
// Slow, never repeating unrest.
export const drift = (t, k) => 0.5 * sin(t * 0.61 + k) + 0.3 * sin(t * 1.13 + k * 2.7) + 0.2 * sin(t * 2.07 + k * 5.1);
const m4 = new Matrix4(), c3 = new Vector3();
export const basis = (a, b) => { c3.crossVectors(a, b); return new Quaternion().setFromRotationMatrix(m4.makeBasis(a, b, c3)); };
export const twist = (q, axis) => 2 * atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w);
export const seeded = (s) => () => ((s = (s * 48271) % 2147483647) / 2147483647);
