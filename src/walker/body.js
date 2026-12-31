// The one who walks the house at night. No recorded clips: the feet are planned
// (gait.js), the weight hangs over them, and spine, head, arms and shirt follow
// in that order. All bones rest without a turn of their own (art/build.mjs), so a
// turn here is always a turn in the world. What the mind may ask: ../INTERFACE.md
import { Quaternion, Vector3 } from "three";
import { REST } from "./rest.js";
import { makeGait } from "./gait.js";
import { heelPin, soleDrop, stridePlan } from "./stride.js";
import { makeTails } from "./tails.js";
import { LIMITS } from "./steer.js";
import { makeRoom } from "./clear.js";
import { PI, sin, cos, min, max, abs, exp, atan2, hypot, sqrt, X, Y, Z, V, basis, clamp, drift, glide, heavy, mix, seeded, smooth, softer, turn, twist, wrap } from "./maths.js";
export { LIMITS };

// Doorways of HOUSE.md: across x, open from z to z, that high.
const DOORS = [{ x: -2.2, z: [1.0, 1.8], high: 2.15 }, { x: -3.8, z: [2.2, 2.9], high: 2.05 }, { x: -3.8, z: [-1.6, -0.8], high: 2.15 }];
const SPINE = ["spine1", "spine2", "spine3", "chest"], SHARE = [0.16, 0.38, 0.68, 1];

