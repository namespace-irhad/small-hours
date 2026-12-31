// The one who walks the house at night. No recorded clips: the feet are planned
// (gait.js), the weight hangs over them, and spine, head, arms and shirt follow
// in that order. All bones rest without a turn of their own (art/build.mjs), so a
// turn here is always a turn in the world. What the mind may ask: ../INTERFACE.md
import { Quaternion, Vector3 } from "three";
import { REST } from "./rest.js";
import { makeLantern, lampPath } from "./lantern.js";
import { makeReach } from "./reach.js";
import { makeFingers } from "./fingers.js";
import { makeAttention } from "./attention.js";
import { headClearance } from "./headroom.js";
import { elbowGuide } from "./elbow.js";
import { makeGait } from "./gait.js";
import { heelPin, soleDrop, stridePlan } from "./stride.js";
import { makeTails } from "./tails.js";
import { LIMITS } from "./steer.js";
import { makeRoom } from "./clear.js";
import { PI, sin, cos, min, max, abs, exp, atan2, hypot, sqrt, X, Y, Z, V, basis, clamp, drift, heavy, mix, seeded, smooth, softer, turn, twist, wrap } from "./maths.js";
export { LIMITS };

// Doorways of HOUSE.md: across x, open from z to z, that high.
const DOORS = [{ x: -2.2, z: [1.0, 1.8], high: 2.15 }, { x: -3.8, z: [2.2, 2.9], high: 2.05 }, { x: -3.8, z: [-1.6, -0.8], high: 2.15 }];
const SPINE = ["spine1", "spine2", "spine3", "chest"], SHARE = [0.16, 0.38, 0.68, 1];

