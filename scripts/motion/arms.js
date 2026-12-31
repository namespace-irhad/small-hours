// Measures the actual bone outputs and the skinned right hand. Read the
// rest axes *before* placement. Independent of the elbow and grip solvers.
import { Quaternion, Vector3 } from "three";
import { boxDistance } from "./metal.js";
import { degrees, segmentGap } from "./measure.js";

export const armLimits = {
  armHeadGap: [0, 3], upperLegGap: [0, 3], forearmGap: [0, 3],
  twist: [0, 110], roll: [0, 110], upperTurnRate: [0, 530], handTurnRate: [0, 470],
  fingerFloorMM: [-1.5, Infinity], padHeightMM: [-1.5, 2.5], padSlipMM: [0, 1.5],
  catchMM: [0, 15], propMM: [0, 15], heldGaze: [0, 25],
  glassGapMM: [-2, Infinity], glassSeatMM: [-2, 3], boardGapMM: [-2, Infinity], boardRestMM: [-2, 3],
  headRoomMM: [-2, Infinity], sleeveRoomMM: [-2, Infinity], handRoomMM: [-2, Infinity],
};

const dir = (a, b) => new Vector3().subVectors(b, a).normalize();
export function reference(bones, side) {
  const b = part => bones[part + "_" + side];
  const arm = dir(b("arm1"), b("fore1")), fore = dir(b("fore1"), b("hand"));
  return { arm, fore, bend: fore.clone().cross(arm).normalize() };
}

// Carry the neutral elbow plane along the shortest arc between the bind
// and posed humerus. Its offset from the observed plane is axial rotation.
// Run this backwards from the hand for pronation and supination.
export function twist(axis, plane, parent, actual, normal) {
  const a = axis.clone().applyQuaternion(parent);
  const swing = new Quaternion().setFromUnitVectors(a, actual);
  return plane.clone().applyQuaternion(parent).applyQuaternion(swing).angleTo(normal) * degrees;
}

function roomMeter(solids) {
  const near = [], p = new Vector3();
  function follow(c) {
    near.length = 0;
    for (const box of solids) if (
      box.min[0] < c.x + 1.4 && box.max[0] > c.x - 1.4 &&
      box.min[2] < c.z + 1.4 && box.max[2] > c.z - 1.4
    ) near.push(box);
  }
  function segment(a, b, radius, brace = false) {
    let gap = Infinity;
    for (const box of near) {
      if (brace && box.name === "tabletop") continue;
      if (Math.max(a.x, b.x) + radius + 0.1 < box.min[0] || Math.min(a.x, b.x) - radius - 0.1 > box.max[0] ||
          Math.max(a.z, b.z) + radius + 0.1 < box.min[2] || Math.min(a.z, b.z) - radius - 0.1 > box.max[2]) continue;
      for (let i = 0; i <= 8; i++) gap = Math.min(gap, boxDistance(p.lerpVectors(a, b, i / 8), box) - radius);
    }
    return gap * 1000;
  }
  return { follow, segment };
}

// The inverted jar has a concave top. These heights are measured from
// the outer vertices of night.glb in 5 mm annuli. The thin glass is
// treated as solid here to detect a hand entering the interior.
const cap = [267.4, 268.2, 269.1, 270.5, 272.4, 274.8, 275.7, 277.3, 277.9, 278.8, 278.7, 278.4,
  277.9, 277.1, 276.1, 274.8, 273.2, 271.3, 267, 264.3, 258.2, 250.9, 237.9, 200.5];
const board = { min: [-1.62, 0.75, -1.1], max: [-0.7, 0.82, 0.58] };
function jarDistance(p, base) {
  const r = Math.hypot(p.x + 0.88, p.z + 0.2) * 1000;
  const u = Math.min(r / 5, cap.length - 1), i = Math.min(Math.floor(u), cap.length - 2);
  const y = (p.y - base) * 1000, lip = cap[i] + (u - i) * (cap[i + 1] - cap[i]);
  return Math.max(r - 112, y - lip, -y);
}

function pads(root) {
  const part = root.getObjectByName("limbs");
  const { skinWeight: weight, skinIndex: joint } = part.geometry.attributes;
  const points = [], p = new Vector3();
  for (let i = 0; i < weight.count; i++) {
    let best = 0, total = 0, digit = 0;
    for (let k = 0; k < 4; k++) {
      const name = part.skeleton.bones[joint.getComponent(i, k)].name;
      if (!/^(hand|f\d\d)_R$/.test(name)) continue;
      const w = weight.getComponent(i, k);
      total += w;
      if (w > best) {
        best = w;
        digit = name[0] === "f" ? Number(name[1]) : 0;
      }
    }
    if (total > 0.15) points.push({ i, digit, pin: new Vector3(), planted: false });
  }
  if (!points.length) throw Error("No right hand vertices");
  const low = new Array(6);
  return (m, support, glass) => {
    low.fill(Infinity);
    let slip = 0, toJar = Infinity, toBoard = Infinity;
    for (const row of points) {
      part.getVertexPosition(row.i, p).applyMatrix4(part.matrixWorld);
      low[row.digit] = Math.min(low[row.digit], p.y);
      if (glass) {
        toBoard = Math.min(toBoard, boxDistance(p, board) * 1000);
        toJar = Math.min(toJar, jarDistance(p, glass.base));
      }
      if (support && p.y <= 0.0015) {
        if (row.planted) slip = Math.max(slip, Math.hypot(p.x - row.pin.x, p.z - row.pin.z));
        else row.pin.copy(p);
        row.planted = true;
      } else row.planted = false;
    }
    if (glass) {
      m.row("glassGapMM", toJar);
      m.row("boardGapMM", toBoard);
      if (glass.time > 0.72 && !glass.release) m.row("glassSeatMM", toJar);
      if (support && glass.release === 1) m.row("boardRestMM", toBoard);
      return;
    }
    m.row("fingerFloorMM", Math.min(...low) * 1000);
    if (support) {
      m.row("padHeightMM", Math.max(...low.slice(1)) * 1000);
      m.row("padSlipMM", slip * 1000);
    }
  };
}

