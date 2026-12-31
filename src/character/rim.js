// The grip is specified in millimetres on the inside of the palm, before
// either hand is turned. Keep the hand solver, rest hierarchy and cut intact.
import { Quaternion, Vector3 } from "three";
import { GRIPS, U, ease } from "./pattern.js";

const { abs, max, min, sin, PI } = Math;
const ALONG = 4.177, DOWN = .651, PITCH = 2.25, ROLL = 1.72;
const FOLD = [.85, .86, .86, .86, .86];
const pad = (x, y) => Math.exp(-(x * x + y * y));

// The doubled fabric runs along the flexion crease, between the fingertips
// and the opposing thumb. Compute the small eased patch once in palm space.
// Its centre is on the cut. Transform it to the moving edge, never the eye.
function contact(k, side) {
  const f = new Vector3(-k * .334, -.262, -.905).normalize();
  const d = new Vector3(k * .193, -.958, .21);
  d.addScaledVector(f, -d.dot(f)).normalize();
  const across = new Vector3().crossVectors(f, d).multiplyScalar(k);
  const patch = [], v = new Vector3();
  for (let i = -9; i <= 9; i++) {
    const s = i * PITCH, clamp = min(5, max(-5, s));
    const forward = .319 * s - .025 * s * clamp;
    const blend = 1 - ease(abs(i), 3, 10);
    for (let row = 0; row < 11; row++) {
      const drop = row * 2.38;
      // Relief where the thumb and index bear on opposite sides. Leave
      // the upper roll round. These offsets are fractions of a mm in the
      // clasp frame, measured against the skinned pads on both hands.
      const pressure = .236 * pad((s - 2.2) / 2.1, (drop - 9.3) / 3.3)
        - .295 * pad((s - 5.4) / 2.2, (drop - 6.1) / 3.2)
        + .31 * pad((s + 1.5) / 2.1, (drop - 6.4) / 3.5)
        - .113 * pad((s + 4.4) / 1.52, (drop - 3.9) / 2.1);
      v.copy(across).multiplyScalar(s)
        .addScaledVector(f, forward + drop * (.017 * clamp - .085) + pressure)
        .addScaledVector(d, .068 * s + drop)
        .multiplyScalar(.001);
      patch.push({ offset: 3 * (row * U + i * k), point: v.clone(), weight: blend * (1 - ease(row, 4, 11)) });
    }
  }
  return { f, d, patch, index: GRIPS[side] };
}
const patches = { L: contact(-1, "L"), R: contact(1, "R") };

export function pinch(at, frame, side, radii) {
  const { patch, index } = patches[side], { c, s } = frame;
  const grip = side === "R" ? frame.right : frame.left;
  if (grip <= 0) return;
  const n = 3 * index, x = at[n], y = at[n + 1], z = at[n + 2];
  for (const { offset, point, weight } of patch) {
    const m = n + offset, w = weight * grip;
    at[m] += w * (x + c * point.x + s * point.z - at[m]);
    at[m + 1] += w * (y + point.y - at[m + 1]);
    at[m + 2] += w * (z + c * point.z - s * point.x - at[m + 2]);
  }
  for (let i = index - 6; i <= index + 6; i++) {
    radii[i] += grip * (1 - ease(abs(i - index), 3, 7)) * (.001 * ROLL - radii[i]);
  }
}

function takeRoll(hand, at, f, d, pose, V, toBody, fingers) {
  // Make room for the folded cloth. The thumb tip rests on the wall about
  // 10 mm below the edge and the four crooked fingers hold the other side.
  const clasp = { thumb: .68, curl: fingers.hem.curl.map((finger, i) =>
    finger.map((a, j) => j === 3 ? (i ? a : .60) : a * FOLD[i])) };
  const bearing = pose(V(), f.clone(), d.clone(), hand, clasp);
  const palm = hand.palm.clone().addScaledVector(hand.f, .001 * ALONG).addScaledVector(hand.down, .001 * DOWN);
  bearing.p.copy(toBody(at.clone())).sub(palm.applyQuaternion(bearing.q));
  return bearing;
}

// Same crease as the binding. The left hand steadies the padded tape
// while the shoulder supports the bag. Its target is in world space.
export function takeTape(hand, rest, grip, pose, V, toBody, fingers, between) {
  if (!grip?.hold || hand.k > 0) return rest;
  const bearing = takeRoll(hand, grip.at, grip.along, grip.down, pose, V, toBody, fingers);
  // A wall may push the knot behind his elbow. Let it go before the wrist
  // turns back on itself. The opposite shoulder still supports the load.
  const forward = 1 - ease(-bearing.p.z, .023, .044);
  const hold = grip.hold * forward * (1 - ease(bearing.p.z, .011, .031));
  return hold === 1 ? bearing : between(rest, bearing, hold);
}

