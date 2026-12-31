// The one who sleeps by the fire. Nothing of him is a recorded clip: every
// frame the spine, the neck, the arms and the fingers are worked out from what
// the rules say he does. All bones rest without a turn of their own (see
// art/monster/build.mjs), so a turn here is always a turn in the world.
import { Quaternion, Vector3, Matrix4 } from "three";
import model from "../../assets/models/monster.glb.gz";
import { asset } from "../render/load.js";
import { REST } from "./rest.js";
import { dress } from "./look.js";

const V = (a) => new Vector3(...a), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), UP = Y;
const { PI, sin, cos, min, max, abs, exp, atan2, hypot } = Math, RAD = PI / 180;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const turn = (axis, a) => new Quaternion().setFromAxisAngle(axis, a);
// A value that has weight. zeta below 1 lets it run a little past and settle.
const heavy = (x = 0) => ({ x, v: 0, go(to, time, dt, zeta = 1) { const w = 2 / time, n = Math.ceil(dt * w * 4) || 1, h = dt / n; for (let i = 0; i < n; i++) { this.v += (w * w * (to - this.x) - 2 * zeta * w * this.v) * h; this.x += this.v * h; } return this.x; } });
// Slow, never repeating unrest.
const drift = (t, k) => 0.5 * sin(t * 0.61 + k) + 0.3 * sin(t * 1.13 + k * 2.7) + 0.2 * sin(t * 2.07 + k * 5.1);
const nearest = (a, b) => a + 2 * PI * Math.round((b - a) / (2 * PI)); // a, by whole turns next to b
// Follows an angle the short way, but never keeps a whole turn too many: how far
// skin is wrung between two joints. It may lag, the joints themselves do not.
function ease(x, to, dt) {
  to = nearest(to, 0); if (x == null) return to;
  if (abs(nearest(to, x)) < 1.15 * PI) to = nearest(to, x);
  return x + clamp((to - x) * (1 - exp(-dt * 30)), -9 * dt, 9 * dt);
}
const m4 = new Matrix4();
const basis = (a, b) => { const c = new Vector3().crossVectors(a, b); return new Quaternion().setFromRotationMatrix(m4.makeBasis(a, b, c)); };
// The turn about an axis that is in q.
const twist = (q, axis) => 2 * atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w);
const breathe = (p) => (p < 0.4 ? smooth(0, 1, p / 0.4) : p < 0.5 ? 1 : p < 0.85 ? 1 - smooth(0, 1, (p - 0.5) / 0.35) : 0);

