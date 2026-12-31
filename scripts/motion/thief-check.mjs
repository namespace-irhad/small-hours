import { Vector3 } from "three";
import { BOXES } from "../../src/layout.js";
import { AT } from "../../src/figure/rest.js";
import { REST } from "../../src/hands/rest.js";
import { wrap } from "../../src/figure/gait.js";
import { armAngles, degrees, envelopes, legAngles, massCenter, recorder,
  segmentGap, soleCorners, supportError, timeline } from "./measure.js";
import { reference, twist } from "./arms.js";
import { feetReader } from "./skin.js";
import { touchLimits, touchReader } from "./touch.js";
import { sightLimits, sightReader } from "./sight.js";
import { cowlReader } from "./cowl.js";
import { cadence } from "./cadence.js";
import { thiefClips } from "./thief-clips.js";

const v = (...xyz) => new Vector3(...xyz);
const marker = Object.fromEntries(Object.entries(AT).map(([name, xyz]) => [name, v(...xyz)]));
const thigh = marker.thigh_R.distanceTo(marker.shin_R), shin = marker.shin_R.distanceTo(marker.foot_R);
export const length = thigh + shin;
const sides = ["L", "R"];
const relativeYaw = (q, yaw) => {
  const p = v(0, 0, -1).applyQuaternion(q);
  return wrap(Math.atan2(-p.x, -p.z) - yaw);
};
export const thiefLimits = {
  ...envelopes, hipSide: [-46, 46], ankleSide: [-24, 24], heelYaw: [-65, 65],
  slip: [0, 0.006], bearingSlip: [0, 0.004], penetration: [0, 0.005],
  wallGap: [-0.005, 0.023], wallSlip: [0, 0.008], boxDepth: [0, 0.005],
  printYMM: [0, 0.5], printDistanceMM: [0, 1.5], planSlip: [0, 1e-6],
  cycleRoot: [0, 0.115], cycleTurn: [0, 13], cycleFoot: [0, 0.22],
  footSwitchSpeed: [0, 24], footSwitchTurn: [0, 1290],
  supportGap: [-0.005, 0.008], feetGapMM: [-0.65, Infinity], kneesGapMM: [-1, Infinity],
  shinGapMM: [-1, Infinity], hipSpanMM: [0, 0.15], armSpanMM: [0, 0.15],
  idleMargin: [0, 0.12], travelMargin: [0, 0.55], switchStep: [0, 0.22],
  centerSpeed: [0, 14], pelvisSpeed: [0, 16], headSpeed: [0, 15],
  hipTurnRate: [0, 600], chestTurnRate: [0, 600], heelTurnRate: [0, 1320],
  ankleSpeed: [0, 35], kneeSpeed: [0, 27], forearmSpeed: [0, 24], wristSpeed: [0, 26],
  shoulderMM: [0, 16], twist: [0, 110], roll: [0, 110],
  armThighMM: [-1, Infinity], armHeadMM: [-0.6, Infinity], armChestMM: [-1, Infinity],
  wristTurnRate: [0, 970], armTurnRate: [0, 920],
  cowlP98: [0, 1.85],
  ...touchLimits, ...sightLimits,
};

function groundPlane(clip, y) {
  const blocks = BOXES.filter(b => clip.surface?.includes(b.name));
  if (!blocks.length) return () => y;
  return (x, z) => {
    let floor = 0;
    for (const b of blocks)
      if (x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2]) floor = Math.max(floor, b.max[1]);
    return floor;
  };
}

// A top-down probe can report the entire height of a vertical wall
// even if one toe is barely inside. Also measure depth through the
// nearest face, plus contact with the wall in its tangent plane.
function ledgeReader(clip) {
  const solids = BOXES.filter(b => clip.surface?.includes(b.name));
  if (!solids.length) return;
  const pins = [new Map(), new Map()];
  return (i, f, rows, m, side) => {
    const wall = f.hold === "wall", marks = pins[i];
    let depth = 0, gap = Infinity;
    for (const row of rows) {
      const { x, y, z } = row.point;
      let nearest = Infinity;
      for (const box of solids) {
        const { min: a, max: b } = box;
        const face = Math.max(a[0] - x, x - b[0], a[2] - z, z - b[2]);
        depth = Math.max(depth, Math.min(-face, y - a[1], b[1] - y));
        if (wall && y >= a[1] && y <= b[1]) nearest = Math.min(nearest, face);
      }
      gap = Math.min(gap, nearest);
      row.face = nearest;
    }
    m.row("boxDepth", depth / length, side);
    if (wall) {
      m.row("wallGap", Number.isFinite(gap) ? gap / length : 1, side);
      let slip = 0;
      for (const row of rows) {
        if (row.face <= gap + length * 0.002) {
          if (!marks.has(row.i)) marks.set(row.i, row.point.clone());
          slip = Math.max(slip, row.point.distanceTo(marks.get(row.i)));
        } else marks.delete(row.i);
      }
      m.row("wallSlip", slip / length, side);
    } else marks.clear();
  };
}

