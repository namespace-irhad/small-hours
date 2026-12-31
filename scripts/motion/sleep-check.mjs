import { Quaternion, Vector3 } from "three";
import { createGame } from "../../src/rules.js";
import { makeSleeper } from "../../src/monster/pose.js";
import { REST } from "../../src/monster/rest.js";
import { armAngles, degrees, envelopes, massCenter, recorder, segmentGap, supportError, timeline } from "./measure.js";
import { sleeperClips, sleeperDriver } from "./sleeper-clips.js";
import { reference, twist } from "./arms.js";
import { seatedContact } from "./seated.js";
import { model } from "./models.mjs";

export const sleepLimits = {
  ...envelopes, twist: [0, 110], roll: [0, 110],
  armHeadGap: [0, 2], armTorsoGap: [0, 2], forearmGap: [0, 2],
  support: [0, 0.002], soleGapMM: [-1.5, 2], soleSlipMM: [0, 0.2], seatMM: [-6, 4],
  kneeGapMM: [-3, Infinity], restPalmMM: [-3, 4], floorGapMM: [-1.5, Infinity],
  boardGapMM: [-2, Infinity], hearthGapMM: [-2, Infinity], slapGapMM: [-2, 6],
  centerSpeed: [0, 0.85], headSpeed: [0, 1.8], headTurnRate: [0, 270], chestTurnRate: [0, 150],
  neckOffset: [0, 85], upperTurnRate: [0, 530], handTurnRate: [0, 470], wristSpeed: [0, 4.5],
  quietHeadSpeed: [0, 0.08], breathLoop: [0, 0.025], wakeBlink: [0, 0.20],
  contactMM: [0, 15], carryMM: [0, 36], heldGaze: [0, 26], spanMM: [0, 0.5],
};

const v = (...xyz) => new Vector3(...xyz);
const forward = v(0, 0, -1), X = v(1, 0, 0);
const support = [[0.06, -0.10], [0.54, -0.10], [0.04, -0.52], [0.56, -0.52],
  [-0.025, -0.89], [0.64, -0.88], [0.03, -1.0], [0.64, -1.0]].map(([x, z]) => v(x, 0, z));

// The sleeper has one lower-body bone. Use fixed landmarks for the inert
// mass on the seat and floor, and report no fictitious knee or ankle turns.
function seatedBones(b) {
  const markers = { ...b };
  for (const k of [-1, 1]) {
    const side = k < 0 ? "L" : "R";
    markers["thigh_" + side] = v(0.3 + 0.105 * k, 0.685, -0.28);
    markers["shin_" + side] = v(0.3 + 0.23 * k, 0.575, -0.795);
    markers["foot_" + side] = v(0.3 + 0.22 * k, 0.08, -0.77);
    markers["toes_" + side] = v(0.3 + 0.26 * k, 0.033, -1.015);
  }
  return markers;
}

