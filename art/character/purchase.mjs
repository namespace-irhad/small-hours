// Pre-fit the original game hand to packed objects. The charged search is
// done here. Only the selected hand poses are used at runtime. Node 24.
// Run from the project root. Optional names after the output limit a fit.
import { writeFileSync } from "node:fs";
import { Matrix4, Vector3 } from "three";
import { nodeAssets } from "../../scripts/character/node-assets.mjs";
import { grip } from "../../src/hands/grip.js";
import { createPile, SMALL } from "../../src/pile.js";
import { PACK_SCALE } from "../../src/sack-open.js";
nodeAssets();
const { rig } = await import("../../scripts/character/rig.js");

const { abs, min, max, atan2, sqrt, round } = Math;
const V = (x, y, z) => new Vector3(x, y, z);
const scale = SMALL * PACK_SCALE;
const digits = n => round(n * 1e6) / 1e6;
const record = p => p.toArray().map(digits);
const held = (s, q, g) => g.spot.clone().sub(s.mid).multiplyScalar(scale).add(g.arm).applyQuaternion(q);

// At touch his weight is forward over the parcel. As it clears the binding
// it is nearer the shoulders. Check the bearing against both ends of the
// arm's useful reach. The actual arm solver is exercised by the rig tests.
function rank(hand, shape, q, g, broad) {
  const k = hand.k, wrist = held(shape, q, g);
  const spot = g.spot.clone().sub(shape.mid).multiplyScalar(scale).applyQuaternion(q);
  const joint = V(k * .0235, -.039, .009);
  const f = hand.f.clone().applyQuaternion(g.rot).applyQuaternion(q);
  const down = hand.down.clone().applyQuaternion(g.rot).applyQuaternion(q);
  const across = f.clone().cross(down);
  const limit = hand.l1 + hand.l2;
  let cost = 0;
  // Estimate the forearm from the measured reach and a dropped elbow.
  // This is only for the cost of a candidate at authoring time.
  for (const [dy, dz] of [[-.096, -.0495], [-.080, -.056], [-.064, -.061]]) {
    const d = V(-.0033, dy, dz).add(wrist).sub(joint), l = d.length();
    const pole = V(k * .75, -.75, .5).addScaledVector(f, -.75);
    d.normalize();
    pole.addScaledVector(d, -pole.dot(d)).normalize();
    const length = min(.93 * limit, max(.018, l));
    const fore = (hand.l2 ** 2 - hand.l1 ** 2 + length ** 2) / (2 * length);
    const arm = d.multiplyScalar(fore).addScaledVector(pole,
      -sqrt(max(0, hand.l2 ** 2 - fore ** 2))).normalize();
    const flex = atan2(arm.dot(down), arm.dot(f));
    const side = atan2(arm.dot(across), arm.dot(f));
    cost += (max(0, l - limit) * 220) ** 2;
    cost += (max(0, abs(flex) - .36) * 5.7) ** 2 + (side * 5.7) ** 2;
  }
  if (broad) {
    cost += (210 * max(0, .012 - k * spot.x)) ** 2;
    cost += (160 * max(0, .015 - k * wrist.x)) ** 2;
    cost += (5 * max(0, .35 + k * down.x)) ** 2;
    cost += (150 * max(0, .012 - spot.z)) ** 2;
  } else {
    cost += (100 * max(0, -spot.y)) ** 2;
  }
  // Prefer an opposed thumb and a broad patch. Perfect contact on one
  // fingertip does not justify moving the wrist out of its working plane.
  for (let i = 0; i < 5; i++) {
    const e = g.pads[i], w = i < 3 ? 1.45 : .84;
    cost += (min(4, max(0, abs(e) - .2) * 2.8) ** 2 + min(5, .2 * g.bad[i])) * w;
  }
  return cost;
}

function solve(hand, shape, q, broad) {
  const frame = new Matrix4().makeRotationFromQuaternion(q);
  frame.setPosition(shape.mid.clone().multiplyScalar(-scale).applyQuaternion(q));
  const k = hand.k, size = shape.size;
  let best, cost = Infinity;
  const radius = scale * max(size.x, size.z) / 2;
  const width = min(.022, radius * .62);
  const rise = min(.014, size.y * scale * .3);
  const depth = min(.018, scale * (size.z + size.x) * .18);
  // A palm crosses from the near shoulder of the shape to its flank.
  // Twenty-seven combinations of thumb pressure, finger direction and palm
  // tilt at each of five stations along that crossing.
  const stations = broad ? [[.58, .74], [.72, 1.09], [.87, .86], [.98, .65], [.46, 1.18]]
    : [[0, 0], [.24, .33], [.54, 0], [.13, .75]];
  for (const [x, z] of stations) {
    const t = V(k * width * x, rise * .87, depth * z);
    for (const pitch of [-.19, .13, .51]) for (const flat of [.4, .77, .995]) for (const turn of [-.13, .1, .31]) {
      const out = V(k * (broad ? .78 : .26), broad ? .68 : .96, turn).normalize();
      const f = V(-k * (broad ? .45 : .35), -pitch, -.92).normalize();
      const g = grip(hand, shape, frame, -9, t, out, f, {
        tries: false, size: scale, spread: .055, thumb: broad ? .48 : .73,
        flat, ease: broad ? [.24, .37] : [.47, .66], palm: turn < 0 ? .0026 : .0013,
      });
      const value = rank(hand, shape, q, g, broad);
      if (value < cost) { best = g; cost = value; }
    }
  }
  if (!best) throw Error("Failed to fit " + hand.s);
  const { spot, arm, out, rot, curl, thumb, pads } = best;
  const wrist = held(shape, q, best), f = hand.f.clone().applyQuaternion(rot).applyQuaternion(q);
  console.log(hand.s, "cost", cost.toFixed(1), "wrist", record(wrist).join(),
    "along", record(f).join(), "pads mm", pads.join());
  return [...record(spot), ...record(arm), ...record(out), ...record(rot), ...curl.flat().map(digits), digits(thumb)];
}

const [output, ...names] = process.argv.slice(2);
if (!output) throw Error("Supply the destination JSON file");
const actor = await rig(), pile = createPile(actor.food);
actor.step(1 / 60);
const hands = actor.hands.hands, { shapes } = actor.hands.state();
const result = { scale: digits(scale), grips: {} };
for (const name of names.length ? names : ["loaf", "cheese", "wheel", "crust", "crust2", "egg", "apple"]) {
  const shape = shapes[name], broad = max(shape.size.x, shape.size.z) > .1;
  const q = pile([name]).list[0].q;
  console.log(name, record(q).join());
  const entry = { size: record(shape.size), q: record(q) };
  result.grips[name] = entry;
  if (broad) entry.L = solve(hands.left, shape, q, broad);
  entry.R = solve(hands.right, shape, q, broad);
}
writeFileSync(output, JSON.stringify(result) + "\n");
