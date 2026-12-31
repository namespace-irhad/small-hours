// His whole body from three things: where the eye is, which way he stands, and where his feet are. It hangs
// from the shoulders that hands.js uses, folds in hips, back and knees as low as the eye goes, and the legs are
// worked out to the feet. Nothing in here draws; play.js and the tests use the same.
import { Matrix4, Quaternion, Vector3 } from "three";
import { FOOT, createGait, wrap } from "./gait.js";
import { AT } from "./rest.js";
const { sin, cos, min, max, abs, PI, atan2, hypot, exp, sqrt, acos } = Math, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, damp = (x, to, rate, dt) => to + (x - to) * exp(-rate * dt);
const X = V(1), Y = V(0, 1), m4 = new Matrix4(), about = (axis, a, out = new Quaternion()) => out.setFromAxisAngle(axis, a);
const rest = Object.fromEntries(Object.entries(AT).map(([k, p]) => [k, V(...p)])), from = (a, b) => rest[b].clone().sub(rest[a]);
export const NAMES = ["hips", "waist", "chest", "neck", "head", ...["L", "R"].flatMap((s) => ["thigh_", "shin_", "foot_", "toes_"].map((n) => n + s))];
export const SHOULDER = V(0, -0.039, 0.009), STAND = 0.172; // hands.js, putArm
const mid = V(0, 0.133, 0.009), BALL = { L: from("toes_L", "foot_L"), R: from("toes_R", "foot_R") }, LEG = [from("thigh_R", "shin_R").length(), from("shin_R", "foot_R").length()], TALL = mid.y - rest.hips.y;
const spring = () => ({ x: 0, v: 0, go(to, time, bounce, dt) { const w = 3 / time, n = Math.ceil(dt * w * 4) || 1, h = dt / n; for (let i = 0; i < n; i++) (this.v += (w * w * (to - this.x) - 2 * bounce * w * this.v) * h), (this.x += this.v * h); return this.x; } });