const LAP = 0.08; // metres of cloth that a lifted thigh pulls down out of his lap
export function makeBody(object, { seed = 4711, doors = DOORS, solids = [], motion = {} } = {}) {
  const bone = {}, at = {}, q = {}, pos = {};
  // Gaze choices must not change the next footfall. Both streams restart
  // on placement, including when a take is rewound in the inspector.
  let random = seeded(seed), footRandom = seeded(seed);
  object.updateMatrixWorld(true);
  object.traverse((o) => { if (o.isBone) { bone[o.name] = o; at[o.name] = o.getWorldPosition(new Vector3()); q[o.name] = new Quaternion(); pos[o.name] = at[o.name].clone(); } });
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3(), e = new Quaternion(), inverse = new Quaternion();
  // Places a bone: turned by q in the world, hanging from its parent.
  function set(name, turnTo) {
    const o = bone[name], p = o.parent.isBone ? o.parent.name : null; q[name].copy(turnTo);
    if (p) { pos[name].subVectors(at[name], at[p]).applyQuaternion(q[p]).add(pos[p]); o.quaternion.copy(inverse.copy(q[p]).invert()).multiply(q[name]); } else { o.quaternion.copy(q[name]); o.position.copy(pos[name]); }
  }
  const ypr = (yaw, pitch, roll) => turn(Y, yaw).multiply(turn(Z, roll)).multiply(turn(X, pitch));

  const legs = ["L", "R"].map((s, i) => { const n = (x) => x + "_" + s, hip = at[n("thigh")], knee = at[n("shin")], ankle = at[n("foot")], ball = at[n("toes")].clone(), u = new Vector3().subVectors(knee, hip), f = new Vector3().subVectors(ankle, knee), reach = new Vector3().subVectors(ankle, hip).normalize(), pole = u.clone().addScaledVector(reach, -u.dot(reach)).normalize(), bend = new Vector3().crossVectors(reach, pole).normalize(); ball.y = 0.018; const heel = heelPin(i ? 1 : -1);
    return { s, n, k: i ? 1 : -1, hipOff: hip.clone().sub(at.pelvis), l1: u.length(), l2: f.length(), uf: basis(u.clone().normalize(), bend).invert(), ff: basis(f.clone().normalize(), bend).invert(), ankleFromBall: ankle.clone().sub(ball), heel, heelFromBall: new Vector3(0, heel.y - ball.y, heel.z), ankle: new Vector3(), foot: new Quaternion(), hip: new Vector3(), knee: new Vector3(), pole: null, rub: 0 }; });
  const arms = ["L", "R"].map((s, i) => { const n = (x) => x + "_" + s, r = REST.hands[s], shoulder = at[n("arm1")], elbow = at[n("fore1")], wrist = at[n("hand")], f = V(r.forward).normalize(), down = V(r.down); down.addScaledVector(f, -down.dot(f)).normalize(); const u = new Vector3().subVectors(elbow, shoulder), g = new Vector3().subVectors(wrist, elbow), reach = new Vector3().subVectors(wrist, shoulder).normalize(), pole = u.clone().addScaledVector(reach, -u.dot(reach)).normalize(), bend = new Vector3().crossVectors(reach, pole).normalize();
    return { s, n, k: i ? 1 : -1, l1: u.length(), l2: g.length(), upper: u.clone().normalize(), fore: g.clone().normalize(), uf: basis(u.clone().normalize(), bend).invert(), ff: basis(g.clone().normalize(), bend).invert(), frame: basis(f, down).invert(), down, curl: r.curl.map(V), palmOff: V(r.palm).sub(wrist), wrist: wrist.clone(), aim: new Quaternion(), own: null, roll: null, bendDir: null, fingers: [0, 1, 2, 3, 4].map(() => heavy(i ? 0.3 : 0.9)), hang: [heavy(), heavy()] }; });
  const [lampArm, freeArm] = arms, armLong = freeArm.l1 + freeArm.l2;
  const plan = stridePlan(legs[0], motion), gait = makeGait(() => footRandom(), plan), tail = makeTails(["L", "R"].map((s) => new Vector3().subVectors(at["shin_" + s], at["thigh_" + s]))), headTop = new Vector3(0, 0.155, 0.05), eyeMid = V(REST.eyes[0].at).add(V(REST.eyes[1].at)).multiplyScalar(0.5).sub(at.head), noseTip = V(REST.nose).sub(at.head);
  const eyes = ["eyeL", "eyeR"].map((n) => object.getObjectByName(n)), face = object.getObjectByName("body")?.morphTargetInfluences ?? [0, 0, 0];

  // ---- everything that has weight
  const springs = [];
  function H() {
    const value = heavy();
    springs.push(value);
    return value;
  }
  const lean = H(), stoop = H(), push = H(), spin = H(), tall = H(), swayX = H(), swayZ = H(), pelvisYaw = H(), pelvisRoll = H(), crouch = H(), back = H(), bend = H(), tip = H(), side = H(), twistBy = H(), alert = H(), air = H(), lampWay = [H(), H(), H()], lampLift = H(), flare = H(), puff = H(), sideL = H(), sideR = H(), fore = H(), foreR = H(), nod = H(), dodgeX = H(), dodgeZ = H(), slideX = H(), slideZ = H(), round = H();
  // solids: the boxes of the house. Without them he moves as if he were alone on a plain.
  const level = H(), stabilize = H();
  const room = makeRoom(solids), space = { left: 9, right: 9, ahead: 9, aheadR: 9 }, gaze = { ...space }, tuck = { left: 0, right: 0 };
  const look = { eyesYaw: H(), eyesPitch: H() };
  const newLook = () => ({ yaw: glide(), pitch: glide(), roll: glide(), wait: 0, idle: 2, key: "", next: null });
  const initialState = () => ({ act: "none", g: 0, time: 0, since: 0, pace: 1, free: true, breath: 0, phase: 0.3, sniff: 0, sniffAt: 0, sniffs: 0, sniffLeft: 0, blink: 0, nextBlink: 2, first: true, gone: 0, reach: new Vector3(), peerAt: new Vector3(), knee: 0,
    onto: null, ontoK: 0, ontoAt: null, prop: null, fist: false, short: false, phaseAct: 0, need: undefined });
  const it = initialState();
  const cur = { x: 0, z: 0, heading: 0, speed: 0, spin: 0, push: 0 }, lamp = { hook: new Vector3(), at: new Vector3(), was: new Vector3(), turn: new Quaternion(), yaw: H(), v: new Vector3(), long: 0.17 };

  const DOWN = { listen: 1.1, sniff: 1.1, peer: 3.1, reach: 1.55 };
  function decide(dt, m) {
    // One act at a time; the next begins when the last has let go of him.
    it.fist = !!m.fist; it.short = !!m.depth; it.onto = m.prop ?? null; it.ontoK = clamp((it.ontoK ?? 0) + (it.onto ? dt / 0.25 : -dt / 0.7)); if (it.onto) it.ontoAt = (it.ontoAt ?? new Vector3()).copy(it.onto);
    const asked = m.act ?? "none", quiet = cur.speed < 0.02 && abs(cur.spin) < 0.05 && ((asked === "reach" && it.act === "none") || (!gait.feet.some((f) => f.swing) && gait.wait > 0.12)); // the hand may start while the last step lands
    if (it.act === "none" || (it.g <= 0 && it.act !== asked)) { it.act = "none"; if (asked !== "none" && quiet) { it.act = asked; it.g = 0; it.since = 0; it.phaseAct = random(); } }
    const on = it.act !== "none" && it.act === asked && cur.speed < 0.05, D = DOWN[it.act] ?? 1;
    // Not one even pull: he gives in to the weight, holds, goes on.
    const uneven = 1 + (it.act === "peer" ? 0.15 : 0.3) * sin(it.time * 2.3 + 1) - (it.act === "peer" ? 0.45 : it.act === "reach" ? 0.2 : 0) * exp(-(((it.g - 0.55) / 0.1) ** 2));
    if (it.act !== "none") { it.since += dt; it.g = clamp(it.g + (on ? (it.act === "peer" && m.depth && it.g >= m.depth ? 0 : dt / D) : -dt / (D * (it.act === "reach" ? 1 : it.act === "peer" ? 0.87 : 0.82))) * uneven); if (!on && it.g <= 0) it.act = "none"; }
    it.free = it.act === "none" || (!on && it.g < 0.08);
    if (m.reach && it.act === "reach") { const k = it.g < 0.05 ? 1 : 1 - exp(-dt * mix(6, 40, smooth(0.6, 0.95, it.g))); it.reach.x += (m.reach.x - it.reach.x) * k; it.reach.y += (m.reach.y - it.reach.y) * k; it.reach.z += (m.reach.z - it.reach.z) * k; }
  }
  const ch = (act, from, to) => (it.act === act ? softer((it.g - from) / (to - from)) : 0);

  function headroom(m) {
    let high = m.headroom ?? 2.7; const fx = -sin(cur.heading), fz = -cos(cur.heading);
    if (abs(fx) > 0.5) for (const o of doors) { const t = (o.x - cur.x) / fx, z = cur.z + fz * t; if (t > -0.3 && t < 1.0 && z > o.z[0] + 0.1 && z < o.z[1] - 0.1) high = min(high, o.high); }
    return high;
  }
  // Turns of the head are single moves with a rest between them, not a needle that follows.
  function turnHead(yaw, pitch, roll, T, delay = 0) { look.wait = delay; look.next = { yaw, pitch, roll, T }; }
  function headed(dt, m) {
    const act = it.act, calm = 1 - 0.45 * alert.x, busy = look.yaw.c || look.next;
    if (look.next && (look.wait -= dt) <= 0) { const n = look.next, far = hypot(n.yaw - look.yaw.x, n.pitch - look.pitch.x); const T = n.T ?? (0.55 + 0.75 * far) * mix(0.75, 1.25, random()) * calm; look.yaw.move(n.yaw, T); look.pitch.move(n.pitch, T * 1.08); look.roll.move(n.roll, T * 1.25); look.next = null; }
    look.idle -= dt; look.key ??= ""; const p = m.look, key = act + (p ? 1 : 0);
    let to = null; const rel = (v) => { const dx = v.x - pos.head.x, dz = v.z - pos.head.z; return [wrap(atan2(-dx, -dz) - cur.heading), atan2(v.y - pos.head.y - 0.03, max(0.25, hypot(dx, dz)))]; };
    const wander = (r) => random() * 2 * r - r;
    if (act === "listen" && it.g > 0.35) {
      // An ear goes to the sound, not the face; the one that is nearer.
      if (p) { const [y, pt] = rel(p), left = wrap(y - 1.15), right_ = wrap(y + 1.15), want = clamp(abs(left - look.yaw.x * 0.3) < abs(right_ - look.yaw.x * 0.3) ? left : right_, -1.2, 1.2), k = want < wrap(y) ? 1 : -1; to = [want, clamp(pt * 0.25, -0.35, 0.15) + 0.04, 0.17 * k]; }
      else to = look.idle < 0 || look.key !== key ? [wander(0.75), 0.05 + wander(0.08), wander(0.2)] : null;
      if (to && look.key !== key) turnHead(...to, 1.5 + 0.4 * random(), 0.35 + 0.3 * random());
      else if (to && !busy && (look.idle < 0 || abs(to[0] - look.yaw.to) > 0.3)) { const small = abs(to[0] - look.yaw.to) < 0.3; turnHead(to[0] + (small ? wander(0.12) : 0), to[1] + wander(0.05), to[2] + wander(0.07), small ? 0.7 : 1.3, small ? 0 : 0.35); look.idle = 1.6 + 2.2 * random(); }
    } else if (act === "sniff" && it.g > 0.05) { if (look.key !== key || (!busy && look.idle < 0)) { const y = p ? clamp(rel(p)[0], -1, 1) : wander(0.55); turnHead(y + wander(0.12), 0.32 + wander(0.08), wander(0.12), 1.2); look.idle = 1.4 + random(); } }
    else if (act === "peer") { const v = p ?? it.peerAt.set(cur.x - sin(cur.heading) * 1.6, 0.1, cur.z - cos(cur.heading) * 1.6); const [y, pt] = rel(v), k = it.g; if (!busy && (look.key !== key || abs(y - look.yaw.to) > 0.16 || look.idle < 0 || abs(clamp(pt, -0.6, 0.3) - look.pitch.to) > 0.2)) { turnHead(clamp(y, -0.9, 0.9) + (k > 0.9 ? wander(0.22) : 0), clamp(pt, -0.6, 0.3) + (k > 0.9 ? wander(0.08) : 0) , mix(0, it.phaseAct > 0.5 ? 0.42 : 0.3, smooth(0.3, 0.8, k)) + wander(0.05), look.key !== key ? 1.7 : k < 0.9 ? 0.9 : null); look.idle = 1.3 + 1.6 * random(); } }
    else if (act === "reach") { const [y, pt] = rel(it.reach); if (!busy && (look.key !== key || abs(y - look.yaw.to) > 0.14 || abs(clamp(pt, -1, 0.3) - look.pitch.to) > 0.14)) turnHead(clamp(y, -1, 1), clamp(pt, -1.0, 0.3), 0.08, look.key !== key ? 1.0 : 0.7); }
    else if (p) { const [y0, pt] = rel(p), y = clamp(y0, -1.25, 1.25); if (!busy && (look.key !== key || abs(y - look.yaw.to) > 0.13 || abs(clamp(pt * 0.8, -0.8, 0.35) - look.pitch.to) > 0.13)) turnHead(y, clamp(pt * 0.8, -0.8, 0.35), y * 0.08 + wander(0.04), null, look.key !== key ? 0.12 * calm : 0); }
    else if (!busy && (look.idle < 0 || look.key !== key)) { const walking = cur.speed > 0.1; turnHead(wander(walking ? 0.3 : 0.6), (walking ? -0.2 : -0.12) + wander(0.1), wander(0.09), null, look.key !== key ? 0.25 : 0); look.idle = 2.2 + 3.5 * random(); }
    look.key = key; look.yaw.go(dt); look.pitch.go(dt); look.roll.go(dt);
  }

  // Two bones from a to a goal. Gives the turns of both and the middle joint.
  function twoBones(o, from, to, pole, mid, drive = 0) {
    a.subVectors(to, from); const L = a.length(), D = min(L, (o.l1 + o.l2) * 0.9997); a.divideScalar(L || 1); b.copy(pole).addScaledVector(a, -pole.dot(a)).normalize();
    const x = (o.l1 ** 2 - o.l2 ** 2 + D * D) / (2 * D), y = sqrt(max(0, o.l1 ** 2 - x * x)); mid.copy(from).addScaledVector(a, x).addScaledVector(b, y);
    const hinge = new Vector3().crossVectors(a, b).normalize(), u = new Vector3().subVectors(mid, from).normalize(), end = new Vector3().copy(from).addScaledVector(a, D), f = end.clone().sub(mid).normalize();
    if (drive) {
      // During recovery, lead with the thigh. Fold the shank behind it.
      // Both segment lengths are preserved and the FK arc tapers back to
      // exact IK before touchdown. Never apply this to a supporting leg.
      u.applyAxisAngle(hinge, drive);
      f.applyAxisAngle(hinge, -0.78 * drive);
      mid.copy(from).addScaledVector(u, o.l1);
      end.copy(mid).addScaledVector(f, o.l2);
    }
    return { qu: basis(u, hinge).multiply(o.uf), qf: basis(f, hinge).multiply(o.ff), u, f, end };
  }

  function update(dt, m) {
    dt = min(dt, 0.1); if (it.first) place(m); const n = max(1, Math.ceil(dt * 125 - 1e-6)), h = dt / n, x0 = cur.x, z0 = cur.z, h0 = cur.heading, dh = wrap(m.heading - h0);
    gait.steps.length = 0; const speed0 = cur.speed, spinNow = dt ? dh / dt : 0;
    feel(m);
    for (let i = 1; i <= n; i++) {
      it.time += h; cur.x = mix(x0, m.x, i / n); cur.z = mix(z0, m.z, i / n); cur.heading = h0 + (dh * i) / n; cur.speed = mix(speed0, m.speed ?? 0, i / n);
      cur.spin = spin.go(spinNow, 0.1, h); cur.push = push.go(dt ? ((m.speed ?? 0) - speed0) / dt : 0, 0.12, h);
      alert.go(m.alert ?? 0, 0.5, h); decide(h, m); headed(h, m); breathe(h);
      const held = it.act !== "none" && it.g > (it.act === "reach" ? 0.2 : 0.02); gait.tick(h, cur, held ? { weight: it.act === "listen" ? -0.55 : it.act === "sniff" ? 0.25 : it.act === "peer" ? -0.2 : -0.45 } : null);
      body(h, m);
    }
    pose(dt, m); return walker;
  }

  // Room for the lamp and the arms where he stands now, no more than they want to have.
  const WANT = { left: 0.52, right: 0.46, ahead: 0.75, aheadR: 0.75 };
  function feel(m) { const down = it.act === "peer" || it.act === "reach" ? it.g : 0; const on = 0.25 * (m.speed ?? 0), y = m.heading + clamp(0.3 * cur.spin, -0.25, 0.25); room(m.x - sin(y) * on, m.z - cos(y) * on, y, 0.75 - 0.6 * down, 1.45 - 0.5 * down, 0.12 + sideL.x * 0.6, space); room(m.x, m.z, y + look.yaw.x * 0.8, 1.35 - down, 1.8 - down, 0.12, gaze); for (const k in WANT) space[k] = min(WANT[k], space[k]); }

  function breathe(h) {
    const holds = it.act === "listen" ? smooth(0.5, 0.9, it.g) : 0, rate = mix(mix(4.6, 3.6, clamp(cur.speed / 0.45)), 6, alert.x) * (1 + 0.12 * drift(it.time, 2)); let to;
    if (it.act === "sniff" && it.g > 0.7) {
      if (it.sniffLeft <= 0 && it.sniffAt <= 0) { it.sniffLeft = 3 + Math.floor(random() * 3); it.sniffAt = 0.1; }
      it.sniffAt -= h; if (it.sniffAt <= 0 && it.sniffLeft > 0) { it.sniffLeft--; it.sniffs++; it.sniff = 1; it.breath = min(1, it.breath + 0.42); it.sniffAt = it.sniffLeft ? 0.3 + 0.28 * random() : 2.2 + 0.7 * random(); }
      if (!it.sniffLeft && it.sniffAt < 1.8) it.breath += (-0.9 - it.breath) * (1 - exp(-h * 1.6)); to = it.breath; it.phase = 0.6;
    } else { it.phase = (it.phase + (h / rate) * (1 - 0.93 * holds)) % 1; const p = it.phase; to = p < 0.38 ? -1 + 2 * softer(p / 0.38) : p < 0.46 ? 1 : 1 - 2 * softer((p - 0.46) / 0.46); to *= 1 - 0.35 * alert.x; it.breath = to; it.sniffLeft = 0; it.sniffAt = 0.15; }
    it.sniff *= exp(-h * 7.5); air.go(to, it.act === "sniff" ? 0.09 : 0.14, h); puff.go(it.sniff, 0.06, h); flare.go(max(it.sniff * 1.25, it.act === "sniff" ? 0.35 * smooth(0.3, 0.8, it.g) : 0), 0.07, h);
  }

  // A bone with half the bend of a joint: cloth round a sharp bend keeps its width. It moves out a little, as the bone below the skin does.
  function halfway(name, upper, lower, out) { const h = new Quaternion().copy(q[upper]).slerp(q[lower], 0.5); set(name, h); const u = new Vector3().subVectors(at[lower], at[upper]).normalize().applyQuaternion(q[upper]), f = new Vector3().subVectors(at[lower.replace("shin", "foot").replace("fore1", "hand")], at[lower]).normalize().applyQuaternion(q[lower]), o = u.clone().sub(f), sharp = o.length() / 2; o.multiplyScalar(out * sharp); pos[name].add(o); bone[name].position.subVectors(at[name], at[bone[name].parent.name]).add(o.applyQuaternion(inverse.copy(q[bone[name].parent.name]).invert())); }

  // The trunk: bent from the pelvis up.
  const trunk = (i, S) => ypr(mix(S.py, S.cy, SHARE[i]), S.pp + S.bend * SHARE[i], mix(S.pr, S.cr, SHARE[i]));
  const S = { py: 0, cy: 0, pp: 0, bend: 0, pr: 0, cr: 0 };
  function body(h, m) {
    const [fl, fr] = gait.feet, w = gait.weight.x, hx = cur.heading, R = [cos(hx), -sin(hx)], A = [-sin(hx), -cos(hx)], t = it.time, walk = clamp(cur.speed / 0.4);
    const fwd = (f) => (f.x - cur.x) * A[0] + (f.z - cur.z) * A[1] - gait.ball, sid = (f) => (f.x - cur.x) * R[0] + (f.z - cur.z) * R[1], ahead = (fwd(fl) + fwd(fr)) / 2, lat = (sid(fl) + sid(fr)) / 2 + (w * (sid(fr) - sid(fl))) / 2 * (w > 0 ? 0.72 : 0.82);
    // Down there his weight has to stay over the feet: hips back as the head goes forward.
    const peer = ch("peer", 0.08, 0.86), low = clamp(1 - it.reach.y / 1.05), reachDown = ch("reach", 0.08, 0.8), rx = it.act === "reach" ? (it.reach.x - cur.x) * A[0] + (it.reach.z - cur.z) * A[1] : 0, ry = it.act === "reach" ? (it.reach.x - cur.x) * R[0] + (it.reach.z - cur.z) * R[1] : 0;
    crouch.go(0.5 * peer + (0.1 + 0.42 * low) * reachDown + 0.025 * alert.x + 0.05 * stoop.x, 0.18, h); back.go(0.24 * peer + (0.215 - 0.16 * smooth(0.48, 0.88, rx)) * low * reachDown, 0.2, h);
    const near = headroom(m); stoop.go(near > 2.4 ? 0 : clamp((2.05 - (near - 0.13)) / 0.24, 0.45, 1.5), 0.55, h, 0.95);
    // His head and shoulders keep off what stands beside him: he sways away from it, a hand's breadth at most.
    { let X1 = 0, Z1 = 0; if (it.first === false && pos.head) for (const [v, rad, low] of [[crown0.set(0, 0.05, -0.05).applyQuaternion(q.head).add(pos.head), 0.14, 0.12], [pos.arm1_L, 0.1, 0.15], [pos.arm1_R, 0.1, 0.15]]) { c.copy(v); c.x -= dodgeX.x; c.z -= dodgeZ.x; const x0 = c.x, z0 = c.z; if (room.out(c, rad, c.y - low, c.y + 0.12)) { if (abs(c.x - x0) > abs(X1)) X1 = c.x - x0; if (abs(c.z - z0) > abs(Z1)) Z1 = c.z - z0; } } dodgeX.go(clamp(X1, -0.12, 0.12), 0.2, h); dodgeZ.go(clamp(Z1, -0.12, 0.12), 0.2, h); }
    const dl = dodgeX.x * cos(cur.heading) - dodgeZ.x * sin(cur.heading), db = dodgeX.x * sin(cur.heading) + dodgeZ.x * cos(cur.heading);
    swayX.go(lat * plan.transfer * (1 - 0.18 * walk) * (1 - 0.4 * max(peer, reachDown)) + dl, 0.1, h); swayZ.go((ahead * 0.22 - 0.02 * walk - back.x) + db, 0.12, h);
    const swing = fwd(fr) - fwd(fl), mean = (wrap(fl.yaw - hx) + wrap(fr.yaw - hx)) / 2;
    pelvisYaw.go(mean * 0.45 + 0.24 * swing, 0.13, h); pelvisRoll.go(0.045 * w * walk + 0.03 * w * (1 - walk) - 0.012, 0.14, h);
    // Shoulders lead into a turn and swing against the hips; he falls onto the bad leg.
    twistBy.go(clamp(cur.spin * 0.42, -0.35, 0.35) - 0.2 * swing + 0.22 * look.yaw.x * (it.act === "none" ? 1 : 0.8) + (it.act === "reach" ? (0.42 - 0.5 * ry) * reachDown : 0) + 0.03 * drift(t, 3), 0.3, h, 0.8);
    side.go((w > 0 ? -0.1 * w : -0.045 * w) * (0.35 + 0.65 * walk) + 0.02 * drift(t * 0.7, 6) - 0.05 * look.yaw.x + (it.act === "reach" ? -0.12 * reachDown : 0) + 0.1 * peer, 0.24, h, 0.85);
    const brisk = smooth(0.45, 0.75, cur.speed);
    lean.go(-0.25 * cur.push - plan.lean * (0.065 * walk + 0.02 * brisk), 0.26, h, 0.75);
    tip.go(-0.6 * peer - (0.12 + 0.3 * low) * reachDown - 0.1 * stoop.x, 0.2, h);
    let ask = -0.92 * peer - 0.33 * stoop.x + 0.06 * ch("listen", 0.1, 0.9) + 0.05 * ch("sniff", 0.1, 0.9) - 0.02 * alert.x + 0.4 * smooth(0.75, 0.5, nod.x) * (1 - reachDown) * (1 + 0.5 * peer); // his long neck keeps back from what stands before him
    Object.assign(S, { py: hx + pelvisYaw.x, cy: hx + twistBy.x, pp: tip.x + lean.x * 0.35, pr: pelvisRoll.x, cr: side.x });
    if (it.act === "reach" && reachDown > 0) { // as deep as the arm needs
      let need = 0; const far = (x) => { S.bend = x; chestTo("arm1_R", c); return c.distanceTo(d.copy(it.reach).setY(it.reach.y + 0.06)); }; const start = pelvisAt(b); if (start) for (; need > -1.2 && far(need) > armLong * 0.86; need -= 0.05); ask += (it.need = mix(it.need ?? need, need, 1 - exp(-h * 9))) * softer((it.g - 0.12) / 0.75);
    } else it.need = undefined;
    bend.go(ask, 0.2, h); S.bend = bend.x + lean.x * 0.65 + air.x * 0.012 + 0.012 * drift(t * 1.3, 9); S.stiff = 0;
    sideL.go(space.left, 0.26, h); sideR.go(space.right, 0.26, h); fore.go(space.ahead, 0.22, h); foreR.go(space.aheadR, 0.22, h); nod.go(min(1, gaze.ahead, gaze.aheadR), 0.25, h); tuck.left = smooth(0.52, 0.36, sideL.x); tuck.right = smooth(0.45, 0.33, sideR.x);
    const aside = reachDown * low; lampLift.go(1 + (it.short ? 0.35 : -0.9) * peer - 0.55 * aside + 0.06 * ch("listen", 0.2, 0.9) , 0.2, h);
    const up = mix(0.27, 1.17 - 0.14 * stoop.x, lampLift.x), tw = twistBy.x * 0.6, gx = -0.35 - 0.22 * aside - 0.06 * peer, gf = -mix(-0.8, -0.52, lampLift.x) - 0.12 * aside + 0.12 * tuck.left;
    // To the side and ahead as he goes, with the turn of his shoulders in it, but never nearer to anything than the lantern is wide.
    const gl = max(gx * cos(tw) - gf * sin(tw), 0.1 - sideL.x), gd = min(gf * cos(tw) + gx * sin(tw), max(0.2, fore.x - 0.12)), LX = swayX.x * 0.8 + gl, high = 1.8 * reachDown * max(0, gl - gx * cos(tw) + gf * sin(tw)); // no room beside him: over his head
    // Where that is in a wall or in his own head, the goal moves out of it, and the hand follows without a jolt.
    const goal = lampGoal.set(cur.x + LX * R[0] + gd * A[0], up + high + (tall.x - at.pelvis.y) * 0.55 * lampLift.x + 0.006 * drift(t * 2, 5), cur.z + LX * R[1] + gd * A[1]);
    room.out(goal, 0.09, goal.y - 0.28, goal.y + 0.08);
    if (it.first === false && pos.head) { const X1 = goal.x - pos.head.x, Z1 = goal.z - pos.head.z, l = hypot(X1, Z1) || 1, need = 0.25 * smooth(0.12, 0.02, max(pos.head.y - 0.16 - goal.y, goal.y - 0.53 - pos.head.y)); if (l < need) { goal.x += (X1 / l) * (need - l); goal.z += (Z1 / l) * (need - l); } }
    lampWay[0].go(goal.x, 0.16, h, 0.8); lampWay[2].go(goal.z, 0.16, h, 0.8); lampWay[1].go(goal.y, 0.16, h, 0.8);
    // Feet decide how high he can stand.
    footTurns();
    const top = tallest();
    const loaded = f => f.landed < 0.205 ? sin(PI * f.landed / 0.205) ** 2 : 0;
    const compression = plan.yield * (0.011 * loaded(fl) + 0.015 * loaded(fr)) * (0.35 + 0.65 * walk);
    tall.go(min(at.pelvis.y - 0.012 - crouch.x + 0.005 * air.x, top - 0.004) - compression, 0.1, h, 0.9);
    level.go(tall.x, 0.55, h);
    stabilize.go(plan.steady * smooth(0.02, 0.22, cur.speed) * smooth(0.20, 0.04, crouch.x), 0.17, h);
    for (const v of freeArm.hang) void v; const g0 = freeArm.hang; g0[0].go(0.62 * swing * -1 * (0.35 + 0.65 * walk) * 0.5 - cur.push * 0.3, 0.34, h, 0.55); g0[1].go(0.05 * w, 0.4, h, 0.6);
    lampSwing(h);
    if (it.first === 0) it.first = false;
  }
  const pelvisAt = (o) => o.set(cur.x + swayX.x * cos(cur.heading) - swayZ.x * sin(cur.heading), tall.x, cur.z - swayX.x * sin(cur.heading) - swayZ.x * cos(cur.heading));
  function chestTo(name, o) { // where something on the chest would be, for a trunk bent like S
    pelvisAt(o); let from = at.pelvis, turnBy = ypr(S.py, S.pp, S.pr); SPINE.forEach((n, i) => { o.add(new Vector3().subVectors(at[n], from).applyQuaternion(turnBy)); from = at[n]; turnBy = trunk(i, S); }); return o.add(new Vector3().subVectors(at[name], from).applyQuaternion(turnBy)); }
  function footAt(l, f, p) {
    const yaw = turn(Y, f.yaw);
    l.pitch = p;
    l.foot.copy(yaw).multiply(turn(X, -p));
    l.ball ??= new Vector3();
    l.ball.set(f.x, 0.018 + f.y - soleDrop(f.k, p, l.heel), f.z);
    if (p < 0) {
      l.ankle.copy(l.heelFromBall).applyQuaternion(yaw).add(l.ball);
      l.ankle.add(d.subVectors(l.ankleFromBall, l.heelFromBall).applyQuaternion(l.foot));
    } else l.ankle.copy(l.ankleFromBall).applyQuaternion(l.foot).add(l.ball);
  }
  function footTurns() {
    gait.feet.forEach((f, i) => footAt(legs[i], f, f.pitch));
  }
  function supportLeg(l, f, pole) {
    let r = twoBones(l, l.hip, l.ankle, pole, l.knee, f.swing?.drive);
    // During swing allow the foot to hang from the ankle, up to the
    // clearance gained by the FK bend. When more is needed (or in a deep
    // squat), lift the heel and re-solve around the ball. The load-bearing
    // patch never moves and the limit eases in below 32°.
    if (f.swing || f.pitch >= 0) for (let j = 0; j < 4; j++) {
      d.copy(r.f).applyQuaternion(inverse.copy(l.foot).invert());
      const excess = atan2(d.z, -d.y) - 0.49;
      if (excess <= 0.0001 || l.pitch >= 0.7) break;
      const release = excess < 0.106 ? excess ** 2 / 0.212 : excess - 0.053;
      const drop = f.swing ? max(0, f.y + r.end.y - l.ankle.y) / l.ankleFromBall.length() : 0;
      if (release <= drop || (j === 3 && f.swing)) {
        const tip = min(drop, release);
        l.pitch += tip;
        l.foot.multiply(turn(X, -tip));
        break;
      }
      footAt(l, f, min(0.7, l.pitch + 0.85 * (release - drop)));
      r = twoBones(l, l.hip, l.ankle, pole, l.knee, f.swing?.drive);
    }
    return r;
  }
  function hips() { const p = pelvisAt(b), t = ypr(S.py, S.pp, S.pr); for (const l of legs) l.hip.copy(l.hipOff).applyQuaternion(t).add(p); }
  // How high the pelvis may be so that both legs still reach. The heel of a foot that is behind gives way first.
  function tallest(hard = false) { hips(); let top = 9; legs.forEach((l, i) => { const dx = l.ankle.x - l.hip.x, dz = l.ankle.z - l.hip.z, full = (l.l1 + l.l2) * (hard ? 0.9985 : gait.feet[i].swing ? 0.985 : 0.984), up = sqrt(max(0.04, full * full - dx * dx - dz * dz)); let h = l.ankle.y + up - (l.hip.y - tall.x); const w = !hard && gait.feet[i].swing;
      // A foot in the air: he is already going down to where it will stand, so that the knee never snaps straight.
      if (w?.to) { const left = (w.T - w.t) * cur.speed, f = gait.feet[i], ex = dx + w.to.x - f.x + sin(cur.heading) * left, ez = dz + w.to.z - f.z + cos(cur.heading) * left, r = full * 0.972; h = min(h, mix(h, 0.118 + sqrt(max(0.04, r * r - ex * ex - ez * ez)) - (l.hip.y - tall.x), smooth(0.05, 0.75, w.t / w.T))); }
      top = min(top, h); }); return top; }

  function lampSwing(h) { // a weight on a wire
    const hook = lamp.hook.set(lampWay[0].x, lampWay[1].x, lampWay[2].x); if (it.first !== false) { lamp.at.copy(hook).y -= lamp.long; lamp.was.copy(lamp.at); }
    d.subVectors(lamp.at, lamp.was).multiplyScalar(exp(-h * 1.5)); lamp.was.copy(lamp.at); lamp.at.add(d); lamp.at.y -= 9.8 * h * h; d.subVectors(lamp.at, hook); lamp.at.copy(hook).addScaledVector(d, lamp.long / d.length()); lamp.yaw.go(cur.heading + twistBy.x + 0.1 * drift(it.time, 1), 0.7, h, 0.35);
  }

  function pose(dt, m = {}) {
    footTurns(); tall.x = min(tall.x, tallest(true)); // a planted foot is never pulled along
    pelvisAt(pos.pelvis); set("pelvis", ypr(S.py, S.pp, S.pr)); SPINE.forEach((n, i) => set(n, trunk(i, S))); set("ribs", q.spine3);
    const fill = air.x * 0.028 + 0.02 * puff.x; bone.ribs.scale.set(1 + fill, 1 + fill * 0.5, 1 + fill * 1.6);
    // ---- legs
    hips();
    legs.forEach((l, i) => {
      const f = gait.feet[i], y = mix(wrap(f.yaw - S.py), 0, 0.35) + S.py;
      const roomForKnee = (i ? sideR.x : sideL.x) - 0.10;
      const spread = 0.10 + 0.28 * clamp(crouch.x / 0.45) * clamp(roomForKnee / 0.28, 0.35, 1);
      c.set(-sin(y) + l.k * spread * cos(y), 0.05, -cos(y) - l.k * spread * sin(y)).normalize();
      const r = supportLeg(l, f, c);
      set(l.n("thigh"), r.qu);
      set(l.n("shin"), r.qf);
      set(l.n("foot"), l.foot);
      l.miss = pos[l.n("foot")].distanceTo(f.swing ? r.end : l.ankle);
      const p = l.pitch;
      const toe = p > 0 ? 0 : -p;
      const curl = max(-p * 0.8 + 0.12, -Math.asin(clamp((f.y + 0.003) / 0.11)));
      set(l.n("toes"), turn(Y, f.yaw).multiply(turn(X, f.swing ? mix(toe, curl, f.toes) : toe)));
    });
    // ---- head: held still in the room, whatever the shoulders do
    const sn = puff.x, head = ypr(cur.heading + look.yaw.x + 0.012 * drift(it.time, 1), look.pitch.x + 0.05 * sn + 0.012 * drift(it.time * 1.1, 4) - 0.12 * smooth(0, 1, stoop.x) + 0.1 * S.pp, look.roll.x + 0.25 * S.cr + 0.012 * drift(it.time * 0.8, 8)), reachOut = 0.18 * ch("sniff", 0.2, 0.9) + 0.03 * sn;
    // Neck extensors counter part of the gait bounce. Keep the skull
    // oriented at the requested target while moving the neck underneath it.
    const compensate = ypr(swayX.x * 1.1 * stabilize.x,
      clamp((level.x - tall.x) * 3.5, -0.12, 0.12) * stabilize.x, 0);
    set("neck1", e.copy(q.chest).slerp(head, 0.2).multiply(compensate));
    set("neck2", e.copy(q.chest).slerp(head, 0.48 - reachOut * 0.6).multiply(compensate));
    set("neck3", e.copy(q.chest).slerp(head, 0.76 - reachOut).multiply(compensate));
    set("head", head); set("jaw", new Quaternion().copy(head).multiply(turn(X, -0.03 - 0.05 * smooth(0.2, -1, air.x) - 0.06 * ch("peer", 0.5, 1))));
    faceMoves(dt);
    // ---- arms
    const hands = armGoals(m, dt); arms.forEach((s, i) => arm(s, hands[i], dt));
    for (const s of arms) fingers(s, dt);
    // ---- shirt
    const yaw = turn(Y, S.py); legs.forEach((l, i) => { halfway("knee_" + l.s, l.n("thigh"), l.n("shin"), 0.026); d.subVectors(l.knee, l.hip); for (const n of ["front", "back"]) set(`${n}_${l.s}`, tail(i, n === "front", d, yaw, e));
      // Bent double, the thigh draws the front tail out of the fold below his belly.
      const lap = LAP * smooth(0.7, 1.6, atan2(-(d.x * sin(S.py) + d.z * cos(S.py)), -d.y)); d.normalize().multiplyScalar(lap).y += 0.4 * lap; bone["front_" + l.s].position.subVectors(at["front_" + l.s], at.pelvis).add(d.applyQuaternion(inverse.copy(q.pelvis).invert())); });
    for (const s of arms) halfway("elbow_" + s.s, s.n("arm2"), s.n("fore1"), 0.014);
    // ---- lantern
    lamp.hook.copy(lamp.grip ?? lamp.hook);
  }

  function faceMoves(dt) {
    if (it.time > it.nextBlink) { it.blink = 0.3; it.nextBlink = it.time + 2.5 + 5 * random(); } it.blink = max(0, it.blink - dt); const shut = it.blink ? sin((PI * it.blink) / 0.3) ** 2 : 0, listen = ch("listen", 0.4, 1), half = 0.12 + 0.5 * listen + 0.3 * ch("sniff", 0.4, 1);
    face[0] = max(shut, half + 0.12); face[1] = max(shut, half); face[2] = flare.x;
    const y = look.eyesYaw.go(clamp((look.next?.yaw ?? look.yaw.to) - look.yaw.x, -0.4, 0.4) + 0.03 * drift(it.time * 2, 3), 0.09, dt), p = look.eyesPitch.go(clamp((look.next?.pitch ?? look.pitch.to) - look.pitch.x, -0.3, 0.3), 0.09, dt); for (const o of eyes) o?.quaternion.setFromAxisAngle(Y, y).multiply(turn(X, p));
  }

  function armGoals(m, dt) {
    const [l, r] = arms, cy = S.cy;
    // The lamp hand: a fist round the wire, the forearm out in front.
    const yL = cy + 0.25, fL = new Vector3(-sin(yL), -0.18 - 0.3 * (1 - lampLift.x), -cos(yL)).normalize(), dL = new Vector3(cos(yL) * 0.45, -1, -sin(yL) * 0.45); dL.addScaledVector(fL, -dL.dot(fL)).normalize(); const aimL = basis(fL, dL).multiply(l.frame), grip = new Vector3().copy(l.palmOff).add(gripOff).applyQuaternion(aimL), hookL = new Vector3(lampWay[0].x, lampWay[1].x, lampWay[2].x);
    const out = 0.75 - 0.5 * tuck.left, left = { wrist: hookL.clone().sub(grip), aim: aimL, pole: new Vector3(-cos(cy) * out + sin(cy) * 0.55, mix(-0.75, 0.8, max(ch("peer", 0.15, 0.7), ch("reach", 0.15, 0.7))), sin(cy) * out + cos(cy) * 0.55), shut: 1, grip };
    // The free arm hangs, a long pendulum, always a little late.
    const sh = shoulderOf(r), hang = r.hang, dir = new Vector3(0.17 - 0.21 * tuck.right + hang[1].x, -1, -0.1 - 0.4 * max(0, -S.bend) * 0 + -hang[0].x).applyAxisAngle(Y, cy), len = armLong * 0.955, wrist = dir.normalize().multiplyScalar(len).add(sh), relaxed0 = (wrist.y = floorOf(wrist.y, 0.3)), relaxed = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), new Vector3(0, -1, -hang[0].x * 1.1).applyAxisAngle(Y, cy).normalize()).multiply(turn(Y, cy + 0.12));
    const g = { wrist, aim: relaxed, pole: new Vector3(cos(cy) * 0.5 * (1 - tuck.right) + sin(cy) * 0.9, 0, -sin(cy) * 0.5 * (1 - tuck.right) + cos(cy) * 0.9), shut: 0.42 + 0.04 * drift(it.time, 7) };
    const blendTo = (w, palm, f, dn, shut, lift, pole) => { f.normalize(); dn.addScaledVector(f, -dn.dot(f)).normalize(); const aim = basis(f, dn).multiply(r.frame), to = palm.clone().sub(new Vector3().copy(r.palmOff).applyQuaternion(aim)); to.y += lift; g.wrist = g.wrist.clone().lerp(to, w); g.wrist.y += (lift ? 0.12 : 0.16) * sin(PI * w) ** 2; g.aim = g.aim.clone().slerp(aim, softer(w * 1.7)); g.shut = mix(g.shut, shut, w); g.pole.lerp(pole, smooth(0, 0.6, w)); };
    const fw = new Vector3(-sin(cur.heading), 0, -cos(cur.heading)), rt = new Vector3(cos(cur.heading), 0, -sin(cur.heading)), poleOut = rt.clone().multiplyScalar(0.8).addScaledVector(fw, -0.35).add(new Vector3(0, 0.55, 0));
    // His knee comes forward beside the hanging hand: the hand swings round it.
    { let off = 0; for (const long of [1, 2.1]) for (const [n1, n2, rad] of [["thigh_R", "shin_R", 0.155], ["shin_R", "foot_R", 0.135]]) { const p = c.copy(r.palmOff).multiplyScalar(long).applyQuaternion(g.aim).add(g.wrist), A1 = pos[n1], line = d.subVectors(pos[n2], A1), t1 = clamp(b.subVectors(p, A1).dot(line) / line.lengthSq()); b.copy(A1).addScaledVector(line, t1).sub(p).negate(); const l = b.dot(rt), rest = b.lengthSq() - l * l, need = sqrt(max(0, rad * rad - rest)) - l; off = max(off, 0.012 * Math.log1p(exp(need / 0.012)) * smooth(rad * rad, rad * rad * 0.6, rest)); } g.wrist.addScaledVector(rt, round.go(min(off, 0.18), 0.13, dt)); }
    const wr = ch("reach", 0.26, 0.9); if (wr > 0) { const f = it.reach.clone().sub(sh).setY(0).normalize(); f.y = mix(-0.1, -0.45, smooth(0.05, 0.4, it.reach.y)); blendTo(wr, d.copy(it.reach).setY(max(0.05, it.reach.y)), f, new Vector3(0, -1, 0).addScaledVector(fw, -0.35), mix(mix(0, 0.12, smooth(0.05, 0.3, it.reach.y)), 0.95, m.grip ?? 0), 0.03 * (1 - ch("reach", 0.75, 1)), poleOut); }
    // Down on the floor he props himself on the free hand.
    if (it.ontoK > 0) blendTo(smooth(0, 1, it.ontoK), it.ontoAt, fw.clone().addScaledVector(rt, -0.25).setY(-0.1), new Vector3(0, -1, 0), 0.25, 0, poleOut);
    const wp = it.ontoK > 0 || it.short ? 0 : ch("peer", 0.38, 1); if (wp > 0) { it.prop ??= new Vector3(cur.x, 0.092, cur.z).addScaledVector(fw, clamp(room(cur.x, cur.z, cur.heading, 0.1, 0.6, 0.12, { }).aheadR - 0.23, 0.18, 0.5)).addScaledVector(rt, 0.2); blendTo(wp, it.prop, fw.clone().multiplyScalar(1).addScaledVector(rt, 0.35).setY(-0.12), new Vector3(0, -1, 0), 0.1, 0, fw.clone().multiplyScalar(-0.5).addScaledVector(rt, -0.45).add(new Vector3(0, 0.1, 0))); } else it.prop = null;
    // Not into a wall or a door that he passes: the hand slides along it.
    { const hold = max(wr * (1 - wp), it.ontoK ?? 0); if (hold < 1) { let X1 = 0, Z1 = 0; for (const long of [0.6, 2]) { c.copy(r.palmOff).multiplyScalar(long).applyQuaternion(g.aim).add(g.wrist); const x0 = c.x, z0 = c.z; if (room.out(c, 0.045, c.y - 0.05, c.y + 0.05)) { if (abs(c.x - x0) > abs(X1)) X1 = c.x - x0; if (abs(c.z - z0) > abs(Z1)) Z1 = c.z - z0; } } slideX.go(clamp(X1, -0.16, 0.16), 0.17, dt); slideZ.go(clamp(Z1, -0.16, 0.16), 0.17, dt); g.wrist.x += slideX.x * (1 - hold); g.wrist.z += slideZ.x * (1 - hold); } }
    return [left, g];
  }
  // A hanging hand stays off the floor when he bends; the elbow gives way.
  const floorOf = (y, low) => low + 0.06 * Math.log1p(exp((y - low) / 0.06));
  const gripOff = V(REST.hands.L.down).multiplyScalar(0.012).add(V(REST.hands.L.forward).multiplyScalar(0.045));
  const shoulderOf = (s) => new Vector3().subVectors(at[s.n("arm1")], at[s.n("clavicle")]).applyQuaternion(q.chest).add(new Vector3().subVectors(at[s.n("clavicle")], at.chest).applyQuaternion(q.chest)).add(pos.chest);

  // The turns of one finger, and how high its lowest joint lies under a hand at `wrist`.
  const BY = [[0.25, 0.5, 0.65], [1.0, 1.35, 0.8]], fq = [new Quaternion(), new Quaternion(), new Quaternion()], fp = new Vector3(), fd = new Vector3(), e2 = new Quaternion();
  function finger(s, k, hand, wrist, shut, back) {
    const by = BY[k ? 1 : 0]; let up = hand, low = 9; fp.copy(wrist);
    for (let j = 0; j < 3; j++) { const name = `f${k + 1}${j + 1}_${s.s}`, before = j ? `f${k + 1}${j}_${s.s}` : s.n("hand"), t = fq[j].copy(up).multiply(turn(s.curl[k], (shut - 0.22) * by[j] - (j ? 0 : back))); if (!j) t.multiply(turn(s.down, s.k * -(k - 2.4) * 0.1 * (1 - shut)));
      fp.add(fd.subVectors(at[name], at[before]).applyQuaternion(up)); if (j) low = min(low, fp.y - 0.012); if (j === 2) low = min(low, fp.addScaledVector(fd.normalize().applyQuaternion(e2.copy(up).invert()).applyQuaternion(t), 0.05).y - 0.016); up = t; }
    return low;
  }
  // How near two limbs come to each other, as lines from p1 to q1 and from p2 to q2.
  const crown0 = new Vector3(), lampGoal = new Vector3(), n1 = new Vector3(), n2 = new Vector3(), n3 = new Vector3();
  function apart(p1, q1, p2, q2) {
    n1.subVectors(q1, p1); n2.subVectors(q2, p2); n3.subVectors(p1, p2); const A = n1.lengthSq(), E = n2.lengthSq(), F = n2.dot(n3), C = n1.dot(n3), B = n1.dot(n2), D = A * E - B * B; let u = D > 1e-9 ? clamp((B * F - C * E) / D) : 0, v = (B * u + F) / E; if (v < 0) (v = 0), (u = clamp(-C / A)); else if (v > 1) (v = 1), (u = clamp((B - C) / A));
    return n3.addScaledVector(n1, u).addScaledVector(n2, -v).length();
  }
  // The elbow may lie anywhere on a circle between shoulder and wrist: the place nearest to where it wants to be that is not in his legs or his head.
  const elbow = new Vector3(), way = new Vector3(), crown = new Vector3();
  function offLegs(s, from, wrist, axis, dir) {
    const L = min(from.distanceTo(wrist), (s.l1 + s.l2) * 0.998), x = (s.l1 * s.l1 - s.l2 * s.l2 + L * L) / (2 * L), high = sqrt(max(0, s.l1 * s.l1 - x * x)); if (high < 0.03) return;
    crown.set(0, 0.17, 0).applyQuaternion(q.head).add(pos.head); let best = 9, by = 0;
    for (let k = 0; k < 17; k++) { const turnBy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.24; elbow.copy(from).addScaledVector(axis, x).addScaledVector(way.copy(dir).applyAxisAngle(axis, turnBy), high); let cost = 0.012 * abs(turnBy);
      for (const l of legs) for (const [p, o, rad] of [[l.hip, l.knee, 0.125], [l.knee, l.ankle, 0.11]]) cost += max(0, rad - apart(from, elbow, p, o)) + max(0, rad - apart(elbow, wrist, p, o)); cost += max(0, 0.15 - apart(elbow, wrist, pos.head, crown)) + max(0, 0.13 - apart(from, elbow, pos.head, crown));
      if (cost < best) (best = cost), (by = turnBy); }
    dir.applyAxisAngle(axis, by);
  }
  function arm(s, g, dt) {
    // Fingers lie on the floor, they do not go into it: a closing hand rises on its knuckles.
    if (s === freeArm && g.wrist.y < 0.45) { let low = 9; for (let k = 0; k < 5; k++) low = min(low, finger(s, k, g.aim, g.wrist, s.fingers[k].x, 0.3)); g.wrist.y += 0.008 * Math.log1p(exp((0.004 - low) / 0.008)); }
    const { n } = s, sh = shoulderOf(s), to = d.subVectors(g.wrist, sh), far = smooth(0.8, 1.05, to.length() / armLong), up = smooth(-0.5, 0.3, to.y / to.length()), f = to.dot(new Vector3(0, 0, -1).applyQuaternion(q.chest)) / to.length();
    set(n("clavicle"), new Quaternion().copy(q.chest).multiply(turn(Z, s.k * (0.04 + 0.18 * up - 0.05 * far + 0.02 * air.x))).multiply(turn(Y, s.k * 0.3 * far * clamp(f))));
    const from = pos[n("arm1")].subVectors(at[n("arm1")], at[n("clavicle")]).applyQuaternion(q[n("clavicle")]).add(pos[n("clavicle")]).clone();
    // The elbow swings round to its new side, it never jumps across.
    a.subVectors(g.wrist, from).normalize(); b.copy(g.pole).addScaledVector(a, -g.pole.dot(a)).normalize(); offLegs(s, from, g.wrist, a, b); if (s.bendDir && dt) { const o = s.bendDir.addScaledVector(a, -s.bendDir.dot(a)).normalize(), by = atan2(new Vector3().crossVectors(o, b).dot(a), o.dot(b)); s.swing += clamp((140 * by - 23.6 * s.swing) * dt, -28 * dt, 28 * dt); s.swing = clamp(s.swing, -4, 4); b.copy(o).applyAxisAngle(a, s.swing * dt); } (s.bendDir ??= new Vector3()).copy(b);
    // Never quite straight, so it never snaps.
    const goal = g.wrist.clone(), L = goal.distanceTo(from), soft = armLong * 0.95; if (L > soft) goal.sub(from).multiplyScalar((soft + armLong * 0.048 * (1 - exp(-(L - soft) / (armLong * 0.048)))) / L).add(from); s.short = goal.distanceTo(g.wrist);
    const r = twoBones(s, from, goal, s.bendDir, new Vector3()), clav = q[n("clavicle")];
    const plain = new Quaternion().setFromUnitVectors(d.copy(s.upper).applyQuaternion(clav), r.u).multiply(clav), ease = (x, v) => { v = wrap(v); return x == null || !dt ? v : x + clamp(wrap(v - x) * (1 - exp(-dt * 25)), -8 * dt, 8 * dt); };
    s.own = ease(s.own, twist(e.copy(plain).invert().multiply(r.qu), s.upper)); set(n("arm1"), plain.multiply(turn(s.upper, s.own * 0.45))); set(n("arm2"), r.qu);
    s.roll = ease(s.roll, twist(e.copy(r.qf).invert().multiply(g.aim), s.fore)); set(n("fore1"), new Quaternion().copy(r.qf).multiply(turn(s.fore, s.roll * 0.2))); set(n("fore2"), new Quaternion().copy(r.qf).multiply(turn(s.fore, s.roll * 0.68)));
    set(n("hand"), g.aim); s.shut = s === freeArm && it.fist ? 0.9 : g.shut; if (g.grip) lamp.grip = (lamp.grip ?? new Vector3()).copy(g.grip).add(pos[n("hand")]);
  }
  function fingers(s, dt) {
    const free = s === freeArm;
    for (let k = 0; k < 5; k++) {
      const shut = s.fingers[k].go(s.shut, 0.16 + 0.05 * k, dt) + (free ? 0.05 * drift(it.time * 1.1, k * 2) + 0.02 * k : 0), hand = q[s.n("hand")], wrist = pos[s.n("hand")]; let back = 0;
      if (free && wrist.y < 0.45 && finger(s, k, hand, wrist, shut, 0) < 0.002) { let a1 = 0, b1 = 0.7; for (let i = 0; i < 7; i++) { back = (a1 + b1) / 2; if (finger(s, k, hand, wrist, shut, back) < 0.002) a1 = back; else b1 = back; } }
      const had = (s.back ??= [0, 0, 0, 0, 0]); back = had[k] = dt ? had[k] + (back - had[k]) * (1 - exp(-dt * (back > had[k] ? 40 : 9))) : back; // it lifts at once and sinks back slowly
      finger(s, k, hand, wrist, shut, back); for (let j = 0; j < 3; j++) set(`f${k + 1}${j + 1}_${s.s}`, fq[j].clone());
    }
  }

  function place(m) {
    random = seeded(seed);
    footRandom = seeded(seed);
    Object.assign(cur, { x: m.x, z: m.z, heading: m.heading ?? 0, speed: 0, spin: 0, push: 0 });
    gait.place(cur.x, cur.z, cur.heading);
    Object.assign(it, initialState(), { first: null });
    Object.assign(look, newLook());
    for (const o of springs) o.x = o.v = 0;
    level.x = tall.x = at.pelvis.y - 0.012;
    feel(cur);
    sideL.x = space.left;
    sideR.x = space.right;
    fore.x = space.ahead;
    foreR.x = space.aheadR;
    nod.x = min(1, gaze.ahead, gaze.aheadR);
    lampLift.x = 1;
    for (const s of arms) {
      s.bendDir = s.own = s.roll = null;
      s.swing = 0;
      s.back?.fill(0);
      for (const finger of s.fingers) {
        finger.x = s === lampArm ? 0.9 : 0.3;
        finger.v = 0;
      }
      for (const o of s.hang) o.x = o.v = 0;
    }
    const y = cur.heading;
    lampWay[0].x = cur.x - 0.31 * cos(y) - 0.44 * sin(y);
    lampWay[1].x = 1.17;
    lampWay[2].x = cur.z + 0.31 * sin(y) - 0.44 * cos(y);
    lamp.yaw.x = y;
    lamp.v.set(0, 0, 0);
    for (let i = 0; i < 90; i++) body(1 / 90, m);
    it.first = false;
    pose(0);
    pose(0);
    for (let i = 0; i < 60; i++) pose(1 / 60);
  }

  const walker = {
    object, update, place, LIMITS, bones: pos, turns: q, legs, gait, plan, state: it, S, lampBody: lamp,
    get steps() { return gait.steps; }, get free() { return it.free; }, get act() { return it.act; }, get how() { return it.g; }, get breath() { return air.x; }, get sniffs() { return it.sniffs; },
    eye: (o) => o.copy(eyeMid).applyQuaternion(q.head).add(pos.head), facing: (o) => o.set(0, 0, -1).applyQuaternion(q.head), nose: (o) => o.copy(noseTip).applyQuaternion(q.head).add(pos.head), lamp: (o) => o.copy(lamp.at),
    palm: (o) => o.copy(freeArm.palmOff).applyQuaternion(q.hand_R).add(pos.hand_R), top: () => a.copy(headTop).applyQuaternion(q.head).add(pos.head).y,
    // Puts the lantern where it hangs: g is its group, its hook at the origin, its body below.
    hangLamp(g) { const hook = lamp.grip ?? lamp.hook; g.position.copy(hook); d.subVectors(hook, lamp.at).normalize(); g.quaternion.setFromUnitVectors(Y, d).multiply(turn(Y, lamp.yaw.x)); },
  };
  return walker;
}