export function graspRim(pack, bag, hand, { pose, V, toBody, fingers, between, rest }) {
  const { k, s } = hand, { f, d, index } = patches[s];
  const at = bag.binding(index, k < 0 ? pack.left : pack.right);
  const bearing = takeRoll(hand, at, f, d, pose, V, toBody, fingers);
  const side = pack.inspection.side;
  const touch = k < 0 ? ease(pack.open, .148 * side, .27 + .247 * side)
    : ease(pack.open, .055 + .145 * side, .405 + .183 * side);
  if (touch === 1) return bearing;
  const transit = between(rest(hand), bearing, touch, ease(touch, .61, 1));
  transit.p.y += .012 * sin(PI * touch);
  return transit;
}

// A pointer target is a spot on the food, not an unbounded wrist target.
// Unhook the four fingers, pass over the binding and close on the piece.
// Only the attachment is authored here. The existing arm transport owns
// the shoulder, pole, wrist limits, blend on interruption and distal lag.
function towards(pack, hand, { pose, V, toBody, fingers, shaped, onFood, bodyTurnBack }) {
  const o = pack.out, k = hand.k, grip = o?.purchase?.[hand.s];
  if (grip) {
    const p = toBody(o.bearing.p.clone());
    const q = bodyTurnBack.clone().multiply(o.bearing.q);
    const giving = ease(o.phase, .34, .47);
    // Draw the thumb and index clear of a case before opening them.
    // With a pinch, the forefinger has to unroll past the near edge.
    const part = 1 - o.close;
    const slip = .42 * o.little * (1 - o.close ** 3 - part);
    const peel = (part + slip) * (.007 + (o.both ? .0034 : 0) * giving);
    const at = onFood(hand, grip, { p, q, s: o.bearing.s }, .00016 + peel);
    // Keep a little curl in the returning fingertips. The unloaded hand
    // has only to open far enough to miss the top of the crust.
    const loose = shaped(at, fingers.open, 1 - o.close);
    return shaped(loose, fingers.near, giving * .58 * (1 - o.close));
  }
  const broad = pack.out?.both ? 1 : 0;
  const close = pack.out?.close || 0;
  const forward = V(-k * (.15 + .11 * broad), -.69 + .25 * broad, -.79);
  const inwards = V(-k * (.21 + .61 * broad), -.82 + .43 * broad, .58 - .39 * broad);
  const flat = pose(V(), forward, inwards, hand, fingers.near);
  const aim = shaped(flat, fingers.hook, .19 + (.54 - .22 * broad) * close);
  const place = k > 0 ? pack.hand : pack.other;
  const out = inwards.normalize().multiplyScalar(-(.0087 - .0061 * close));
  aim.p.copy(toBody(place.clone())).add(out)
    .addScaledVector(forward, -.0061 + .0034 * close)
    .sub(hand.palm.clone().applyQuaternion(aim.q));
  return aim;
}

export function reachAcross(pack, hand, rim, tools) {
  const k = hand.k;
  // On interruption he can drop the piece but cannot keep reaching
  // behind him for it while he turns back to the room.
  const u = (k > 0 ? pack.reach : pack.both || 0) * ease(pack.open, .045, .71);
  if (u < .0004) return rim;
  const { between, tuck, V } = tools;
  let aim = towards(pack, hand, tools);
  if (k > 0 && pack.out?.caught > .001 && pack.out.phase < .155) {
    const was = towards({ hand: pack.out.preview }, hand, tools);
    aim = between(was, aim, ease(pack.out.phase, 0, .155));
  }
  const t = ease(u);
  const arc = between(rim, aim, t, ease(u, 0, .54));
  const height = max(0, aim.p.y - rim.p.y);
  const clearance = .014 - .0115 * ease(height, .004, .021);
  arc.p.y += (clearance + .37 * max(0, rim.p.y - aim.p.y)) * sin(PI * u);
  if (pack.out?.phase > .38) {
    // Draw back before coming down over the near edge. Leave the crease
    // open until the roll is once again between the thumb and forefinger.
    const retract = sin(PI * u);
    // Let the fingers lead the returning wrist in the forearm plane.
    const broad = pack.out.both;
    const away = ease(pack.out.phase, .411, .461) * (1 - ease(pack.out.phase, .49, .537));
    const rotate = broad ? k * (.115 * ease(u, .006, .105) * (1 - ease(u, .27, .49))
      - .157 * away)
      : (k > 0 ? -.132 : .33) * ease(u, .27, .78) * (1 - ease(u, .82, 1));
    arc.q.multiply(new Quaternion().setFromAxisAngle(hand.down, rotate));
    arc.p.z += (broad ? .0178 : .012) * retract;
    if (broad) arc.p.y += .0025 * retract;
    arc.p.x += k * (broad ? .003 : -.002) * retract;
  }
  // A long reach must leave a little bend in the elbow. If the object
  // moves beyond him he lets it go, rather than dragging his sleeve off.
  const joint = V(k * .0235, -.039, .009).add(tuck);
  const space = max(.95 * (hand.l1 + hand.l2) + .0072, rim.p.distanceTo(joint));
  arc.p.sub(joint).clampLength(0, space).add(joint);
  return arc;
}