export async function sleepCheck({ name = "doze", clip = sleeperClips[name], rate = 60, rig = {}, skin = true, dense = false, trace = false, inspect } = {}) {
  const object = await model("sleeper");
  const at = {};
  object.traverse(o => { if (o.isBone) at[o.name] = o.getWorldPosition(v()); });
  const length = at.arm1_L.distanceTo(at.fore1_L) + at.fore1_L.distanceTo(at.hand_L);
  const bind = { L: reference(at, "L"), R: reference(at, "R") };
  let shine = 0;
  const body = makeSleeper(object, { shine(amount) { shine = amount; }, update() {} }, { motion: rig });
  const b = body.bones, q = body.turns, mass = seatedBones(b);
  object.updateMatrixWorld(true);
  const check = skin && seatedContact(object, await model("room"), dense);
  const raw = createGame(clip.seed ?? 18);
  raw.smooth = false;
  const m = recorder(sleepLimits, trace), events = [], drive = sleeperDriver(clip, raw);
  const palm = v(), goal = v(), face = v(), aim = v(), skull = v(), crown = v();
  const eye = object.getObjectByName("eyeL"), pupil = new Quaternion();
  const belly = object.getObjectByName("belly"), ribs = object.getObjectByName("ribs");
  let frames = 0, rigMS = 0, previous = "", prevPhase, wasCaught = false, awake = -5;
  const before = v();
  for (const { t, dt, frame } of timeline(clip.duration, rate)) {
    const game = drive(dt), state = game.monster;
    if (raw.mode !== game.mode || raw.monster.phase !== state.phase) throw Error("Playback diverged at " + t);
    const phase = state.phase || state.state;
    const status = [state.state, phase, game.mode].join("/");
    const change = status !== previous;
    if (change) events.push({ time: t, state: status });
    if (state.state === "search" && !previous.startsWith("search/") && !previous.startsWith("reach/")) awake = t;
    const caught = !!state.grabbed, contact = !wasCaught && caught || prevPhase === "strike" && (phase === "hold" || phase === "grope");
    const cut = game.mode === "jar" && !previous.endsWith("/jar");
    if (cut) m.cut();
    const start = performance.now();
    body.update(dt, state);
    rigMS += performance.now() - start;
    object.updateMatrixWorld(true);
    m.begin(t, dt, { state: status });
    if (cut) m.row("cutHeadJumpMM", b.head.distanceTo(before) * 1000);
    const center = massCenter(mass);
    const nose = body.headWorld(skull);
    face.copy(forward).applyAxisAngle(X, REST.nod / degrees).applyQuaternion(q.head);
    crown.set(0, 0.084, -0.045).applyQuaternion(q.head).add(b.head);
    const look = aim.copy(state.look).sub(nose);
    const eyed = forward.clone().applyQuaternion(eye.getWorldQuaternion(pupil));
    const trunk = b.chest.clone().sub(b.hips);
    m.rows({
      support: supportError(support, center) / length,
      massHeight: center.y, headHeight: b.head.y, chestHeight: b.chest.y,
      breath: state.breath, snore: state.snore, wake: state.wake, eyes: state.eyes, shine,
      belly: belly.scale.z, ribs: ribs.scale.z, pitch: Math.asin(face.y) * degrees,
      lean: Math.atan2(-trunk.z, trunk.y) * degrees, tilt: Math.atan2(trunk.x, trunk.y) * degrees,
      neckOffset: q.chest.angleTo(q.head) * degrees,
      gazeError: look.angleTo(eyed) * degrees, faceError: look.angleTo(face) * degrees,
      forearmGap: segmentGap(b.fore1_L, b.hand_L, b.fore1_R, b.hand_R) - 0.136,
    });
    if (t - awake < 1.35 && state.eyes > 0.52) m.row("wakeBlink", state.eyes - shine);
    if (prevPhase === "sleep" && phase === "sleep" && t > 0.35) {
      const speed = b.head.distanceTo(before) / (length * dt);
      m.row("quietHeadSpeed", speed);
      if (state.breath < 0.018) m.row("breathLoop", speed);
    }
    if (caught && game.since > 1.4) {
      aim.copy(game.player).sub(nose);
      aim.y += 0.235;
      aim.z -= 0.02;
      m.row("heldGaze", aim.angleTo(face) * degrees);
    }
    before.copy(b.head);
    m.follow("center", center, length, null, change);
    m.follow("head", b.head, length, null, change);
    m.follow("headTurn", q.head);
    m.follow("chestTurn", q.chest);
    body.sides.forEach((side, i) => {
      const { n, s } = side, hand = state.hands[side.name];
      const sh = b[n("arm1")], el = b[n("fore1")], wr = b[n("hand")];
      const ref = bind[s], actual = reference(b, s);
      const axis = side.rest.f.clone().cross(side.rest.down).normalize();
      const space = { ...REST.hands[side.name], side: axis.toArray() };
      const handTurn = q[n("hand")];
      goal.copy(hand);
      body.palmWorld(side.name, palm);
      const error = palm.distanceTo(goal) * 1000;
      m.rows(armAngles(sh, el, wr, q.chest, handTurn, space), s);
      m.rows({
        twist: twist(ref.arm, ref.bend, q[n("clavicle")], actual.arm, actual.bend),
        roll: twist(ref.fore, ref.bend, handTurn, actual.fore, actual.bend),
        spanMM: Math.max(Math.abs(sh.distanceTo(el) - side.l1), Math.abs(el.distanceTo(wr) - side.l2)) * 1000,
        armHeadGap: Math.min(segmentGap(el, wr, b.head, crown) - 0.245, segmentGap(sh, el, b.head, crown) - 0.236),
        armTorsoGap: segmentGap(el, wr, b.belly, b.ribs) - 0.257,
        goalMM: error,
      }, s);
      if (contact && state.arm.side === i) {
        // The incoming hand point is interpolated. The slap or pat itself
        // is the world point emitted by the simulation at the contact tick.
        const mark = raw.events.find(e => e.type === "slap" || e.type === "pat");
        const rendered = game.events.find(e => e.type === "slap" || e.type === "pat");
        if (rendered) m.row("interpolatedEventMM", palm.distanceTo(rendered) * 1000, s);
        m.row("interpolatedMarkMM", error, s);
        m.row("contactMM", mark ? palm.distanceTo(mark) * 1000 : error, s);
      }
      if (caught && state.arm.side === i) m.row("carryMM", error, s);
      m.follow("target", goal, length, s, change);
      m.follow("wrist", wr, length, s, change);
      m.follow("upperTurn", q[n("arm2")], 1, s);
      m.follow("handTurn", handTurn, 1, s);
      m.follow("elbow", el, length, s);
    });
    if (check) check(m, body, state, contact);
    if (inspect) inspect({ body, state, frame, dt, t, game });
    frames = frame;
    wasCaught = caught;
    prevPhase = phase;
    previous = status;
  }
  return { name, rate, frames, events, length, distance: 0, rigMS: rigMS / frames, measures: m.finish(), trace: trace ? m.trace : undefined };
}