function armSamples(hands, at) {
  const b = hands.bones, q = hands.turns;
  const refs = sides.map(s => reference(b, s));
  return (m, turns, center, changed) => {
    const collar = b.arm1_L.clone().lerp(b.arm1_R, 0.5);
    const base = v(0, 0.0228, -0.003).applyQuaternion(turns.chest).add(at.chest);
    m.row("shoulderMM", collar.distanceTo(base) * 1000);
    m.row("shoulderTilt", (b.arm1_R.y - b.arm1_L.y) * 1000);
    for (const [i, s] of sides.entries()) {
      const sh = b["arm1_" + s], el = b["fore1_" + s], wr = b["hand_" + s];
      const hand = hands.hands[i ? "right" : "left"], handTurn = q["hand_" + s];
      const ref = refs[i], actual = reference(b, s);
      const a = armAngles(sh, el, wr, turns.chest, handTurn, REST[s]);
      const collarError = sh.distanceTo(v(...AT["arm_" + s]).sub(marker.chest).applyQuaternion(turns.chest).add(at.chest));
      const kneeGap = Math.min(...sides.map(side => segmentGap(el, wr, at["thigh_" + side], at["shin_" + side])));
      m.rows({
        ...a, shoulderOffsetMM: 1000 * collarError,
        twist: twist(ref.arm, ref.bend, turns.chest, actual.arm, actual.bend),
        roll: twist(ref.fore, ref.bend, handTurn, actual.fore, actual.bend),
        armSpanMM: Math.max(Math.abs(sh.distanceTo(el) - hand.l1), Math.abs(el.distanceTo(wr) - hand.l2)) * 1000,
        armThighMM: 1000 * kneeGap - 17.5,
        armHeadMM: Math.min(segmentGap(el, wr, at.neck, at.head), segmentGap(sh, el, at.neck, at.head)) * 1000 - 16.5,
        armChestMM: segmentGap(el, wr, at.waist, center) * 1000 - 17,
      }, s);
      m.follow("forearm", el, length, s, changed);
      m.follow("wrist", wr, length, s, changed);
      m.follow("wristTurn", handTurn, 1, s);
      m.follow("armTurn", q["arm2_" + s], 1, s);
    }
  };
}

