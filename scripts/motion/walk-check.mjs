import { Vector3 } from "three";
import { makeBody } from "../../src/walker/body.js";
import { REST } from "../../src/walker/rest.js";
import { clips, walkerDriver, houseSolids } from "./clips.js";
import { model } from "./models.mjs";
import { armAngles, degrees, envelopes, left, legAngles, massCenter, recorder, segmentGap, soleCorners, supportError } from "./measure.js";
import { cadence } from "./cadence.js";
import { armLimits, armMeter } from "./arms.js";
import { lampProbe } from "./metal.js";
import { PROUD } from "../../src/walker/clear.js";
import { feetReader, wireReader } from "./skin.js";

// Rates are per second, distances are fractions of anatomical leg length
// unless a channel names millimetres. See the report for approximations.
export const walkLimits = {
  ...envelopes, ...armLimits,
  planSlip: [0, 1e-5], bearingSlip: [0, 0.001], ankleSide: [-24, 24], soleSlip: [0, 0.003], penetration: [0, 0.002], float: [0, 0.004],
  miss: [0, 1e-5], yawWind: [0, 58], shoulderGap: [0, 1], legGap: [0, 1],
  armLegGap: [0, 2], support: [0, 0.29], restSupport: [0, 0.085],
  earError: [0, 34], breathRate: [0, 0.12], headTurnRate: [0, 320],
  centerSpeed: [0, 2.1], headSpeed: [0, 3.5], wristSpeed: [0, 4.5],
  footSpeed: [0, 5.5], lampSpeed: [0, 4.5], lampTurnRate: [0, 400],
  footSwitchSpeed: [0, 2.8], lampGapMM: [-2, 4], lampCover: [1, 7],
  embedded: [0, 0], flameErrorMM: [0, 1], lampFloorMM: [-2, Infinity],
  lampRoomMM: [-0.5, Infinity], lampStandMM: [-0.5, 1.5], lampDriftMM: [0, 1],
  lampBodyGap: [0, 2], flight: [0, 0], reachErrorMM: [0, 42],
};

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