const ABOVE_HIPS = [...SPINE, "neck1", "neck2", "neck3"];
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
  const arms = ["L", "R"].map((s, i) => {
    const n = name => name + "_" + s, r = REST.hands[s];
    const shoulder = at[n("arm1")], elbow = at[n("fore1")], wrist = at[n("hand")];
    const f = V(r.forward).normalize(), down = V(r.down);
    down.addScaledVector(f, -down.dot(f)).normalize();
    const u = elbow.clone().sub(shoulder), g = wrist.clone().sub(elbow);
    const reach = wrist.clone().sub(shoulder).normalize();
    const pole = u.clone().addScaledVector(reach, -u.dot(reach)).normalize();
    const bend = reach.clone().cross(pole).normalize();
    return {
      s, n, k: i ? 1 : -1, l1: u.length(), l2: g.length(),
      upper: u.clone().normalize(), fore: g.clone().normalize(), hinge: bend,
      uf: basis(u.normalize(), bend).invert(), ff: basis(g.normalize(), bend).invert(),
      twistAxis: at[n("arm2")].clone().sub(shoulder).normalize(),
      proximal: at[n("fore2")].clone().sub(elbow).normalize(),
      distal: wrist.clone().sub(at[n("fore2")]).normalize(),
      frame: basis(f, down).invert(), forward: f, side: V(r.side).normalize(), down,
      curl: r.curl.map(v => V(v).normalize()), palmOff: V(r.palm).sub(wrist),
      own: null, roll: null, bendDir: null,
      fingers: Array.from({ length: 5 }, () => heavy(i ? 0.3 : 0.9)), hang: [heavy(), heavy()],
    };
  });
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
  const lean = H(), stoop = H(), push = H(), spin = H(), tall = H(), swayX = H(), swayZ = H(), pelvisYaw = H(), pelvisRoll = H(), crouch = H(), back = H(), bend = H(), tip = H(), side = H(), twistBy = H(), alert = H(), air = H(), lampWay = [H(), H(), H()], lampLift = H(), flare = H(), puff = H(), sideL = H(), sideR = H(), fore = H(), foreR = H(), nod = H(), dodgeX = H(), dodgeZ = H(), close = H();
  // solids: the boxes of the house. Without them he moves as if he were alone on a plain.
  const level = H(), stabilize = H(), swingRoom = H();
  const room = makeRoom(solids), space = { left: 9, right: 9, ahead: 9, aheadR: 9 }, gaze = { ...space }, tuck = { left: 0, right: 0 };
  const clearance = headClearance(room);
  const path = lampPath(room, plan), reachHand = makeReach(freeArm, pos, room, plan);
  const look = makeAttention(() => random(), plan);
  const initialState = () => ({ act: "none", g: 0, time: 0, since: 0, pace: 1, free: true, breath: 0, phase: 0.3, sniff: 0, sniffAt: 0, sniffs: 0, sniffLeft: 0, blink: 0, nextBlink: 2, first: true, gone: 0, reach: new Vector3(), peerAt: new Vector3(), knee: 0,
    onto: null, ontoK: 0, ontoAt: null, hasBraced: false, grip: 0, prop: null, fist: false, short: false, phaseAct: 0 });
  const it = initialState();
  const cur = { x: 0, z: 0, heading: 0, speed: 0, spin: 0, push: 0 }, lamp = makeLantern(plan);

  const DOWN = { listen: 1.1, sniff: 1.1, peer: 3.1, reach: 1.55 };
  function decide(dt, m) {
    // One act at a time; the next begins when the last has let go of him.
    it.fist = !!m.fist;
    it.short = !!m.depth || (it.act === "peer" && it.short);
    it.hasBraced = it.short && (!!it.onto || it.hasBraced);
    it.grip = close.go(clamp(m.grip ?? 0), 0.105, dt);
    it.ontoK = clamp(it.ontoK + (it.onto ? dt / 0.78 : -dt / 0.84));
    if (it.onto) {
      if (!it.ontoAt) it.ontoAt = new Vector3().copy(it.onto);
      const distance = it.ontoAt.distanceTo(it.onto);
      if (distance) it.ontoAt.lerp(it.onto, min(1, 1.36 * dt / distance));
    }
    else if (!it.ontoK) it.ontoAt = null;
    const asked = m.act ?? "none", quiet = cur.speed < 0.02 && abs(cur.spin) < 0.05 && ((asked === "reach" && it.act === "none") || (!gait.feet.some((f) => f.swing) && gait.wait > 0.12)); // the hand may start while the last step lands
    if (it.act === "none" || (it.g <= 0 && it.act !== asked)) { it.act = "none"; if (asked !== "none" && quiet) { it.act = asked; it.g = 0; it.since = 0; it.phaseAct = random(); } }
    const on = it.act !== "none" && it.act === asked && cur.speed < 0.05, D = DOWN[it.act] ?? 1;
    // Not one even pull: he gives in to the weight, holds, goes on.
    const uneven = 1 + (it.act === "peer" ? 0.15 : 0.3) * sin(it.time * 2.3 + 1) - (it.act === "peer" ? 0.45 : it.act === "reach" ? 0.2 : 0) * exp(-(((it.g - 0.55) / 0.1) ** 2));
    if (it.act !== "none") { it.since += dt; it.g = clamp(it.g + (on ? (it.act === "peer" && m.depth && it.g >= m.depth ? 0 : dt / D) : -dt / (D * (it.act === "reach" ? 1 : it.act === "peer" ? 0.87 : 0.82))) * uneven); if (!on && it.g <= 0) it.act = "none"; }
    it.free = it.act === "none" || (!on && it.g < 0.08);
    if (m.reach && it.act === "reach") {
      const distance = it.reach.distanceTo(m.reach);
      const follow = 1 - exp(-dt * mix(8, 80, smooth(0.50, 0.9, it.g)));
      if (distance) it.reach.lerp(m.reach, it.g < 0.05 ? 1 : min(follow, 2.24 * dt / distance));
    }
  }
  const ch = (act, from, to) => (it.act === act ? softer((it.g - from) / (to - from)) : 0);

  function headroom(m) {
    let high = m.headroom ?? 2.7; const fx = -sin(cur.heading), fz = -cos(cur.heading);
    if (abs(fx) > 0.5) for (const o of doors) { const t = (o.x - cur.x) / fx, z = cur.z + fz * t; if (t > -0.3 && t < 1.0 && z > o.z[0] + 0.1 && z < o.z[1] - 0.1) high = min(high, o.high); }
    return high;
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
    const cut = it.time === 0 && m.act === "peer" && m.depth && m.prop;
    it.onto = reachHand.pressure.sample(dt, m.prop, cut);
    if (cut) {
      // The camera has already cut to inside the glass. Start with the
      // hand over its base, with no transit through the glass from rest.
      it.ontoK = 1;
      freeArm.bendDir = freeArm.own = freeArm.roll = null;
      freeArm.swing = 0;
    }
    for (let i = 1; i <= n; i++) {
      it.time += h; cur.x = mix(x0, m.x, i / n); cur.z = mix(z0, m.z, i / n); cur.heading = h0 + (dh * i) / n; cur.speed = mix(speed0, m.speed ?? 0, i / n);
      cur.spin = spin.go(spinNow, 0.1, h); cur.push = push.go(dt ? ((m.speed ?? 0) - speed0) / dt : 0, 0.12, h);
      alert.go(m.alert ?? 0, 0.5, h);
      decide(h, m);
      look.update(h, m, it, cur, pos.head, alert.x);
      breathe(h);
      const held = it.act !== "none" && it.g > (it.act === "reach" ? 0.2 : 0.02); gait.tick(h, cur, held ? { weight: it.act === "listen" ? 0.42 * look.side * look.hold - 0.10 : it.act === "sniff" ? 0.25 : it.act === "peer" ? -0.2 : -0.45 } : null);
      body(h, m);
    }
    pose(dt, m); return walker;
  }

  // Room for the lamp and the arms where he stands now, no more than they want to have.
  const WANT = { left: 0.52, right: 0.46, ahead: 0.75, aheadR: 0.75 };
  function feel(m) { room.follow(m.x, m.z); const down = it.act === "peer" || it.act === "reach" ? it.g : 0; const on = 0.25 * (m.speed ?? 0), y = m.heading + clamp(0.3 * cur.spin, -0.25, 0.25); room(m.x - sin(y) * on, m.z - cos(y) * on, y, 0.75 - 0.6 * down, 1.45 - 0.5 * down, 0.12 + sideL.x * 0.6, space); room(m.x, m.z, y + look.yaw.x * 0.8, 1.35 - down, 1.8 - down, 0.12, gaze); for (const k in WANT) space[k] = min(WANT[k], space[k]); }

  function breathe(h) {
    const holds = max(look.hold, 0.65 * ch("peer", 0.70, 0.97)), rate = mix(mix(4.6, 3.6, clamp(cur.speed / 0.45)), 6, alert.x) * (1 + 0.12 * drift(it.time, 2)); let to;
    if (it.act === "sniff" && it.g > 0.7) {
      if (it.sniffLeft <= 0 && it.sniffAt <= 0) { it.sniffLeft = 3 + Math.floor(random() * 3); it.sniffAt = 0.1; }
      it.sniffAt -= h; if (it.sniffAt <= 0 && it.sniffLeft > 0) { it.sniffLeft--; it.sniffs++; it.sniff = 1; it.breath = min(1, it.breath + 0.42); it.sniffAt = it.sniffLeft ? 0.3 + 0.28 * random() : 2.2 + 0.7 * random(); }
      if (!it.sniffLeft && it.sniffAt < 1.8) it.breath += (-0.9 - it.breath) * (1 - exp(-h * 1.6)); to = it.breath; it.phase = 0.6;
    } else { it.phase = (it.phase + (h / rate) * (1 - holds)) % 1; const p = it.phase; to = p < 0.38 ? -1 + 2 * softer(p / 0.38) : p < 0.46 ? 1 : 1 - 2 * softer((p - 0.46) / 0.46); to = min(1, to * (1 - 0.35 * alert.x) + 0.13 * look.lift); it.breath = to; it.sniffLeft = 0; it.sniffAt = 0.15; }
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
    // Give him room between the knees. A close grab takes the hips
    // backwards. Reaching beyond the toes needs a forward transfer.
    const far = smooth(0.605, 1.0, rx);
    const searching = low * reachDown, acrossReach = smooth(0.05, -0.4, ry);
    crouch.go(0.5 * peer + (0.056 + 0.464 * low + 0.022 * low * far + 0.035 * low * acrossReach) * reachDown
      + 0.025 * alert.x + 0.05 * stoop.x, 0.18, h);
    back.go(0.224 * peer + (0.241 - 0.156 * far - 0.037 * acrossReach) * searching, 0.2, h);
    const near = headroom(m); stoop.go(near > 2.4 ? 0 : clamp((2.05 - (near - 0.13)) / 0.24, 0.45, 1.5), 0.55, h, 0.95);
    // Let the shoulders lead the hips out of a tight spot. The neck
    // and spine can turn farther without pulling the feet along.
    let avoidX = 0, avoidZ = 0;
    if (it.first === false && room.nearby.length) {
      for (const part of ["arm1_L", "arm1_R"]) {
        c.copy(pos[part]);
        c.x -= dodgeX.x;
        c.z -= dodgeZ.x;
        const x = c.x, z = c.z;
        room.slide(c, 0.11, c.y - 0.15, c.y + 0.12);
        if (abs(c.x - x) > abs(avoidX)) avoidX = c.x - x;
        if (abs(c.z - z) > abs(avoidZ)) avoidZ = c.z - z;
      }
    }
    dodgeX.go(clamp(avoidX, -0.12, 0.12), 0.2, h);
    dodgeZ.go(clamp(avoidZ, -0.12, 0.12), 0.2, h);
    const dl = dodgeX.x * cos(cur.heading) - dodgeZ.x * sin(cur.heading), db = -dodgeX.x * sin(cur.heading) - dodgeZ.x * cos(cur.heading);
    // Narrow the lateral shift when the support foot is beside a jamb.
    // He needs a channel between upper arm and knee even during transfer.
    let across = lat * plan.transfer * (1 - 0.18 * walk) * (1 - 0.4 * max(peer, reachDown)) + dl;
    across += clamp(0.20 * ry, -0.079, 0.070) * searching;
    if (room.nearby.length) {
      const x = cur.x + 0.14 * cur.speed * A[0], z = cur.z + 0.14 * cur.speed * A[1];
      const left = min(room.sweep(x, z, -R[0], -R[1], 0.68, 0.08, 0.52, 1.58),
        room.sweep(x + 0.18 * A[0], z + 0.18 * A[1], -R[0], -R[1], 0.68, 0.08, 0.52, 1.58));
      const right = min(room.sweep(x, z, R[0], R[1], 0.68, 0.08, 0.52, 1.58),
        room.sweep(x + 0.2 * A[0], z + 0.2 * A[1], R[0], R[1], 0.68, 0.08, 0.52, 1.58),
        room.sweep(x + 0.34 * A[0], z + 0.34 * A[1], R[0], R[1], 0.68, 0.08, 0.52, 1.58));
      // Start giving a jamb room while the shoulder is still one step
      // away. In a narrow opening share the remaining space between arms.
      const lo = min(0.055, 0.272 + 0.047 * searching * acrossReach - left), hi = max(-0.075, right - 0.287);
      across = lo <= hi ? clamp(across, lo, hi) : (lo + hi) * 0.5;
    }
    swayX.go(across, 0.1, h);
    swayZ.go(ahead * 0.22 - 0.02 * walk - back.x + db, 0.12, h);
    const swing = fwd(fr) - fwd(fl), mean = (wrap(fl.yaw - hx) + wrap(fr.yaw - hx)) / 2;
    pelvisYaw.go(mean * 0.45 + 0.24 * swing, 0.13, h); pelvisRoll.go(0.045 * w * walk + 0.03 * w * (1 - walk) - 0.012, 0.14, h);
    // Shoulders lead into a turn and swing against the hips; he falls onto the bad leg.
    twistBy.go(clamp(cur.spin * 0.42, -0.35, 0.35) - 0.2 * swing + 0.22 * look.yaw.x * (it.act === "none" ? 1 : 0.8) * (1 - 0.8 * reachDown) + (0.294 - 0.38 * ry + 0.063 * far - 0.098 * acrossReach) * reachDown + 0.07 * peer + 0.03 * drift(t, 3), 0.3, h, 0.8);
    side.go((w > 0 ? -0.1 * w : -0.045 * w) * (0.35 + 0.65 * walk) + 0.02 * drift(t * 0.7, 6) - 0.046 * look.side * look.hold - 0.05 * look.yaw.x * (1 - reachDown) - (0.071 + 0.03 * far + 0.043 * acrossReach) * reachDown + 0.01 * peer, 0.24, h, 0.85);
    const brisk = smooth(0.45, 0.75, cur.speed);
    lean.go(-0.25 * cur.push - plan.lean * (0.065 * walk + 0.02 * brisk), 0.26, h, 0.75);
    tip.go(-0.535 * peer - (0.11 + 0.478 * low) * reachDown - 0.1 * stoop.x, 0.2, h);
    let ask = -0.585 * peer - 0.33 * stoop.x + 0.042 * look.hold + 0.028 * look.lift + 0.05 * ch("sniff", 0.1, 0.9) - 0.02 * alert.x + 0.4 * smooth(0.75, 0.5, nod.x) * (1 - reachDown) * (1 + 0.5 * peer); // his long neck keeps back from what stands before him
    Object.assign(S, { py: hx + pelvisYaw.x, cy: hx + twistBy.x, pp: tip.x + lean.x * 0.35, pr: pelvisRoll.x, cr: side.x });
    ask -= reachDown * (0.053 + low * (0.531 + 0.216 * far + 0.018 * acrossReach));
    bend.go(ask, 0.2, h); S.bend = bend.x + lean.x * 0.65 + air.x * 0.012 + 0.012 * drift(t * 1.3, 9) * (1 - 0.9 * look.hold); S.stiff = 0;
    sideL.go(space.left, 0.26, h); sideR.go(space.right, 0.26, h); fore.go(space.ahead, 0.22, h); foreR.go(space.aheadR, 0.22, h); nod.go(min(1, gaze.ahead, gaze.aheadR), 0.25, h); tuck.left = smooth(0.52, 0.36, sideL.x); tuck.right = smooth(0.45, 0.33, sideR.x);
    // Take the light forward before stooping and hold it clear until
    // the free hand has passed the knees on the way back up.
    const aside = searching, cross = acrossReach * aside;
    const extend = ch("reach", 0.09, 0.56) * smooth(1.35, 0.45, it.reach.y) * (1 - aside ** 2) * (1 - acrossReach);
    lampLift.go(1 + (it.short ? 0.35 : -0.9) * peer - 0.55 * aside - 0.11 * cross - 0.15 * extend + 0.035 * look.hold + 0.032 * look.lift, 0.2, h);
    const up = mix(0.33, 1.17 + plan.carry - 0.14 * stoop.x, lampLift.x);
    const out = 0.35 + 0.015 * aside + 0.15 * peer - 0.04 * cross - 0.12 * extend;
    const aheadLamp = mix(0.80, 0.52, lampLift.x) + 0.19 * aside + 0.010 * cross + 0.23 * extend;
    const lateral = swayX.x * 0.8 * (1 - aside), probe = 0.105 * plan.armLag * cur.speed;
    const x = cur.x + lateral * R[0] + probe * A[0], z = cur.z + lateral * R[1] + probe * A[1];
    const y = up + (tall.x - at.pelvis.y) * 0.55 * lampLift.x + 0.006 * drift(t * 2, 5) * (1 - 0.9 * look.hold);
    const spread = atan2(out, aheadLamp) + twistBy.x * 0.56 * (1 - aside - 0.85 * extend) - 0.135 * tuck.left;
    const goal = path.guide(lampGoal, h, x, z, y, hx + 0.115 * cur.spin, spread, hypot(out, aheadLamp));
    if (it.first === false && pos.head) { const X1 = goal.x - pos.head.x, Z1 = goal.z - pos.head.z, l = hypot(X1, Z1) || 1, need = 0.25 * smooth(0.12, 0.02, max(pos.head.y - 0.16 - goal.y, goal.y - 0.53 - pos.head.y)); if (l < need) { goal.x += (X1 / l) * (need - l); goal.z += (Z1 / l) * (need - l); } }
    const follow = 0.126 * plan.armLag;
    swingRoom.go(lamp.tilt, 0.078, h);
    lampWay[0].go(goal.x, follow, h, 0.89);
    lampWay[2].go(goal.z, follow, h, 0.89);
    lampWay[1].go(goal.y, 0.16 * plan.armLag, h, 0.84);
    // Feet decide how high he can stand.
    footTurns();
    const top = tallest();
    const loaded = f => f.landed < 0.205 ? sin(PI * f.landed / 0.205) ** 2 : 0;
    const compression = plan.yield * (0.011 * loaded(fl) + 0.015 * loaded(fr)) * (0.35 + 0.65 * walk);
    tall.go(min(at.pelvis.y - 0.012 - crouch.x + 0.005 * air.x, top - 0.004) - compression, 0.1, h, 0.9);
    level.go(tall.x, 0.55, h);
    stabilize.go(plan.steady * smooth(0.02, 0.22, cur.speed) * smooth(0.20, 0.04, crouch.x), 0.17, h);
    const [along, acrossArm] = freeArm.hang;
    along.go(-0.31 * swing * (0.35 + 0.65 * walk) - cur.push * 0.3, 0.34 * plan.armLag, h, 0.55);
    acrossArm.go(0.05 * w, 0.4 * plan.armLag, h, 0.6);
    // Lead from the shoulders. The wrist buffers rapid changes of heading.
    const angle = hx + 0.62 * twistBy.x - 0.42 + 0.37 * peer - 0.09 * aside - 0.26 * cross + 0.45 * max(0, path.arc.x) + 0.035 * drift(t, 1) * (1 - 0.9 * look.hold);
    lamp.yaw.go(lamp.yaw.x + wrap(angle - lamp.yaw.x), 0.25 * plan.armLag, h, 0.86);
    if (it.first === 0) it.first = false;
  }
  const pelvisAt = (o) => o.set(cur.x + swayX.x * cos(cur.heading) - swayZ.x * sin(cur.heading), tall.x, cur.z - swayX.x * sin(cur.heading) - swayZ.x * cos(cur.heading));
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

  function pose(dt, m = {}) {
    footTurns(); tall.x = min(tall.x, tallest(true)); // a planted foot is never pulled along
    pelvisAt(pos.pelvis); set("pelvis", ypr(S.py, S.pp, S.pr)); SPINE.forEach((n, i) => set(n, trunk(i, S))); set("ribs", q.spine3);
    const fill = air.x * 0.028 + 0.02 * puff.x; bone.ribs.scale.set(1 + fill, 1 + fill * 0.5, 1 + fill * 1.6);
    // ---- legs
    hips();
    legs.forEach((l, i) => {
      const f = gait.feet[i], y = mix(wrap(f.yaw - S.py), 0, 0.35) + S.py;
      const roomForKnee = (i ? sideR.x : sideL.x) - 0.10;
      const inside = max(0, l.k * swayX.x - 0.032) * ch("reach", 0.08, 0.78);
      const spread = 0.10 - 1.83 * inside + (0.28 + 0.06 * ch("peer", 0.15, 0.75) + 0.012 * ch("reach", 0.15, 0.75)) * clamp(crouch.x / 0.45) * clamp(roomForKnee / 0.28, 0.35, 1);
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
    const still = 0.012 * (1 - 0.84 * look.hold);
    const sn = puff.x, reachOut = 0.18 * ch("sniff", 0.2, 0.9) + 0.03 * sn;
    const yawH = look.yaw.x + still * drift(it.time, 1);
    const pitchH = look.pitch.x + 0.05 * sn + still * drift(it.time * 1.1, 4) - 0.12 * smooth(0, 1, stoop.x) + 0.1 * S.pp;
    const rollH = look.roll.x + 0.25 * S.cr + still * drift(it.time * 0.8, 8);
    let head = ypr(cur.heading + yawH, pitchH, rollH);
    // Neck extensors counter part of the gait bounce. Keep the skull
    // oriented at the requested target while moving the neck underneath it.
    const compensate = ypr(swayX.x * 1.1 * stabilize.x,
      clamp((level.x - tall.x) * 3.5, -0.12, 0.12) * stabilize.x, 0);
    function neck() {
      set("neck1", e.copy(q.chest).slerp(head, 0.2).multiply(compensate));
      set("neck2", e.copy(q.chest).slerp(head, 0.48 - reachOut * 0.6).multiply(compensate));
      set("neck3", e.copy(q.chest).slerp(head, 0.76 - reachOut).multiply(compensate));
      set("head", head);
    }
    neck();
    if (look.pursue(dt, it, cur, pos.head, yawH, pitchH)) {
      head = ypr(cur.heading + yawH + look.followYaw.x, pitchH + look.followPitch.x, rollH);
      neck();
    }
    const avoid = clearance.turn(dt, pos, head);
    if (avoid) {
      for (const name of ABOVE_HIPS) set(name, e.multiplyQuaternions(avoid, q[name]));
      set("ribs", q.spine3);
      set("head", head);
    }
    set("jaw", new Quaternion().copy(head).multiply(turn(X, -(0.03 + 0.05 * smooth(0.2, -1, air.x)) * (1 - 0.88 * look.hold) - 0.06 * ch("peer", 0.5, 1))));
    faceMoves(dt);
    // ---- arms
    const hands = armGoals(m, dt);
    arms.forEach((s, i) => arm(s, hands[i], dt));
    for (const s of arms) fingers(s);
    // ---- shirt
    const yaw = turn(Y, S.py); legs.forEach((l, i) => { halfway("knee_" + l.s, l.n("thigh"), l.n("shin"), 0.026); d.subVectors(l.knee, l.hip); for (const n of ["front", "back"]) set(`${n}_${l.s}`, tail(i, n === "front", d, yaw, e));
      // Bent double, the thigh draws the front tail out of the fold below his belly.
      const lap = LAP * smooth(0.7, 1.6, atan2(-(d.x * sin(S.py) + d.z * cos(S.py)), -d.y)); d.normalize().multiplyScalar(lap).y += 0.4 * lap; bone["front_" + l.s].position.subVectors(at["front_" + l.s], at.pelvis).add(d.applyQuaternion(inverse.copy(q.pelvis).invert())); });
    for (const s of arms) halfway("elbow_" + s.s, s.n("arm2"), s.n("fore1"), 0.014);
    // ---- lantern
    lamp.hang(dt, pos.hand_L, q.hand_L, hands[0].plant);
  }

  function faceMoves(dt) {
    if (it.time > it.nextBlink) { it.blink = 0.3; it.nextBlink = it.time + 2.5 + 5 * random(); } it.blink = max(0, it.blink - dt); const shut = it.blink ? sin((PI * it.blink) / 0.3) ** 2 : 0, listen = ch("listen", 0.4, 1), half = 0.12 + 0.5 * listen + 0.3 * ch("sniff", 0.4, 1);
    face[0] = max(shut, half + 0.12); face[1] = max(shut, half); face[2] = flare.x;
    const yaw = mix((look.next?.yaw ?? look.yaw.to) - look.yaw.x, look.leadYaw, look.share);
    const pitch = mix((look.next?.pitch ?? look.pitch.to) - look.pitch.x, look.leadPitch, look.share);
    const y = look.eyesYaw.go(clamp(yaw, -0.4, 0.4) + 0.03 * drift(it.time * 2, 3), 0.09, dt);
    const p = look.eyesPitch.go(clamp(pitch, -0.3, 0.3), 0.09, dt);
    for (const o of eyes) o?.quaternion.setFromAxisAngle(Y, y).multiply(turn(X, p));
  }

  function armGoals(m, dt) {
    const [l, r] = arms, cy = S.cy;
    // The lamp hand: a fist round the wire, the forearm out in front.
    const hookL = new Vector3(lampWay[0].x, lampWay[1].x, lampWay[2].x);
    const peer = ch("peer", 0.15, 0.7), low = ch("reach", 0.15, 0.7) * smooth(0.8, 0.06, it.reach.y);
    const settle = it.short ? 0 : ch("peer", 0.59, 0.94);
    const spot = path.ground(cur, settle);
    const plant = spot ? settle : 0;
    const offset = c.subVectors(hookL, shoulderOf(l));
    const reach = -sin(cur.heading) * offset.x - cos(cur.heading) * offset.z;
    const folded = max(smooth(0.485, 0.285, path.reach.x), smooth(0.22, -0.05, reach));
    // Turn the wrist down when he must hold the light wide of a jamb.
    const lateral = -cos(cur.heading) * offset.x + sin(cur.heading) * offset.z;
    const wide = room.nearby.length ? smooth(0.275, 0.38, lateral) * (1 - max(low, peer, folded)) : 0;
    const pitch = -0.09 - 0.09 * peer - 0.117 * low - 0.29 * folded - 0.16 * wide;
    const yaw = lamp.yaw.x + (spot ? wrap(spot.yaw - lamp.yaw.x) * plant : 0);
    const aim = lamp.aim(yaw, mix(pitch, -0.235, plant));
    const pole = new Vector3(-0.75 + 0.5 * tuck.left, -0.75 + 0.66 * peer + 1.15 * low, 0.55);
    pole.lerp(c.set(-0.93, -0.16, -0.23), low);
    pole.lerp(c.set(-0.76, 0.28, -0.4), plant);
    if (spot) hookL.lerp(spot.point, plant);
    const hold = lamp.wrist(hookL, aim);
    if (plant < 1) {
      // The hook is ahead of his wrist. A clear tin still leaves the
      // wrist vulnerable when he folds the elbow around his belt.
      const trunk = c.subVectors(pos.chest, pos.pelvis);
      const radial = d.subVectors(hold, pos.pelvis);
      radial.addScaledVector(trunk, -clamp(radial.dot(trunk) / trunk.lengthSq()));
      const radius = radial.length();
      const cushion = 0.014 * Math.log1p(exp((0.226 - radius) / 0.014));
      const anchor = b.copy(hookL).addScaledVector(radial, cushion / max(radius, 0.01));
      // The base swings further in than the hook as the knee advances.
      // Reserve a hand's breadth at the thigh before the wall projection.
      const axis = c.subVectors(pos.shin_L, pos.thigh_L);
      const away = d.set(0, -0.216, 0).applyAxisAngle(X, swingRoom.x + mix(pitch, -0.235, plant))
        .applyAxisAngle(Y, yaw).add(anchor).sub(pos.thigh_L);
      away.addScaledVector(axis, -clamp(away.dot(axis) / axis.lengthSq()));
      const gap = away.length();
      if (gap < 0.241) anchor.addScaledVector(away, 0.011 * Math.log1p(exp((0.170 - gap) / 0.011)) / max(gap, 0.04));
      room.slide(anchor, 0.083, anchor.y - 0.24, anchor.y + 0.04);
      hold.addScaledVector(anchor.sub(hookL), 1 - plant);
    }
    const left = {
      wrist: hold, aim, plant,
      pole: pole.applyAxisAngle(Y, cy), shut: 1,
    };
    return [left, reachHand.goal(dt, shoulderOf(r), cur, it, cy, tuck.right, ch)];
  }
  const shoulderOf = (s) => new Vector3().subVectors(at[s.n("arm1")], at[s.n("clavicle")]).applyQuaternion(q.chest).add(new Vector3().subVectors(at[s.n("clavicle")], at.chest).applyQuaternion(q.chest)).add(pos.chest);

  const poseFingers = makeFingers(freeArm, reachHand.across);
  const lampGoal = new Vector3();
  const guideElbow = elbowGuide(pos, q, room, legs);
  function arm(s, g, dt) {
    if (s === freeArm) s.digits = poseFingers(g, it, dt, plan.armLag);
    const { n } = s, sh = shoulderOf(s), to = d.subVectors(g.wrist, sh), far = smooth(0.8, 1.05, to.length() / armLong), up = smooth(-0.5, 0.3, to.y / to.length()), f = to.dot(new Vector3(0, 0, -1).applyQuaternion(q.chest)) / to.length();
    // The shoulder blade comes around his ribs as the right hand
    // crosses the midline. The elbow can keep some bend at full reach.
    const cross = s === freeArm ? smooth(-0.10, -0.39, to.dot(c.copy(X).applyQuaternion(q.chest))) * g.reach : 0;
    const forward = (0.30 + 0.21 * cross) * far * clamp(f);
    const raise = 0.04 + 0.18 * up - 0.05 * far + 0.02 * air.x + 0.028 * look.lift;
    set(n("clavicle"), e.copy(q.chest).multiply(turn(Z, s.k * raise)).multiply(turn(Y, s.k * forward)));
    const from = pos[n("arm1")].subVectors(at[n("arm1")], at[n("clavicle")]).applyQuaternion(q[n("clavicle")]).add(pos[n("clavicle")]).clone();
    // Ease into the ends of the elbow range. Unreachable requests leave
    // a measurable shortfall instead of snapping the joint straight.
    const goal = g.wrist.clone().sub(from);
    const L = goal.length(), long = s.l1 + s.l2, soft = long * (0.95 + 0.04 * (g.plant ?? 0));
    const close = long * 0.278, near = long * 0.335;
    const extension = long * 0.998 - soft;
    if (L > soft) goal.setLength(soft + extension * (1 - exp(-(L - soft) / extension)));
    else if (L < near) goal.setLength(close + (near - close) * exp((L - near) / (near - close)));
    goal.add(from);
    s.short = goal.distanceTo(g.wrist);
    const pole = guideElbow(s, from, goal, g.pole, g.aim, dt);
    const r = twoBones(s, from, goal, pole, new Vector3()), clav = q[n("clavicle")];
    const plain = new Quaternion().setFromUnitVectors(d.copy(s.upper).applyQuaternion(clav), r.u).multiply(clav), ease = (x, v) => { v = wrap(v); return x == null || !dt ? v : x + clamp(wrap(v - x) * (1 - exp(-dt * 25)), -8 * dt, 8 * dt); };
    // The upper twist bone sits 14 mm off the shoulder–elbow line.
    // Twist each piece along its own offset to preserve the actual grip at
    // the end of the chain, including during a change of pronation.
    s.own = ease(s.own, twist(e.copy(plain).invert().multiply(r.qu), s.upper));
    set(n("arm1"), e.copy(r.qu).multiply(turn(s.twistAxis, -s.own * 0.55)));
    set(n("arm2"), r.qu);
    if (s === freeArm && it.ontoK > 0 && it.ontoK < 1) {
      // On approach ease radial deviation back toward the forearm.
      // Release this correction before the finger pads take pressure.
      const side = d.copy(s.side).applyQuaternion(g.aim);
      const swing = Math.asin(clamp(side.dot(r.f), -1, 1));
      const share = smooth(1, 0.86, it.ontoK);
      if (abs(swing) > 0.24) {
        const correction = Math.sign(swing) * 0.025 * Math.log1p(exp((abs(swing) - 0.46) / 0.025));
        g.aim.premultiply(turn(side.cross(r.f).normalize(), -correction * share));
      }
    }
    s.roll = ease(s.roll, twist(e.copy(r.qf).invert().multiply(g.aim), s.fore));
    set(n("fore1"), e.copy(r.qf).multiply(turn(s.proximal, s.roll * 0.32)));
    set(n("fore2"), e.copy(r.qf).multiply(turn(s.distal, s.roll * 0.88)));
    set(n("hand"), g.aim);
  }
  function fingers(s) {
    const digits = s === lampArm ? lamp.fingers : s.digits;
    for (let k = 0; k < 5; k++) {
      e.copy(q[s.n("hand")]);
      for (let j = 0; j < 3; j++) set(s.n(`f${k + 1}${j + 1}`), e.multiply(digits[k][j]));
    }
  }

  function place(m) {
    random = seeded(seed);
    footRandom = seeded(seed);
    Object.assign(cur, { x: m.x, z: m.z, heading: m.heading ?? 0, speed: 0, spin: 0, push: 0 });
    gait.place(cur.x, cur.z, cur.heading);
    Object.assign(it, initialState(), { first: null });
    look.reset();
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
    path.reset();
    clearance.reset();
    reachHand.reset();
    lamp.reset(y);
    for (let i = 0; i < 90; i++) body(1 / 90, m);
    it.first = false;
    pose(0);
    pose(0);
    for (let i = 0; i < 60; i++) pose(1 / 60);
  }

  const walker = {
    object, update, place, LIMITS, bones: pos, turns: q, legs, arms, gait, plan, state: it, attention: look, pressure: reachHand.pressure.rest, S, lampBody: lamp,
    get steps() { return gait.steps; }, get free() { return it.free; }, get act() { return it.act; }, get how() { return it.g; }, get breath() { return air.x; }, get sniffs() { return it.sniffs; },
    eye: (o) => o.copy(eyeMid).applyQuaternion(q.head).add(pos.head), facing: (o) => o.set(0, 0, -1).applyQuaternion(q.head), nose: (o) => o.copy(noseTip).applyQuaternion(q.head).add(pos.head), lamp: (o) => o.copy(lamp.at),
    palm: (o) => o.copy(freeArm.palmOff).applyQuaternion(q.hand_R).add(pos.hand_R), top: () => a.copy(headTop).applyQuaternion(q.head).add(pos.head).y,
    // Puts the lantern where it hangs: g is its group, its hook at the origin, its body below.
    hangLamp(g) { g.position.copy(lamp.hook); g.quaternion.copy(lamp.turn); },
  };
  return walker;
}