export async function thiefCheck({ name = "prowl", clip = thiefClips[name], rate = 60, rig = {}, skin = true,
  dense = false, legsOnly = false, trace = false, inspect } = {}) {
  const { rigLoaders } = await import("./rigs.mjs");
  const { thiefActor } = await rigLoaders();
  let feet, arms, touch;
  const actor = await thiefActor(clip, rig, { legsOnly, bind(figure, hands) {
    if (skin) feet = feetReader(figure.object, ["skin"], length, dense);
    if (skin && !legsOnly) touch = touchReader(figure, hands, dense, clip.item);
    if (!legsOnly) arms = armSamples(hands, figure.at);
  } });
  const { figure, hands } = actor, b = figure.at, q = figure.q;
  const cowl = dense && skin && !legsOnly ? cowlReader(figure) : null;
  const view = legsOnly ? null : sightReader(actor, dense);
  const land = groundPlane(clip, actor.state.player.y), ledge = ledgeReader(clip);
  const m = recorder(thiefLimits, trace), rhythm = cadence(clip.steady);
  const bones = legsOnly ? b : { ...hands.bones, ...b };
  const events = [], phases = [], prevLift = [false, false], prevRoot = v().copy(actor.state.player);
  const prevMass = v(), forward = v(), side = v(), middle = v(), loadPoint = v();
  const prevLiftHeight = [0, 0], prevClaim = [null, null];
  const cycle = [null, null], prevFeet = [v(), v()], prevTurn = [q.foot_L.clone(), q.foot_R.clone()];
  let prevStatus = "", frames = 0, rigMS = 0, armsMS = 0, distance = 0;
  let instanceSteps = 0, noiseSteps = 0;
  for (const { t, dt, frame } of timeline(clip.duration, rate)) {
    actor.step(dt);
    rigMS += actor.updateMS;
    armsMS += actor.armMS;
    actor.object.updateMatrixWorld(true);
    const { game, input } = actor.current, p = game.player, gait = figure.gait;
    const idle = p.speed < 0.003 && !gait.moving;
    const action = p.act?.kind ?? p.carrying?.name ?? (p.climbing?.hop ? "hop" : p.climbing ? "climb" : !p.grounded ? "fall"
      : idle ? "idle" : input.run ? "run" : game.body.low > 0.5 ? "sneak" : "walk");
    const changed = action !== prevStatus;
    if (changed) phases.push({ t, action });
    const travel = Math.hypot(p.x - prevRoot.x, p.z - prevRoot.z);
    distance += travel;
    m.begin(t, dt, { action, phase: p.act?.t, planted: [], x: p.x, y: p.y, z: p.z, yaw: p.yaw, foot: p.foot });
    const load = Math.min(1, p.motionLoad ?? p.load);
    const floating = !p.grounded || !!p.climbing;
    const base = p.yaw;
    forward.set(-Math.sin(base), 0, -Math.cos(base));
    side.set(Math.cos(base), 0, -Math.sin(base));
    if (legsOnly) loadPoint.copy(b.hips).addScaledVector(side, -0.055);
    else {
      hands.bagHem(-2.3, loadPoint);
      loadPoint.y -= 0.037;
    }
    const loads = game.body.hasSack ? [[loadPoint, 0.12 * load]] : [];
    if (p.carrying && !p.carrying.dragging && actor.item) loads.push([actor.item.position, p.carrying.weight * 0.16]);
    const center = massCenter(bones, loads);
    const neck = middle.copy(b.chest).lerp(b.neck, 0.52);
    const spine = neck.clone().sub(b.hips);
    const pitch = Math.atan2(spine.dot(forward), spine.y) * degrees;
    const tilt = Math.atan2(spine.dot(side), spine.y) * degrees;
    m.rows({
      low: game.body.low, speed: p.speed, inputLoad: load, stride: game.stride,
      massHeight: center.y - p.y, headHeight: b.head.y - p.y, pelvisHeight: b.hips.y - p.y,
      lateralMM: center.clone().sub(p).dot(side) * 1000, spineLean: pitch, spineSide: tilt,
      hipsYaw: relativeYaw(q.hips, base) * degrees, chestYaw: relativeYaw(q.chest, base) * degrees,
      feetGapMM: segmentGap(b.foot_L, b.toes_L, b.foot_R, b.toes_R) * 1000 - 12,
      kneesGapMM: b.shin_L.distanceTo(b.shin_R) * 1000 - 19.4,
      shinGapMM: segmentGap(b.shin_L, b.foot_L, b.shin_R, b.foot_R) * 1000 - 12,
    });
    if (actor.item && ["nuts", "honey", "pie"].includes(clip.item))
      m.follow("dish", actor.item.position, length, null, changed);
    m.follow("center", center, length, null, changed);
    m.follow("pelvis", b.hips, length, null, changed);
    m.follow("head", b.head, length, null, changed);
    m.follow("chestTurn", q.chest);
    m.follow("hipTurn", q.hips);
    if (changed && frame > 1) {
      const delta = center.clone().sub(prevMass).add(prevRoot).sub(p);
      m.row("switchStep", delta.length() / length);
    }
    const support = [], down = [];
    const step = game.events.find(e => e.type === "step");
    if (step) noiseSteps++;
    const hitList = figure.contacts ?? [];
    instanceSteps += hitList.length;
    for (const [i, s] of sides.entries()) {
      const f = gait.feet[i];
      const hip = b["thigh_" + s], knee = b["shin_" + s], ankle = b["foot_" + s];
      const heel = q["foot_" + s], toes = b["toes_" + s];
      const planted = !f.lifted && !floating;
      down.push(planted);
      const landed = planted && prevLift[i];
      if (landed) events.push({ t, distance, foot: f.side, at: f.at.toArray(), timed: !step });
      if (landed && dt > 0) {
        m.row("footSwitchSpeed", ankle.distanceTo(prevFeet[i]) / (length * dt), s);
        m.row("footSwitchTurn", heel.angleTo(prevTurn[i]) * degrees / dt, s);
        if (clip.steady && t >= clip.steady[0] && t <= clip.steady[1]) {
          // Compare like with like. At the return to this same side
          // of the gait, remove travel of the root from both markers.
          const mark = { root: b.hips.clone().sub(p), foot: f.at.clone().sub(p), turn: q.hips.clone() };
          if (cycle[i]) m.rows({
            cycleRoot: mark.root.distanceTo(cycle[i].root) / length,
            cycleFoot: mark.foot.distanceTo(cycle[i].foot) / length,
            cycleTurn: mark.turn.angleTo(cycle[i].turn) * degrees,
          }, s);
          cycle[i] = mark;
        }
      }
      prevFeet[i].copy(ankle);
      prevTurn[i].copy(heel);
      if (step && f.side === -p.foot) m.row("onBeat", +landed, s);
      if (planted) support.push(...soleCorners(f.at, f.yaw, 0.0066, 0.020, -0.0065));
      const span = Math.max(Math.abs(hip.distanceTo(knee) - thigh), Math.abs(knee.distanceTo(ankle) - shin));
      m.rows({
        ...legAngles(hip, knee, ankle, q.hips, heel),
        heelYaw: wrap(f.yaw - gait.hips) * degrees,
        hipSpanMM: span * 1000, swing: f.lifted ? f.t : -1,
        pitch: (f.solved ?? f.toe - f.heel) * degrees, heel: f.heel * degrees, toe: f.toe * degrees, raised: f.high * 1000,
        ankleMM: (ankle.y - p.y) * 1000,
        reach: hip.distanceTo(ankle) / length,
        hipAhead: hip.clone().sub(ankle).dot(forward) / length,
        kneeX: knee.clone().sub(p).dot(side) * 1000,
        soleX: f.at.clone().sub(p).dot(side) * 1000,
        soleZ: f.at.clone().sub(p).dot(forward) * 1000,
        ballError: toes.clone().sub(f.at).setY(0).length() / length,
      }, s);
      m.follow("ankle", ankle, length, s, changed || landed);
      m.follow("knee", knee, length, s, changed || landed);
      m.follow("heelTurn", heel, 1, s);
      if (feet) {
        const sample = feet(i, planted, land);
        ledge?.(i, f, sample.rows, m, s);
        if (sample.slip != null) m.row("slip", sample.slip, s);
        if (sample.bearingSlip != null) m.row("bearingSlip", sample.bearingSlip, s);
        m.row("penetration", Math.max(0, -sample.gap), s);
        m.row("clearanceMM", sample.gap * length * 1000, s);
        if (planted) m.row("supportGap", sample.gap, s);
        if (landed) m.row("landingDropMM", (prevLiftHeight[i] - sample.gap) * length * 1000, s);
        const hit = hitList.find(o => o.side === f.side);
        if (hit) {
          let nearest = Infinity;
          for (const row of sample.rows) {
            if (row.gap > sample.gap * length + 0.0002) continue;
            nearest = Math.min(nearest, row.point.distanceTo(hit));
          }
          m.row("printDistanceMM", nearest * 1000, s);
          m.row("printErrorMM", 1000 * Math.hypot(hit.x - sample.point.x, hit.z - sample.point.z), s);
          m.row("printYMM", 1000 * Math.abs(hit.y - land(hit.x, hit.z)), s);
        }
        prevLiftHeight[i] = sample.gap;
      }
      if (planted) {
        if (prevClaim[i]) m.row("planSlip", prevClaim[i].distanceTo(f.at) / length, s);
        else prevClaim[i] = f.at.clone();
      } else prevClaim[i] = null;
      prevLift[i] = !planted;
    }
    const gap = supportError(support, center);
    if (gap != null) m.row(idle && down.every(Boolean) && p.still > 0.2 ? "idleMargin" : "travelMargin", gap / length);
    m.row("flight", +(!floating && support.length === 0));
    rhythm?.sample({ t, dt, travel, pelvis: b.hips, head: b.head, center, pitch,
      hips: relativeYaw(q.hips, base), chest: relativeYaw(q.chest, base), leftDown: down[0], rightDown: down[1] });
    arms?.(m, q, neck, changed);
    touch?.(m, game, actor.item, land);
    view?.(m, dt, p, frame);
    cowl?.(m, frame);
    if (inspect) inspect({ actor, game, dt, t, frame, m, step });
    prevRoot.copy(p);
    prevMass.copy(center);
    prevStatus = action;
    frames = frame;
  }
  return { name, rate, frames, distance, events, phases, noiseSteps, instanceSteps, length,
    steady: rhythm?.finish(events), rigMS: rigMS / frames, armsMS: armsMS / frames,
    measures: m.finish(), trace: trace ? m.trace : undefined };
}