export async function walkCheck({ name = "patrol", clip = clips[name], rate = 60, rig = {}, skin = true, dense = false, trace = false, inspect } = {}) {
  const object = await model("walker"), lamp = await model("lamp");
  const body = makeBody(object, { solids: clip.rules ? houseSolids : [], seed: rig.seed ?? 4711, motion: rig });
  const leg = body.legs[0].l1 + body.legs[0].l2;
  const feet = skin && feetReader(object, ["limbs", "rag"], leg, dense);
  const wire = skin && wireReader(object);
  const solids = clip.rules ? [...houseSolids, ...PROUD].filter(o => !/^(narrow|beam|embers)/.test(o.name ?? "")) : [];
  const metal = lampProbe(lamp, solids);
  const arms = armMeter(body, solids, skin);
  const rim = new Vector3(), base = new Vector3();
  let planted = null;
  const drive = walkerDriver(clip);
  const m = recorder(walkLimits, trace);
  const steady = cadence(clip.steady);
  const previous = [null, null], events = [];
  const light = new Vector3(), up = new Vector3(0, 1, 0);
  const started = drive(0);
  body.place(started);
  let lastPatch = -1, distance = 0, runTime = 0, frames = 0;
  let x = started.x, z = started.z;
  let still = 0, listening = 0, breath = body.breath;
  const source = new Vector3(), ears = new Vector3();
  for (const { t, dt, frame } of timeline(clip.duration, rate)) {
    const w = drive(dt);
    const travel = Math.hypot(w.x - x, w.z - z);
    distance += travel;
    x = w.x;
    z = w.z;
    const tick = performance.now();
    body.update(dt, w);
    body.hangLamp(lamp);
    runTime += performance.now() - tick;
    frames++;
    if (skin) object.updateMatrixWorld(true);
    lamp.updateMatrixWorld(true);
    const b = body.bones, q = body.turns;
    const support = [];
    m.begin(t, dt, { dt, act: body.act, how: body.how, speed: w.speed, heading: w.heading, x, z });
    arms(m, w, lamp);
    listening = body.act === "listen" && w.act === "listen" ? listening + dt : 0;
    if (listening > 1.72 && w.look) {
      source.subVectors(w.look, b.head).setY(0);
      ears.set(1, 0, 0).applyQuaternion(q.head).setY(0);
      const error = source.angleTo(ears) * degrees;
      m.row("earError", Math.min(error, 180 - error));
      m.row("breathRate", Math.abs(body.breath - breath) / dt);
    }
    if (trace) m.rows({ listening, breath: body.breath, ear: body.attention?.side ?? 0 });
    breath = body.breath;
    const stride = body.gait.feet.filter(f => f.swing);
    still = w.speed < 0.005 && !stride.length && (w.act === "none" || w.act === "listen" || w.act === "sniff") ? still + dt : 0;
    m.row("flight", stride.length === 2 ? 1 : 0);
    for (const event of body.steps) events.push({ t, distance, speed: w.speed, heading: w.heading, ...event });
    for (let i = 0; i < 2; i++) {
      const side = left(i), f = body.gait.feet[i], last = previous[i];
      const part = name => b[name + "_" + side];
      const turn = name => q[name + "_" + side];
      const hip = part("thigh"), knee = part("shin"), ankle = part("foot");
      const shoulder = part("arm1"), elbow = part("fore1"), wrist = part("hand");
      m.rows(legAngles(hip, knee, ankle, q.pelvis, turn("foot")), side);
      m.rows(armAngles(shoulder, elbow, wrist, q.chest, turn("hand"), REST.hands[side]), side);
      m.row("miss", body.legs[i].miss / leg, side);
      const pitch = body.legs[i].pitch ?? f.pitch;
      const swing = !!f.swing, switching = last && swing !== last.swing;
      m.follow("wrist", wrist, leg, side);
      m.follow("foot", ankle, leg, side, switching);
      m.follow("knee", knee, leg, side, switching);
      m.follow("elbow", elbow, leg, side);
      m.follow("handTurn", turn("hand"), 1, side);
      if (switching) m.row("footSwitchSpeed", ankle.distanceTo(last.ankle) / (leg * dt), side);
      if (!swing) {
        support.push(...soleCorners(ankle, f.yaw, 0.064, pitch > 0.11 ? -0.20 : 0.048, pitch < -0.045 ? -0.02 : -0.36));
        const angle = body.S.py - f.yaw;
        m.row("yawWind", Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) * degrees, side);
        if (last && !last.swing) {
          const drift = Math.hypot(f.x - last.pin.x, f.z - last.pin.z);
          m.row("planSlip", drift / leg, side);
        }
      }
      if (feet) {
        const contact = feet(i, !swing);
        if (contact.gap != null) m.row("penetration", Math.max(0, -contact.gap), side);
        if (!swing && contact.gap != null) m.row("float", Math.max(0, contact.gap), side);
        if (contact.bearingSlip != null) m.row("bearingSlip", contact.bearingSlip, side);
        if (contact.slip != null) m.row("soleSlip", contact.slip, side);
      }
      m.row("shoulderGap", (segmentGap(elbow, wrist, b.pelvis, b.chest) - 0.17) / leg, side);
      previous[i] = { swing, pin: !last || last.swing ? { x: f.x, z: f.z } : last.pin, ankle: ankle.clone() };
      if (trace) m.rows({ pitch: pitch * degrees, soleY: f.y, footX: f.x, footZ: f.z, phase: f.swing ? f.swing.t / f.swing.T : -1 }, side);
    }
    const legs = Math.min(segmentGap(b.thigh_L, b.shin_L, b.thigh_R, b.shin_R) - 0.14, segmentGap(b.shin_L, b.foot_L, b.shin_R, b.foot_R) - 0.119);
    m.row("legGap", legs / leg);
    const center = massCenter(b, [[body.lampBody.at, 0.012]]);
    const out = supportError(support, center);
    if (out != null) {
      m.row("support", out / leg);
      if (still > 0.5) m.row("restSupport", out / leg);
    }
    m.follow("center", center, leg);
    m.follow("pelvis", b.pelvis, leg);
    m.follow("head", b.head, leg);
    m.follow("chest", b.chest, leg);
    m.follow("headTurn", q.head);
    const { py, cy, pp, pr, cr, bend } = body.S;
    steady?.sample({
      t, dt, travel, pelvis: b.pelvis, head: b.head, center,
      pitch: -(pp + bend) * degrees, hips: py - w.heading, chest: cy - w.heading,
      leftDown: !body.gait.feet[0].swing, rightDown: !body.gait.feet[1].swing,
    });
    m.rows({
      lean: -(pp + bend) * degrees, pelvisYaw: (py - w.heading) * degrees, chestYaw: (cy - w.heading) * degrees,
      pelvisRoll: pr * degrees, chestRoll: cr * degrees, weight: body.gait.weight.x,
      pelvisY: b.pelvis.y, headY: b.head.y, centerY: center.y, lampY: lamp.position.y,
    });
    light.set(0, -0.176, 0).applyMatrix4(lamp.matrixWorld);
    m.follow("lamp", light, leg);
    m.follow("lampTurn", lamp.quaternion);
    m.row("flameErrorMM", light.distanceTo(body.lamp(new Vector3())) * 1000);
    const tilt = up.angleTo(new Vector3(0, 1, 0).applyQuaternion(lamp.quaternion));
    m.row("tilt", tilt * degrees);
    const cage = metal();
    m.row("lampFloorMM", cage.gap * 1000);
    if (Number.isFinite(cage.room)) m.row("lampRoomMM", cage.room * 1000);
    if (name === "peer" && body.how >= 0.95) {
      planted ??= lamp.position.clone();
      m.row("lampStandMM", cage.gap * 1000);
      m.row("lampDriftMM", lamp.position.distanceTo(planted) * 1000);
    } else planted = null;
    rim.set(0, -0.11, 0).applyMatrix4(lamp.matrixWorld);
    base.set(0, -0.216, 0).applyMatrix4(lamp.matrixWorld);
    m.row("lampBodyGap", Math.min(
      segmentGap(rim, base, b.pelvis, b.chest) - 0.195,
      segmentGap(rim, base, b.thigh_L, b.shin_L) - 0.146,
      segmentGap(rim, base, b.shin_L, b.foot_L) - 0.121,
    ) / leg);
    if (wire && (dense || t - lastPatch >= 0.09999)) {
      lastPatch = t;
      const grip = wire(lamp);
      if (grip.gap != null) m.row("lampGapMM", grip.gap);
      m.row("lampCover", grip.cover);
      m.row("embedded", grip.embedded);
    }
    if (w.reach && body.how > 0.99 && w.grip) m.row("reachErrorMM", body.palm(new Vector3()).distanceTo(w.reach) * 1000);
    if (inspect) inspect({ t, dt, frame, w, body, lamp, center, leg, m });
  }
  return {
    name, rate, frames, distance, leg, events,
    steady: steady?.finish(events), rigMS: runTime / frames, measures: m.finish(), ...(trace && { trace: m.trace }),
  };
}
