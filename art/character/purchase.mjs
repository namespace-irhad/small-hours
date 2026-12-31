// Pre-fit the original game hand to packed objects. The expensive search is
// done here. Only the selected hand poses are used at runtime. Node 24.
// Run from the project root. Optional names after the output limit a fit.
import { writeFileSync } from "node:fs";
import { Matrix4, Vector3 } from "three";
import { nodeAssets } from "../../scripts/character/node-assets.mjs";
import { grip, shapeOf } from "../../src/hands/grip.js";
import { createPile, SMALL } from "../../src/pile.js";
import { PACK_SCALE } from "../../src/sack-open.js";
import { packedBounds } from "../../src/character/purchase.js";
import { loads, dress } from "../../scripts/character/hauls.js";
import { precision } from "./precision.mjs";
import { fingerShell } from "./skin-points.mjs";
import { stock } from "./stock.mjs";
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
  for (const [dy, dz] of [[-.090, -.0495], [-.079, -.054], [-.061, -.0635]]) {
    const d = V(-.0044, dy, dz).add(wrist).sub(joint), l = d.length();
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
    // The near slopes need a force across the mass. Don't take it
    // entirely on the tips or settle for two little pinches on top.
    cost += (330 * max(0, .014 - k * spot.x)) ** 2;
    cost += (310 * max(0, .020 - k * wrist.x)) ** 2;
    cost += (11 * max(0, .78 + k * down.x)) ** 2;
    cost += (390 * max(0, wrist.y - .009)) ** 2;
    cost += (240 * max(0, .013 - wrist.z)) ** 2;
    cost += (7 * max(0, f.y + .08)) ** 2;
    cost += (1.4 * max(0, 1.48 - g.curl[0][0] - g.curl[0][1])) ** 2;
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

// Approach from the near shoulder of a broad shape to its flank.
// Leave the stems and other small hard surfaces to the dedicated pinch.
function* samples(k, size, wide, broad, other) {
  const rod = size.x > .20;
  const width = min(.022, scale * wide * .62);
  const rise = min(.014, size.y * scale * .3);
  const depth = min(.018, scale * (size.z + size.x) * .18);
  const stations = rod ? [[.81, .19, .12], [1.02, .42, .17], [.65, .24, .11], [.74, .09, .31]]
    : broad ? [[.51, .76, 0], [.64, .58, .13], [.38, .92, .07],
      [.57, 1.03, .28], [.71, .87, .36], [.41, 1.15, .04], [.38, .46, .06]]
    : [[0, 0], [.24, .33], [.54, 0], [.13, .75], [.27, .31, .19]];
  const pitches = broad ? [.04, .31, .62] : [-.19, .13, .51];
  const flats = broad ? [.62, .98] : [.4, .77, .995];
  const slopes = broad ? [.17, .44, .66] : [.96];
  const turns = broad ? [-.15, .09, .29] : [-.13, .1, .31];
  for (const [x, z, y = .87] of stations) {
    const at = V(k * width * x, rise * y, depth * z);
    for (const pitch of pitches) for (const h of slopes) {
      for (const turn of turns) for (const flat of flats) {
        if (other && !broad && flat === .4) continue;
        const out = V(k * (broad ? .95 : .26), h, turn).normalize();
        const f = V(-k * (broad ? .34 : .35), -pitch, -.92).normalize();
        const options = {
          tries: false, size: scale, spread: .055, thumb: broad ? .62 : .73,
          flat, ease: broad ? [.20, .32] : [.47, .66],
          palm: broad ? (turn < 0 ? .0016 : .00065) : (turn < 0 ? .0026 : .0013),
        };
        yield { at, out, f, options };
      }
    }
  }
}

function solve(hand, shape, q, other) {
  const frame = new Matrix4().makeRotationFromQuaternion(q);
  frame.setPosition(shape.mid.clone().multiplyScalar(-scale).applyQuaternion(q));
  const { wide, both } = packedBounds(shape.size);
  let best, cost = Infinity;
  if (shape.size.y < .019) {
    best = precision(hand, shape, q, scale, shell);
    cost = best.cost;
  } else {
    for (const { at, out, f, options } of samples(hand.k, shape.size, wide, both, other)) {
      const g = grip(hand, shape, frame, -9, at, out, f, options);
      const value = rank(hand, shape, q, g, both);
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
// goods.js hangs the fish by the tail when it is in the kitchen. Tab
// lays it on its side *inside* the prop. Measure that actual child pose.
loads.fish = ["fish"];
dress(actor.game, "fish");
actor.step(1 / 60);
actor.step(1 / 60, { look: true });
const hands = actor.hands.hands, { shapes } = actor.hands.state();
const result = { scale: digits(scale), grips: {} }, catalogue = stock(pile);
const shell = fingerShell(actor.hands.object.getObjectByName("arms"), hands.right);
const flatFish = shapeOf(actor.food.get("fish"));
for (const name of names.length ? names : catalogue.keys()) {
  const shape = name === "fish" ? flatFish : shapes[name], poses = catalogue.get(name);
  const { both } = packedBounds(shape.size);
  const entries = [];
  for (const { q, first } of poses) {
    console.log(name, record(q).join(), first.join());
    const entry = { q: record(q) };
    if (both) entry.L = solve(hands.left, shape, q, entries.length > 0);
    entry.R = solve(hands.right, shape, q, entries.length > 0);
    entries.push(entry);
  }
  const [first, ...other] = entries;
  result.grips[name] = { size: record(shape.size), ...first, other };
}
writeFileSync(output, JSON.stringify(result) + "\n");