export function armMeter(body, solids, skin) {
  const b = body.bones, q = body.turns;
  const bodyLength = body.legs[0].l1 + body.legs[0].l2;
  const bind = { L: reference(b, "L"), R: reference(b, "R") };
  const readPads = skin && pads(body.object);
  const hand = new Vector3(), crown = new Vector3(), nose = new Vector3(), target = new Vector3();
  const room = solids.length && roomMeter(solids);
  let grabbed = false;
  return (m, w, lamp) => {
    crown.set(0, 0.162, 0).applyQuaternion(q.head).add(b.head);
    body.palm(hand);
    if (room) {
      room.follow(b.pelvis);
      const gap = Math.min(room.segment(b.head, nose.set(0, 0.103, -0.026).applyQuaternion(q.head).add(b.head), 0.118), room.segment(b.head, body.nose(nose), 0.024));
      if (Number.isFinite(gap)) m.row("headRoomMM", gap);
    }
    for (const side of ["L", "R"]) {
      const end = side === "R" ? hand : lamp.position;
      const sh = b["arm1_" + side], el = b["fore1_" + side], wr = b["hand_" + side];
      const ref = bind[side], actual = reference(b, side);
      m.row("twist", twist(ref.arm, ref.bend, q["clavicle_" + side], actual.arm, actual.bend), side);
      m.row("roll", twist(ref.fore, ref.bend, q["hand_" + side], actual.fore, actual.bend), side);
      m.follow("upperTurn", q["arm2_" + side], 1, side);
      m.row("armHeadGap", (Math.min(segmentGap(sh, el, b.head, crown), segmentGap(el, wr, b.head, crown)) - 0.147) / bodyLength, side);
      let lower = Infinity, upper = Infinity;
      for (const leg of ["L", "R"]) {
        const hip = b["thigh_" + leg], knee = b["shin_" + leg], ankle = b["foot_" + leg];
        lower = Math.min(lower, segmentGap(el, wr, hip, knee) - 0.119, segmentGap(el, wr, knee, ankle) - 0.104);
        upper = Math.min(upper, segmentGap(sh, el, hip, knee) - 0.115);
      }
      m.row("armLegGap", lower / bodyLength, side);
      m.row("upperLegGap", upper / bodyLength, side);
      if (room) {
        const sleeveGap = Math.min(room.segment(sh, el, 0.061), room.segment(el, wr, 0.045));
        // The deforming right hand and the table have their own mesh
        // measurement. A sphere would include the space below the palm.
        const handGap = room.segment(wr, end, 0.061, !!w.glass && side === "R");
        if (Number.isFinite(sleeveGap)) m.row("sleeveRoomMM", sleeveGap, side);
        if (Number.isFinite(handGap)) m.row("handRoomMM", handGap, side);
      }
    }
    m.row("forearmGap", (segmentGap(b.fore1_L, b.hand_L, b.fore1_R, b.hand_R) - 0.09) / bodyLength);
    if (readPads && w.glass) readPads(m, !!w.prop, w.glass);
    else if (readPads && b.hand_R.y < 0.39) readPads(m, body.act === "peer" && !w.prop && !w.depth && body.how >= 0.95);
    if (w.grabbed && !grabbed && w.reach) m.row("catchMM", hand.distanceTo(w.reach) * 1000);
    if (w.grabbed && hand.y > 0.63) {
      // Camera lies above and a little beyond the rising fist (play.js).
      // Check the face normal here independently of the eye rotations.
      const eye = body.eye(nose);
      target.subVectors(hand, eye).setY(0).normalize().multiplyScalar(0.10).add(hand);
      target.y += 0.13;
      m.row("heldGaze", target.sub(eye).angleTo(body.facing(crown)) * degrees);
    }
    if (w.prop && body.state.ontoK >= 1) {
      const moving = w.glass && w.glass.release > 0 && w.glass.release < 1;
      target.copy(w.prop);
      if (w.glass && !w.glass.release) {
        // The provided mark is one frame old. Also measure the *current*
        // contact on the rendered surface, even during a slow frame.
        target.y = w.glass.base + 0.2895;
        m.row("laggedMarkMM", hand.distanceTo(w.prop) * 1000);
      }
      m.row(moving ? "transferOffsetMM" : "propMM", hand.distanceTo(target) * 1000);
    }
    grabbed = !!w.grabbed;
  };
}