export async function loadMonster() {
  const object = await asset(model);
  const bone = {}, list = [], at = {}, q = {}, pos = {};
  object.updateMatrixWorld(true);
  object.traverse((o) => { if (o.isBone) { bone[o.name] = o; list.push(o); at[o.name] = o.getWorldPosition(new Vector3()); q[o.name] = new Quaternion(); pos[o.name] = at[o.name].clone(); } });
  const look = await dress(object);
  const eyes = ["eyeL", "eyeR"].map((n) => object.getObjectByName(n)), lids = object.getObjectByName("body");

  // Places a bone: turned by q in the world, hanging from its parent.
  const inverse = new Quaternion();
  function set(name, turnTo) {
    const b = bone[name], p = b.parent.isBone ? b.parent.name : null;
    q[name].copy(turnTo);
    if (p) { pos[name].subVectors(at[name], at[p]).applyQuaternion(q[p]).add(pos[p]); b.quaternion.copy(inverse.copy(q[p]).invert()).multiply(q[name]); } else b.quaternion.copy(q[name]);
  }

  const sides = ["left", "right"].map((name, i) => {
    const s = i ? "R" : "L", k = i ? 1 : -1, r = REST.hands[name], n = (b) => b + "_" + s;
    const shoulder = at[n("arm1")], elbow = at[n("fore1")], wrist = at[n("hand")], palm = V(r.palm);
    const f = V(r.forward), down = V(r.down).normalize(); down.addScaledVector(f, -down.dot(f)).normalize();
    const reach = new Vector3().subVectors(wrist, shoulder).normalize(), pole = new Vector3().subVectors(elbow, shoulder); pole.addScaledVector(reach, -pole.dot(reach)).normalize();
    const upper = new Vector3().subVectors(elbow, shoulder), fore = new Vector3().subVectors(wrist, elbow);
    const bend = new Vector3().crossVectors(reach, pole).normalize();
    return {
      name, s, k, n, palm, shoulder, wrist, rest: { frame: basis(f, down).invert(), f, down, pole, upper: upper.clone().normalize(), fore: fore.clone().normalize(), upperFrame: basis(upper.clone().normalize(), bend).invert(), foreFrame: basis(fore.clone().normalize(), bend).invert() },
      l1: upper.length(), l2: fore.length(), offset: new Vector3().subVectors(palm, wrist), curl: r.curl.map(V), side: V(r.side),
      out: heavy(), yaw: heavy(), roll: null, own: null, lead: heavy(), ahead: new Vector3(), fingers: [0, 1, 2, 3, 4].map(() => heavy(0.5)), pole: pole.clone(), collar: [heavy(), heavy()], target: palm.clone(), aim: new Quaternion(), wristAt: wrist.clone(),
    };
  });

  const spine = ["hips", "spine1", "spine2", "spine3", "chest"], share = [0.1, 0.3, 0.55, 0.8, 1];
  const wake = heavy(), lean = heavy(), lookAt = heavy(), breath = heavy(), tense = heavy(), body = [heavy(), heavy(), heavy()], head = [heavy(REST.nod * RAD), heavy(), heavy()], gaze = [heavy(), heavy()];
  const fit = [0, 0, 0], a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3(), d2 = new Vector3(), e = new Quaternion(), g = new Quaternion(), h = new Quaternion();
  let time = 0, wantYaw = 0, blink = 0, nextBlink = 3, seen = { x: 0.3, y: 0.6, z: -3 }, lid = 1;

  // The trunk: bent (tips back), twisted (to his left), tilted (to his left).
  const trunk = (t, u) => e.setFromAxisAngle(Y, t[1] * u).multiply(g.setFromAxisAngle(Z, t[2] * u)).multiply(h.setFromAxisAngle(X, t[0] * u));
  function chestAt(t, side, out) { // where a shoulder would be
    out.copy(at.hips);
    for (let i = 0; i < 5; i++) { const from = at[spine[i]], to = i < 4 ? at[spine[i + 1]] : side.shoulder; out.add(d.subVectors(to, from).applyQuaternion(trunk(t, share[i]))); }
    return out;
  }
  const wristGoal = (s) => { // where the wrist has to be for the palm to lie on its point
    const o = s.out.x, r = s.rest;
    a.copy(s.target).sub(chestAt([body[0].x, body[1].x, body[2].x], s, c)); a.y = 0;
    const far = a.length(), ang = far < 0.02 ? s.yaw.x : (() => { let y = atan2(s.k * a.x, -a.z); const same = nearest(y, s.yaw.x); return same > -2.1 && same < 4.8 ? same : y < -1.75 ? y + 2 * PI : y; })();
    const restYaw = atan2(s.k * r.f.x, -r.f.z);
    return { ang: mix(restYaw, mix(s.yaw.x, ang, smooth(0.04, 0.3, far)), smooth(0, 0.55, o)), o };
  };

  function update(dt, m) {
    dt = min(dt, 0.1); time += dt;
    const up = wake.go(m.wake ?? 0, 0.32, dt, 0.9), t = tense.go(m.tension ?? 0, 0.25, dt), ln = lean.go(m.lean ?? 0, 0.3, dt), la = lookAt.go(m.lookAmount ?? 0, 0.22, dt);
    const air = breath.go(breathe(m.breath ?? 0) * mix(0.55, 1, m.snore ?? 0) * (1 - 0.45 * t), 0.07, dt);
    if (m.look) seen = m.look;

    // Where he looks, as angles of the head: over the shoulder that is nearer.
    a.set(seen.x, seen.y, seen.z).sub(pos.head);
    const flat = hypot(a.x, a.z), raw = atan2(-a.x, -a.z); // left is positive
    if (la > 0.02 || m.lookAmount > 0.02) { wantYaw = nearest(raw, wantYaw); if (abs(wantYaw) > 1.06 * PI) wantYaw = raw; } else wantYaw *= exp(-dt * 2);
    const wantPitch = clamp(atan2(a.y + 0.03, max(flat, 0.12)), -1.25, 0.7), yaw = wantYaw * la;

    // ---- the trunk. First what the look and the lean ask for, then as much
    // more as an arm needs to get there.
    for (const s of sides) {
      const w = m.hands[s.name]; s.target.set(w.x, w.y, w.z); s.out.go(w.out ?? 0, 0.09, dt); s.open = w.open ?? 0.5;
      const { ang } = wristGoal(s); s.yaw.go(s.yaw.x + clamp(ang - s.yaw.x, -0.7, 0.7), 0.2, dt);
      const o = smooth(0, 0.6, s.out.x), r = s.rest;
      // The hand lies flat in the air, its fingers away from the shoulder.
      a.set(s.k * sin(s.yaw.x), mix(r.f.y, min(-0.1, 0.78 * (s.slope ?? -0.3)), o), -cos(s.yaw.x)); const l = hypot(a.x, a.z), k2 = Math.sqrt(1 - min(0.98, a.y * a.y)); a.x *= k2 / l; a.z *= k2 / l;
      b.copy(r.down).lerp(d.set(0, -1, 0), o); b.addScaledVector(a, -b.dot(a)).normalize();
      s.aim.copy(basis(a, b)).multiply(r.frame);
      s.wristAt.copy(s.target).sub(d.copy(s.offset).applyQuaternion(s.aim));
    }
    const pull = sides.map((s) => smooth(0.02, 0.5, s.out.x));
    const busy = pull[1] > pull[0] ? 1 : 0, S = sides[busy], w = pull[busy];
    const over = smooth(1.2, 2.4, abs(yaw)); let ask = [0.3 * up, clamp(yaw * 0.36, -0.92, 0.92), 0.14 * clamp(yaw, -2, 2) * over];
    // While the hand is still on its way out, chest and shoulder already go to where it will end: they lead, the hand follows.
    const A = m.arm, goal = A?.goal && (A.phase === "raise" || A.phase === "hover") ? A.goal : null;
    sides.forEach((s, i) => { s.lead.go(goal && A.side === i ? 1 : 0, 0.12, dt); if (goal && A.side === i) s.ahead.set(goal.x, goal.y + 0.3, goal.z); });
    if (w > 0) {
      a.copy(S.wristAt).lerp(S.ahead, 0.85 * S.lead.x).sub(at[S.n("arm1")]);
      ask[0] += -0.32 * ln * w * clamp((-a.z + 0.1) * 1.4, -0.35, 1) * smooth(0.1, -0.5, a.y); ask[1] += -S.k * ln * w * 0.45 * smooth(-0.5, 0.9, a.z) ; ask[2] += -S.k * ln * w * 0.3 * clamp(S.k * a.x * 1.4, -0.3, 1);
    }
    // fit is what reaching adds: a few damped steps every frame toward the turn
    // that brings the shoulder near enough without wringing the spine. A hand that
    // rests should stay where it is too, so it holds him back a little.
    const wants = (f) => {
      const u = [ask[0] + f[0], ask[1] + f[1], ask[2] + f[2]], r = [f[0] * 0.035, f[1] * 0.025, f[2] * 0.032, max(0, abs(u[1]) - 1.1) * 0.6, max(0, -u[0] - 0.75) * 0.6, max(0, u[0] - 0.65) * 0.6, max(0, abs(u[2]) - 0.65) * 0.6];
      sides.forEach((s, i) => r.push(max(0, chestAt(u, s, c).distanceTo(s.wristAt) - (s.l1 + s.l2) * 0.9) * 1.8 * max(pull[i], 0.35)));
      return r;
    };
    for (let k = 0; k < 2; k++) {
      const r0 = wants(fit), J = [0, 1, 2].map((i) => { const f = fit.slice(); f[i] += 0.004; const r1 = wants(f); return r1.map((x, n) => (x - r0[n]) / 0.004); });
      const A = J.map((x, i) => J.map((y, n) => x.reduce((q, v, z) => q + v * y[z], i === n ? 0.0015 : 0))), g3 = J.map((x) => -x.reduce((q, v, z) => q + v * r0[z], 0));
      const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(A);
      for (let i = 0; i < 3; i++) fit[i] += clamp((det(A.map((row, y) => row.map((v, x) => (x === i ? g3[y] : v)))) / D) * min(1, dt * 24), -0.06, 0.06);
    }
    for (let i = 0; i < 3; i++) body[i].go(ask[i] + fit[i] + (i ? 0.012 : 0.008) * drift(time * 0.8, i * 3) * up, 0.17, dt, 0.95);
    const now = [body[0].x + air * mix(0.012, 0.03, m.snore ?? 0), body[1].x, body[2].x];
    set("legs", e.identity());
    spine.forEach((n, i) => set(n, trunk(now, share[i])));
    set("belly", q.spine1); set("ribs", q.spine3);
    const fill = air * 0.055; bone.belly.scale.set(1 + fill * 0.7, 1 + fill * 0.3, 1 + fill * 1.25); bone.ribs.scale.set(1 + fill * 0.55, 1 + fill * 0.35, 1 + fill * 0.7);

    // ---- the head. The eyes are there first, the skull follows, the trunk last.
    const nod = REST.nod * RAD, asleep = nod - 0.05 + air * 0.05 * (1 - up), level = -0.1, away = mix(asleep, level, up);
    const chestYaw = body[1].x, turnBy = clamp(yaw - chestYaw, -1.42, 1.42);
    const headYaw = head[1].go(chestYaw * 0.9 + turnBy * 0.94 + 0.02 * drift(time, 1) * up, 0.3, dt, 0.82);
    const headPitch = head[0].go(mix(away, clamp(wantPitch * 0.85, -0.95, 0.45), la) + 0.012 * drift(time * 1.2, 4) * up, 0.27, dt, 0.85);
    const headRoll = head[2].go(body[2].x * 0.35 + turnBy * 0.1 * la + 0.03 * drift(time * 0.4, 8) + 0.05 * (1 - up), 0.4, dt);
    const skull = turn(Y, headYaw).multiply(turn(X, headPitch - nod)).multiply(turn(Z, headRoll));
    set("neck1", h.copy(q.chest).slerp(skull, 0.3)); set("neck2", h.copy(q.chest).slerp(skull, 0.66)); set("head", skull);
    set("jaw", h.copy(skull).multiply(turn(X, -0.05 * (m.snore ?? 0) * (0.4 + air) * (1 - up))));
    // Eyes: what is left between the skull and the point he looks at.
    a.set(seen.x, seen.y, seen.z).sub(pos.head).normalize(); b.copy(a).applyQuaternion(h.copy(skull).invert());
    // In the rest pose his face looks down by nod.
    b.applyAxisAngle(X, -nod);
    const ey = gaze[0].go(clamp(atan2(-b.x, max(0.15, -b.z)), -0.62, 0.62) * la + 0.025 * drift(time * 1.7, 2) * up, 0.055, dt), ep = gaze[1].go(clamp(Math.asin(clamp(b.y, -1, 1)), -0.5, 0.35) * la - 0.12 * (1 - la), 0.055, dt);
    for (const o of eyes) o.quaternion.copy(turn(X, nod)).multiply(turn(Y, ey)).multiply(turn(X, ep));
    // Lids, and now and then a slow blink.
    const wide = m.eyes ?? 0; if (wide > 0.5 && time > nextBlink) { blink = 0.32; nextBlink = time + 3 + 4 * abs(sin(time * 7.3)); }
    blink = max(0, blink - dt); const shut = blink ? sin((PI * blink) / 0.32) ** 2 : 0;
    lid += (max(1 - wide, shut) - lid) * (1 - exp(-dt * 30));
    lids.morphTargetInfluences[0] = min(1.25, mix(-0.16, 1.25, lid) + 0.25 * max(0, -ep) * wide); lids.morphTargetInfluences[1] = min(1.25, mix(-0.06, 1.25, lid) + 0.25 * max(0, -ep) * wide);
    look.shine(wide * (1 - shut));

    // ---- arms
    sides.forEach((s, i) => {
      const r = s.rest, o = smooth(0, 0.6, s.out.x), { n } = s;
      // The collar bone goes first toward what he wants.
      a.copy(s.wristAt).lerp(s.ahead, 0.85 * s.lead.x).sub(chestAt(now, s, c)); const rise = smooth(-0.3, 0.5, a.y), reachOut = smooth(0.55, 1.1, a.length()), first = max(o, s.lead.x), ahead = clamp(-(a.x * sin(now[1]) + a.z * cos(now[1])) / 0.8, -1, 1);
      const lift = s.collar[0].go(first * (0.09 * rise + 0.04 * reachOut) + air * 0.028 - 0.2 * over * (s.k * yaw < 0 ? 1 : 0), 0.16, dt), swing = s.collar[1].go(first * 0.42 * reachOut * ahead, 0.13, dt);
      set(n("clavicle"), h.copy(q.chest).multiply(turn(Z, s.k * lift)).multiply(turn(Y, s.k * swing)));
      const arm = pos[n("arm1")].subVectors(at[n("arm1")], at[n("clavicle")]).applyQuaternion(q[n("clavicle")]).add(pos[n("clavicle")]);
      // Two bones. The elbow hangs out to his side and below the line from shoulder to hand, so his eyes stay free above the arm.
      a.subVectors(s.wristAt, arm); const L = a.length(), full = s.l1 + s.l2, soft = full * 0.93, D = L < soft ? max(L, 0.34) : soft + full * 0.068 * (1 - exp(-(L - soft) / (full * 0.068))); a.divideScalar(L); // never quite straight, so it never snaps
      b.set(s.k * cos(s.yaw.x) * 0.9, -0.4, sin(s.yaw.x) * 0.9).normalize();
      c.copy(r.pole).applyAxisAngle(Y, now[1]).lerp(b, o).normalize(); s.pole.lerp(c, 1 - exp(-dt * 14)).normalize();
      b.copy(s.pole).addScaledVector(a, -s.pole.dot(a)).normalize();
      // The elbow swings round to its new side, it never jumps across.
      if (s.side2) { d.copy(s.side2).addScaledVector(a, -s.side2.dot(a)).normalize(); const swingBy = atan2(d2.crossVectors(d, b).dot(a), d.dot(b)); b.copy(d).applyAxisAngle(a, clamp(swingBy * (1 - exp(-dt * 16)), -4.5 * dt, 4.5 * dt)); }
      (s.side2 ??= new Vector3()).copy(b);
      const x = (s.l1 ** 2 - s.l2 ** 2 + D * D) / (2 * D), y = Math.sqrt(max(0, s.l1 ** 2 - x * x));
      const elbow = c.copy(arm).addScaledVector(a, x).addScaledVector(b, y), bend = new Vector3().crossVectors(a, b).normalize();
      const u = new Vector3().subVectors(elbow, arm).normalize(), f = new Vector3().copy(arm).addScaledVector(a, D).sub(elbow).normalize();
      s.slope = mix(s.slope ?? f.y, f.y, 1 - exp(-dt * 8)); const qu = basis(u, bend).multiply(r.upperFrame), qf = basis(f, bend).multiply(r.foreFrame);
      // The shoulder end of the arm turns less about itself than the elbow end.
      const plain = new Quaternion().setFromUnitVectors(d.copy(r.upper).applyQuaternion(q[n("clavicle")]), u).multiply(q[n("clavicle")]);
      const own = (s.own = ease(s.own, twist(h.copy(plain).invert().multiply(qu), r.upper), dt));
      set(n("arm1"), plain.multiply(turn(r.upper, own * 0.45))); set(n("arm2"), qu);
      const roll = (s.roll = ease(s.roll, twist(h.copy(qf).invert().multiply(s.aim), r.fore), dt));
      set(n("fore1"), h.copy(qf).multiply(turn(r.fore, roll * 0.2))); set(n("fore2"), h.copy(qf).multiply(turn(r.fore, roll * 0.68)));
      a.multiplyScalar(D).add(arm); bone[n("hand")].position.copy(d.subVectors(a, pos[n("fore2")])).applyQuaternion(h.copy(q[n("fore2")]).invert());
      set(n("hand"), s.aim); pos[n("hand")].copy(a);
      // Fingers: the first one leads, the little one is last. Shut late.
      for (let k = 0; k < 5; k++) {
        const open = s.fingers[k].go(s.open, 0.09 + 0.022 * k, dt), restless = 0.05 * drift(time * 1.4, k * 2 + i) * t * o, thumb = k === 0;
        const shutBy = thumb ? [0.35, 0.45, 0.6] : [1.0, 1.25, 0.8], wideBy = thumb ? [-0.3, -0.12, -0.15] : [-0.2, -0.16, -0.22];
        for (let j = 0; j < 3; j++) {
          const name = `f${k + 1}${j + 1}_${s.s}`, bendBy = o * (mix(shutBy[j], wideBy[j], smooth(0, 1, open)) + restless);
          h.copy(j ? q[`f${k + 1}${j}_${s.s}`] : s.aim).multiply(turn(s.curl[k], bendBy));
          if (!j) h.multiply(turn(r.down, s.k * -(k - 2.4) * (thumb ? 0.12 : 0.13) * o * open));
          set(name, h);
        }
      }
    });
    look.update(time, m);
  }
  update(0.016, { breath: 0, snore: 1, wake: 0, eyes: 0, look: { x: 0.3, y: 0.4, z: -2 }, lookAmount: 0, lean: 0, tension: 0, hands: { left: { ...xyz(REST.hands.left.palm), open: 0.5, out: 0 }, right: { ...xyz(REST.hands.right.palm), open: 0.5, out: 0 } } });

  const mouth = new Vector3(0, -0.12, -0.17).applyAxisAngle(X, REST.nod * RAD);
  return {
    object, update, look, bones: pos,
    headWorld: (out) => out.set(0, 0.02, -0.09).applyAxisAngle(X, REST.nod * RAD).applyQuaternion(q.head).add(pos.head),
    mouthWorld: (out) => out.copy(mouth).applyQuaternion(q.head).add(pos.head),
    palmWorld: (name, out) => { const s = sides[name === "left" ? 0 : 1]; return out.copy(s.offset).applyQuaternion(q[s.n("hand")]).add(pos[s.n("hand")]); },
  };
}
const xyz = ([x, y, z]) => ({ x, y, z });
