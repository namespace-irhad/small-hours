// The one who sleeps by the fire. The seated rig was authored without
// local turns, so we can work in world metres and convert once per bone.
import { Matrix4, Quaternion, Vector3 } from "three";
import { REST } from "./rest.js";
import { RAD, breathing, clamp, heavy, mix, sleeperPlan } from "./motion.js";
import { seat } from "./seat.js";
import { makeFace } from "./face.js";
import { makeBrace } from "./brace.js";
import { makeElbow } from "./elbow.js";
import { contactPlan } from "./palm.js";

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const v = xyz => new Vector3(...xyz);
const frame = (x, y) => new Quaternion()
  .setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y))).invert();
const spine = ["hips", "spine1", "spine2", "spine3", "chest"];
const upright = [0.1, 0.3, 0.55, 0.8, 1], over = [0.415, 0.866, 0.96, 0.99, 1];

function arm(at, name, i) {
  const s = i ? "R" : "L", n = b => b + "_" + s, r = REST.hands[name];
  const shoulder = at[n("arm1")], elbow = at[n("fore1")], wrist = at[n("hand")], palm = v(r.palm);
  const f = v(r.forward).normalize(), down = v(r.down);
  down.addScaledVector(f, -down.dot(f)).normalize();
  const reach = wrist.clone().sub(shoulder).normalize(), pole = elbow.clone().sub(shoulder);
  pole.addScaledVector(reach, -pole.dot(reach)).normalize();
  const upper = elbow.clone().sub(shoulder).normalize(), fore = wrist.clone().sub(elbow).normalize();
  const bend = reach.clone().cross(pole).normalize();
  return {
    name, s, k: i ? 1 : -1, n, palm, shoulder, clavicle: at[n("clavicle")], shoulderAt: shoulder.clone(),
    rest: { frame: frame(f, down), f, down, pole, upper, fore, upperFrame: frame(upper, bend), foreFrame: frame(fore, bend) },
    l1: shoulder.distanceTo(elbow), l2: elbow.distanceTo(wrist), offset: palm.clone().sub(wrist),
    curl: r.curl.map(a => v(a).normalize()), out: heavy(), target: palm.clone(), aim: new Quaternion(),
  };
}

export function makeSleeper(object, look = { shine() {}, update() {} }, options = {}) {
  const bone = {}, at = {}, q = {}, pos = {};
  object.updateMatrixWorld(true);
  object.traverse(o => {
    if (!o.isBone) return;
    bone[o.name] = o;
    at[o.name] = o.getWorldPosition(new Vector3());
    q[o.name] = new Quaternion();
    pos[o.name] = at[o.name].clone();
  });
  const plan = sleeperPlan(options.motion), breath = breathing(plan);
  const seated = seat(bone, at);
  pos.legs.copy(bone.legs.position);
  const inverse = new Quaternion(), rotation = new Quaternion(), turn = new Quaternion(), position = new Vector3();
  function set(name, world) {
    const b = bone[name], parent = b.parent;
    q[name].copy(world);
    if (parent.isBone) {
      const p = parent.name;
      pos[name].copy(b.position).applyQuaternion(q[p]).add(pos[p]);
      b.quaternion.copy(inverse.copy(q[p]).invert()).multiply(world);
    } else b.quaternion.copy(world);
  }
  function setAt(name, point, world) {
    const b = bone[name], p = b.parent.name;
    b.position.subVectors(point, pos[p]).applyQuaternion(inverse.copy(q[p]).invert());
    set(name, world);
  }

  const sides = ["left", "right"].map((name, i) => arm(at, name, i));
  for (const s of sides) {
    s.hand = contactPlan(s);
    s.arm = makeElbow(s, pos, q, set, setAt);
  }
  const face = makeFace(object, look, plan, set, pos, q), brace = makeBrace(plan, sides);
  const wake = heavy(), attention = heavy(), tense = heavy();
  let time = 0, held = false;
  function reset() {
    time = 0;
    held = false;
    wake.reset(); attention.reset(); tense.reset();
    breath.reset(); face.reset(); brace.reset();
    for (const s of sides) {
      s.out.reset();
      s.hand.reset();
      s.arm.reset();
    }
    for (const n in pos) if (n !== "legs") pos[n].copy(at[n]);
  }

  function update(dt, m) {
    if (held && !m.grabbed && !m.phase) reset();
    held = !!m.grabbed;
    dt = clamp(dt, 0, 0.1);
    time += dt;
    const up = wake.go(m.wake ?? 0, 0.265 * plan.response, dt, 0.93);
    const tension = tense.go(m.tension ?? 0, 0.2, dt);
    const focus = attention.go(m.lookAmount ?? 0, 0.125 * plan.response, dt);
    const air = breath.update(dt, m, tension), yaw = face.aim(dt, m, focus);
    sides.forEach((s, i) => s.hand.mark(dt, m, i));
    const { now, strain } = brace.update(dt, time, m, air, up, yaw);
    set("legs", seated);
    spine.forEach((n, i) => {
      const u = mix(upright[i], over[i], strain);
      rotation.setFromAxisAngle(Y, now[1] * u)
        .multiply(turn.setFromAxisAngle(Z, now[2] * u)).multiply(turn.setFromAxisAngle(X, now[0] * u));
      set(n, rotation);
    });
    set("belly", q.spine1);
    set("ribs", q.spine3);
    bone.belly.scale.set(1 + air.belly * 0.038, 1 + air.belly * 0.012, 1 + air.belly * 0.074);
    bone.ribs.scale.set(1 + air.ribs * 0.045, 1 + air.ribs * 0.018, 1 + air.ribs * 0.058);
    face.update(dt, time, m, air, up, focus, now);

    for (const s of sides) {
      const collar = s.collar;
      position.subVectors(s.clavicle, at.chest).applyQuaternion(q.chest).add(pos.chest);
      position.x += collar.x;
      position.y += collar.y;
      position.z += collar.z;
      rotation.copy(q.chest).multiply(turn.setFromAxisAngle(Z, s.k * collar.lift))
        .multiply(turn.setFromAxisAngle(Y, s.k * collar.turn));
      setAt(s.n("clavicle"), position, rotation);
      s.arm.update(dt);
      s.hand.curl(time, tension, plan, set);
    }
    look.update(time, m);
  }

  const rest = ([x, y, z]) => ({ x, y, z, open: 0.35, out: 0 });
  const initial = {
    state: "sleep", breath: 0.6, snore: 1, wake: 0, eyes: 0,
    look: { x: 0.3, y: 0.4, z: -2 }, lookAmount: 0, tension: 0,
    hands: { left: rest(REST.hands.left.palm), right: rest(REST.hands.right.palm) },
  };
  function place(state = initial) { reset(); update(0, state); }
  place();

  const mouth = new Vector3(0, -0.12, -0.17).applyAxisAngle(X, REST.nod * RAD);
  return {
    object, update, place, look, plan, bones: pos, turns: q, sides,
    headWorld: out => out.set(0, 0.02, -0.09).applyAxisAngle(X, REST.nod * RAD).applyQuaternion(q.head).add(pos.head),
    mouthWorld: out => out.copy(mouth).applyQuaternion(q.head).add(pos.head),
    palmWorld(name, out) {
      const s = sides[name === "left" ? 0 : 1];
      return out.copy(s.offset).applyQuaternion(q[s.n("hand")]).add(pos[s.n("hand")]);
    },
  };
}