export function createPose({ ground, face }) {
  const gait = createGait(ground), at = {}, q = {}, side = { L: gait.feet[0], R: gait.feet[1] };
  for (const n of NAMES) (at[n] = rest[n].clone()), (q[n] = new Quaternion());
  const want = { kneel: 0, sit: 0, lie: 0, prone: 0, still: false, head: null, feet: null }, now = { kneel: 0, sit: 0, lie: 0, prone: 0 }, dip = spring(), sink = spring(), sway = spring(), grip = { L: null, R: null };
  let bounce = 0, fell = 0, wasGrounded = true, clock = 0, tilt = 0, knees = { L: 0, R: 0 }, climbing = null, drop = 0, wasLow = 0, speedDown = 0, lastY = 0;
  const tuck = V(), C = V(), P = V(), H = V(), A = V(), K = V(), a = V(), b = V(), c = V(), d = V(), pole = V(), base = new Quaternion(), qy = new Quaternion(), h = new Quaternion(), h2 = new Quaternion(), qh = new Quaternion(), rot = [new Quaternion(), new Quaternion(), new Quaternion()], look = new Quaternion();

  // The trunk down from the shoulders for one bend of the back. How high the hips come out.
  function hang(lean, hipTurn, side) {
    const k = [mix(0.55, 1, now.prone), mix(1, 1.02, now.prone), 0.85];
    for (let i = 0; i < 3; i++) rot[i].copy(base).multiply(about(Y, hipTurn * [1, 0.62, 0.22][i], h)).multiply(about(X, -lean * k[i], h2)).multiply(about(V(0, 0, 1), side * [1, 0.2, -0.3][i], h));
    at.chest.copy(C).sub(a.copy(mid).sub(rest.chest).applyQuaternion(rot[2]));
    at.waist.copy(at.chest).sub(a.copy(rest.chest).sub(rest.waist).applyQuaternion(rot[1]));
    at.hips.copy(at.waist).sub(a.copy(rest.waist).sub(rest.hips).applyQuaternion(rot[0]));
    return at.hips.y;
  }
  // Ankle from ball, heel and toes: over the ball when the heel is up, over the heel when the toes are.
  function sole(f, out, qf) {
    const hy = about(Y, f.yaw, h2);
    qf.copy(hy).multiply(about(X, f.toe - f.heel, h));
    const rel = f.side < 0 ? BALL.L : BALL.R;
    if (f.toe > f.heel) { a.copy(rel).add(d.set(0, FOOT.ball, -FOOT.heel)).applyQuaternion(qf); out.set(0, 0, FOOT.heel).applyQuaternion(hy).add(f.at).add(a); }
    else { a.copy(rel).applyQuaternion(qf); out.copy(f.at).add(a); out.y += FOOT.ball; }
    out.y += f.high;
  }
  const hipAt = (s, out) => out.copy(rest["thigh_" + s]).sub(rest.hips).applyQuaternion(rot[0]).add(at.hips);

  const api = {
    at, q, gait, want, now, names: NAMES,
    /// Folded up, the head is before the shoulders and the shoulders are at the ears. hands.js puts the arms there too.
    tuck,
    get dip() { return dip.x; }, get tilt() { return tilt; }, knees,
    forget() { gait.reset(); climbing = null; for (const k in now) now[k] = 0; dip.x = dip.v = 0; },
    /// eye: without the nod of looking down. head: how it is turned. game: the rules.
    update(dt, { eye, seen = eye, yaw, head, player: p, stride, low = 0, run = null }) {
      dt = min(dt, 0.1); clock += dt;
      for (const k of ["kneel", "sit", "lie", "prone"]) { now[k] = damp(now[k], want[k] ?? 0, 7, dt); if (abs(now[k] - (want[k] ?? 0)) < 0.002) now[k] = want[k] ?? 0; }
      const climb = p.climbing && !p.climbing.hop ? p.climbing : null, hop = p.climbing?.hop ? p.climbing : null, rests = max(now.kneel, now.sit, now.lie, now.prone);
      // --- Landing: the knees take it, and with them he comes down a little.
      speedDown = p.grounded ? speedDown : max(speedDown, (lastY - p.y) / max(dt, 1e-3)); lastY = p.y;
      if (p.grounded && !wasGrounded) (dip.v -= clamp(speedDown * 0.1, 0, 0.17)), (speedDown = 0);
      wasGrounded = p.grounded; dip.go(0, 0.3, 0.8, dt);

      base.setFromAxisAngle(Y, yaw); { const t = smooth(0.1, 0.75, (0.172 - (eye.y - p.y)) / 0.088) * (p.grounded && !climb ? 1 : 0) * (1 - max(now.kneel, now.sit, now.lie)); tuck.lerp(a.set(0, 0.0115 * t, 0.018 * t), 1 - exp(-14 * dt)); }
      C.copy(SHOULDER).add(tuck).applyQuaternion(base).add(eye);
      if (now.lie && want.head && want.feet) (api.long = [want.head.clone(), want.feet.clone()]);
      if (now.lie && api.long) { // his back is on the ground: up is toward his head, ahead is up
        a.subVectors(api.long[0], api.long[1]).normalize(); b.crossVectors(a, Y).normalize(); c.crossVectors(b, a); h.setFromRotationMatrix(m4.makeBasis(b, a, c.negate())); if (V(0, 0, -1).applyQuaternion(h).y < 0) h.multiply(about(Y, PI, h2));
        base.slerp(h, smooth(0, 1, now.lie)); C.copy(SHOULDER).applyQuaternion(base).add(eye);
      }

      // --- Where the feet are.
      const s = { x: p.x, y: p.y, z: p.z, yaw, vx: p.vx, vz: p.vz, speed: p.speed, foot: p.foot, stride, run: run ?? p.speed > 0.27, heavy: !!p.carrying?.dragging || (p.carrying?.weight ?? 0) > 0.5, low, grounded: p.grounded, climb, hop, still: rests > 0.4 || want.still, kneel: now.kneel > 0.2 };
      if (climb || hop || !p.grounded) s.place = climb ? onWall(climb, p, yaw, dt) : hop ? over(hop, p, yaw) : (f, out) => { hipAt(f.side < 0 ? "L" : "R", H); const lag = f.side * 0.006; out.set(f.side * 0.004, 0, -0.018 - lag).applyQuaternion(qy.setFromAxisAngle(Y, yaw)); out.x += H.x; out.z += H.z; out.y = max(p.y, H.y - 0.074 - 0.004 * f.side); out.t = 0.07; };
      else climbing = null;
      gait.update(dt, s);

      // --- The back. As low as the eye is, so low are the hips; what is left over he leans forward.
      const deep = clamp((mid.y - (C.y - p.y)) / 0.088, -0.2, 1.1), Pdown = deep > 0 ? deep ** 0.9 : deep;
      const weight = gait.moving ? -p.foot * cos(PI * clamp(stride / (s.run ? 0.15 : s.heavy ? 0.055 : 0.085 - 0.03 * low))) : 0;
      bounce = damp(bounce, gait.moving ? 1 : 0.3, 8, dt); let goal = p.y + rest.hips.y - 0.0625 * Pdown - (climb ? 0.004 : 0) - 0.0025 * bounce; if (climb) goal = C.y - TALL * 0.97; goal = mix(goal, p.y + clamp(C.y - p.y - TALL, 0.03, 0.047), now.kneel); goal = mix(goal, p.y + 0.0165, now.sit); goal = mix(goal, p.y + 0.0135, now.prone);
      const hipTurn = wrap(gait.hips - yaw) + 0.09 * weight * gait.quick * -1, tip = 0.05 * weight * (1 - 0.6 * low);
      const lean0 = gait.moving && s.run ? 0.1 : 0.03;
      let lo = now.sit > 0.3 ? -0.9 : -0.35, hi = 1.4 + 0.3 * now.prone; const upright = C.y - goal;
      if (now.lie < 0.5) {
        if (hang(lean0, hipTurn, tip) >= goal - 0.0006 && upright >= TALL - 0.0006) lo = hi = lean0; // stretched: the legs give the rest
        else for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (now.sit > 0.5 ? false : hang(m, hipTurn, tip) < goal) lo = m; else if (now.sit > 0.5) { lo = hi = -0.25; } else hi = m; }
      } else lo = hi = 0;
      const to = (lo + hi) / 2; tilt += clamp(to - tilt, -9 * dt, 9 * dt); hang(tilt, hipTurn * (1 - now.lie), tip * (1 - rests));

      // --- Both standing legs have to reach the ground: so far the hips come down, at most.
      let down = 0; const reach = LEG[0] + LEG[1] - 0.0004;
      if (rests < 0.5 && p.grounded || climb) for (const n of ["L", "R"]) { const f = side[n]; const bears = f.lifted ? smooth(0.35, 1, f.t) : 1; if (!bears) continue; sole(f, A, h); hipAt(n, H); const far = hypot(H.x - A.x, H.z - A.z), most = A.y + sqrt(max(1e-6, reach * reach - far * far)); down = max(down, (H.y - most) * bears); }
      drop = down > drop ? min(down, 0.017) : damp(drop, down, 14, dt);
      if (drop > 0.0002) { at.hips.y -= drop; at.waist.y -= drop * 0.66; at.chest.y -= drop * 0.25; }
      const breathe = 0.0006 * sin(clock * 1.9);
      q.hips.copy(rot[0]); q.waist.copy(rot[1]); q.chest.copy(rot[2]).multiply(about(X, breathe * 12, h));

      // --- Neck and head: under the eye, however he is bent.
      at.neck.copy(rest.neck).sub(rest.chest).applyQuaternion(q.chest).add(at.chest); q.head.copy(head);
      at.head.copy(rest.head).sub(V(0, STAND, 0)).applyQuaternion(q.head).add(seen); a.subVectors(at.head, at.neck).normalize(); b.subVectors(rest.head, rest.neck).normalize().applyQuaternion(base); q.neck.setFromUnitVectors(b, a).multiply(base);

      // --- Legs.
      for (const n of ["L", "R"]) {
        const f = side[n], k = f.side; hipAt(n, H); sole(f, A, qh); const facing = f.yaw * 0.6 + (gait.hips + wrap(0)) * 0.4 + wrap(gait.hips - f.yaw) * 0;
        pole.set(k * (0.1 + 0.2 * clamp(deep) + 0.15 * now.sit), 0.1, -1).applyQuaternion(qy.setFromAxisAngle(Y, yaw + wrap(f.yaw - yaw) * 0.6 + wrap(gait.hips - yaw) * 0.4));
        if (climb) pole.set(k * 0.75, 0.3, -0.8).applyQuaternion(qy);
        if (now.kneel) { // knees on the ground before him, the toes tucked under
          a.set(k * 0.019, p.y + 0.009 - at.hips.y, -0.03).applyQuaternion(qy.setFromAxisAngle(Y, yaw)).add(at.hips); a.y = p.y + 0.009; b.set(k * 0.001, 0.007, 0.0405).applyQuaternion(qy).add(a); A.lerp(b, now.kneel); pole.lerp(c.copy(a).sub(H).normalize(), now.kneel); h.copy(qy).multiply(about(X, -1.25, h2)); qh.slerp(h, now.kneel);
        }
        if (now.sit) { a.set(k * 0.02, 0, -0.045 - 0.004 * k).applyQuaternion(qy.setFromAxisAngle(Y, yaw)); b.set(at.hips.x + a.x, p.y + FOOT.high, at.hips.z + a.z); A.lerp(b, now.sit); pole.lerp(c.set(k * 0.15, 1, -0.4).applyQuaternion(qy), now.sit); qh.slerp(qy.multiply(about(Y, -k * 0.15, h)), now.sit); }
        if (now.prone) { // on his belly, the legs behind him, the feet on their backs
          qy.setFromAxisAngle(Y, yaw); a.set(k * 0.019, 0, n === "L" ? 0.0785 : 0.0745).applyQuaternion(qy); b.set(at.hips.x + a.x, p.y + 0.011, at.hips.z + a.z); A.lerp(b, now.prone); pole.lerp(c.set(k * 0.3, -1, 0), now.prone); h.copy(qy).multiply(about(Y, k * 0.2, h2)).multiply(about(X, -2.5, look)); qh.slerp(h, now.prone); }
        if (now.lie) { a.copy(rest["foot_" + n]).sub(rest.hips); a.x *= 0.8; a.y *= n === "L" ? 0.985 : 0.93; a.applyQuaternion(base).add(at.hips); A.lerp(a, now.lie); pole.lerp(c.set(k * 0.35, 0, -1).applyQuaternion(base), now.lie); h.copy(base).multiply(about(Y, -k * 0.4, h2)).multiply(about(X, -0.35, look)); qh.slerp(h, now.lie); }
        a.subVectors(A, H); let l = a.length(); const most = LEG[0] + LEG[1] - 0.0002; if (l > most) A.copy(H).addScaledVector(a, most / l), (l = most); l = max(l, 0.017); a.normalize();
        pole.addScaledVector(a, -pole.dot(a)).normalize();
        const x = (LEG[0] ** 2 - LEG[1] ** 2 + l * l) / (2 * l), y = sqrt(max(0, LEG[0] ** 2 - x * x)); K.copy(H).addScaledVector(a, x).addScaledVector(pole, y); knees[n] = PI - acos(clamp((LEG[0] ** 2 + LEG[1] ** 2 - l * l) / (2 * LEG[0] * LEG[1]), -1, 1));
        limb("thigh_" + n, "shin_" + n, H, K, pole); limb("shin_" + n, "foot_" + n, K, A, pole);
        at["foot_" + n].copy(A); q["foot_" + n].copy(qh);
        // The toes stay on the floor while the heel is up.
        at["toes_" + n].copy(from("foot_" + n, "toes_" + n)).applyQuaternion(qh).add(A);
        const bend = f.lifted || !p.grounded ? 0.25 * f.heel : f.heel; q["toes_" + n].copy(qh).multiply(about(X, mix(clamp(bend - f.toe * 0.0, 0, 1.05), 1.0, now.kneel) * (1 - now.lie) * (1 - now.sit) * (1 - now.prone), h));
      }
      want.kneel = want.sit = want.lie = want.prone = 0; want.still = false;
      return api;
    },
  };
  // A bone along a line, its front the way the knee goes.
  const frames = {}, limb = (() => {
    const make = (x, y, out) => { c.copy(y).addScaledVector(x, -y.dot(x)).normalize(); d.crossVectors(x, c); return out.setFromRotationMatrix(m4.makeBasis(x, c, d)); }, z = V(0, 0, -1), dirv = V();
    return (name, next, A0, B0, front) => { frames[name] ??= make(from(name, next).normalize(), z, new Quaternion()).invert(); at[name].copy(A0); make(dirv.subVectors(B0, A0).normalize(), front, q[name]).multiply(frames[name]); };
  })();
  // Up a wall: a foot stays on its hold while he rises over it, then it looks for the next one.
  function onWall(climb, p, yaw, dt) {
    const dx = climb.to.x - climb.from.x, dz = climb.to.z - climb.from.z, way = atan2(-dx, -dz), tall = climb.to.y - climb.from.y;
    if (climbing?.of !== tall + climb.from.x || climb.t < climbing.t) climbing = { of: tall + climb.from.x, holds: gait.feet.map((f) => f.at.clone()), since: [1, 0.5], n: 0, wall: face?.(climb.from, way, climb.from.y, climb.to.y) ?? 0.05 };
    climbing.t = climb.t; const over = smooth(0.62, 0.95, climb.t), fx = -sin(way), fz = -cos(way), rx = cos(way), rz = -sin(way), w = climbing;
    w.since[0] += dt; w.since[1] += dt; const hip = at.hips.y - 0.002;
    // Which one is stretched furthest goes next.
    gait.feet.forEach((f, i) => { const low = hip - w.holds[i].y; if ((low > 0.066 || (w.n < 2 && climb.t > 0.06 + 0.14 * i && w.n === i)) && w.since[1 - i] > 0.09 && climb.t < 0.72) { w.holds[i].set(climb.from.x + fx * (w.wall - 0.006) + rx * f.side * 0.021, min(hip - 0.034 + 0.004 * f.side, climb.to.y - 0.012), climb.from.z + fz * (w.wall - 0.006) + rz * f.side * 0.021); w.since[i] = 0; w.n++; } });
    return (f, out) => { const i = f.side < 0 ? 0 : 1; out.copy(w.holds[i]); const o = clamp(over * 1.5 - (i ? 0.5 : 0)); if (o > 0) { a.set(climb.to.x + rx * f.side * 0.0165 + fx * 0.004, climb.to.y, climb.to.z + rz * f.side * 0.0165 + fz * 0.004); out.lerp(a, o); out.y = max(out.y, mix(w.holds[i].y, climb.to.y + 0.016 * sin(PI * o), smooth(0, 0.45, o))); } out.t = w.since[i] < 0.25 ? 0.045 : 0.03; };
  }
  // A small step up or a hop: the front foot first, the other after it.
  function over(hop, p, yaw) {
    climbing = null; const way = atan2(-(hop.to.x - hop.from.x), -(hop.to.z - hop.from.z));
    return (f, out) => { const first = f.side === p.foot ? 0 : 0.35, t = smooth(first, first + 0.6, hop.t), x = f.side * 0.0165, z = -0.006; a.set(hop.from.x, hop.from.y, hop.from.z).lerp(b.set(hop.to.x, hop.to.y, hop.to.z), t); out.set(a.x + cos(way) * x + sin(way) * z, a.y + 0.014 * sin(PI * t), a.z - sin(way) * x + cos(way) * z); if (hop.to.y > hop.from.y) out.y = max(out.y, mix(hop.from.y, hop.to.y + 0.008, smooth(first, first + 0.3, hop.t))); out.t = 0.02; };
  }
  return api;
}

/// Looking down: the head goes forward and down on the neck. How far, for a pitch (below 0 is down).
/// Ducked it only goes forward, further, or he would look into his own collar.
export function nod(pitch, out, low = 0) {
  const t = smooth(0.32, 1.35, -pitch); return out.set(0, -0.012 * t * (1 - low), -(0.017 + 0.008 * low) * t);
}
