import { plan } from "./build.js";
import { stages } from "./station.js";
import { pt, RATE } from "../measure.js";

// The dark, wet ribbon meanders between two dry banks. Positive distances
// are inside the damp part. The floor texture is sampled from this function.
export function brine(x, z) {
  const middle = Math.sin(2.7 * z) * 0.18 + Math.cos(4.2 * z) * 0.05;
  const ripple = 0.032 * Math.sin(x * 12 + z * 8) + 0.019 * Math.sin(z * 22 - x * 10);
  return Math.max(0.56 + 0.09 * Math.sin(3.7 * z) - Math.abs(x - middle),
    0.24 - Math.abs(z - 0.85 - 0.27 * Math.sin(x * 2.2)),
    0.34 - Math.abs(z + 0.97 - 0.23 * Math.cos(x * 1.8))) + ripple;
}

// The little ring holds water in a pair of channels. Removing it lets the
// brine run out from the altar to the capstan and then under the west band.
// The iron bed stays put. Only the material touching a sole changes.
export function waterline(g) {
  if (g.level.drum.open) return 3;
  return g.changed ? Math.min(3, .54 * (g.tick - g.changedAt) / RATE - .26) : -1;
}

function washway(level, box) {
  const west = box("ebb-west", -1.775, -.47, -1.796, -1.6, 0, .012, "brine", "pool");
  const bend = box("ebb-bend", -1.568, -1.372, -1.6, -.718, 0, .012, "brine", "pool");
  // Signed distance along the course, in metres. Feed this same linear
  // measurement to the water shader and to each of the surface probes.
  west.flow = [-1, 0, west.max[0]];
  bend.flow = [0, 1, west.max[0] - (bend.min[0] + bend.max[0]) / 2 - bend.min[2]];
  level.pools = [west, bend];
}

// A broken cable drum lying half in the tide. Both ends are stopped until
// the little ring has come home. Each vertical slice follows the outside
// and the bore. Measure from the outer edge of the foot for head clearance.
function cableDrum(level, box, open) {
  const x = 2.172, z = .864, y = -.042, radius = .315, bore = .19, half = .432;
  level.drum = { x, y, z, radius, bore, half, open };
  const count = 24, height = (r, u) => Math.max(0, y + Math.sqrt(Math.max(0, r * r - u * u)));
  for (let i = 0; i < count; i++) {
    const a = radius * i / count, b = radius * (i + 1) / count;
    const low = open ? height(bore, b) : 0, high = height(radius, a);
    for (const side of [-1, 1]) {
      const u = x + side * a, v = x + side * b;
      box("relay" + side + "." + i, Math.min(u, v), Math.max(u, v), z - half, z + half, low, high, "none", "drum");
    }
  }
}

export function standingSea(seed, recovered = []) {
  const floor = (x, z) => brine(x, z) > 0 ? "brine" : "crust";
  const { level, box, post, pickup, control, exit, anchor, rim, roll } = plan("cellar", seed, floor, pt(0, 0.016, 2.35));
  level.bounds = rim(2.65, 2.7, "breakwater");
  level.memory = "tide_ring";
  level.pitch = 0.108;

  // A warm bit of the burrow carried out here. A rail interrupts a trail at
  // any weight. The broken middle rail leaves a conspicuous choice of paths.
  box("landing", -0.46, 0.46, 1.79, 2.7, 0, 0.016, "wood", "deck");
  box("notice", -0.45, -0.154, 1.811, 1.838, 0.016, 0.244, "none", "notice");
  exit("arch", 0, 0.016, 2.57, Math.PI);
  box("rail-west", -2.65, -0.34, 0.075, 0.24, 0, 0.018, "rail");
  box("rail-east", 0.34, 2.65, 0.075, 0.24, 0, 0.018, "rail");
  box("rail-foot", -2.24, -2.07, 0.24, 2.7, 0, 0.018, "rail");
  box("rail-head", 0.84, 1.02, -2.7, -1.17, 0, 0.018, "rail");
  box("rail-knee", 0.54, 1.02, -1.17, -1.02, 0, 0.018, "rail");

  // Half-buried rings. The open middle is really open, including above him.
  // He climbs two lips of salt to reach the ring at his own scale.
  box("altar-step", -0.21, 0.21, -1.42, -1.09, 0, 0.162, "crust", "ledge");
  box("altar", -0.47, 0.47, -2.08, -1.42, 0, 0.326, "stone", "cutSalt");
  level.hoops = [
    { name: "vow", x: 0, y: 0.47, z: -1.88, radius: 0.63, band: 0.067, depth: 0.11 },
    { name: "ebb", x: -1.61, y: 0.2, z: -1.33, radius: 0.54, band: 0.053, depth: 0.09 },
  ];
  for (const h of level.hoops) {
    // The lower portions are clipped by the salt. Short chords follow the
    // curve closely enough to leave no doorway through either side.
    const count = 48;
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count, b = a + Math.PI * 2 / count;
      const x = h.x + h.radius * Math.cos(a), y = h.y + h.radius * Math.sin(a);
      const X = h.x + h.radius * Math.cos(b), Y = h.y + h.radius * Math.sin(b);
      if (Math.max(y, Y) + h.band / 2 <= 0) continue;
      const r = h.band * 0.46, d = h.depth / 2;
      box(h.name + i, Math.min(x, X) - r, Math.max(x, X) + r, h.z - d, h.z + d,
        Math.min(y, Y) - r, Math.max(y, Y) + r, "none", "arc");
    }
  }

  // A crawlspace under the overturned boat, then a second way out through
  // the alphabet of telegraph wires. The top and every foot are solid.
  box("keel", -1.75, -0.93, -0.69, -0.1, 0.127, 0.255, "wood", "hull");
  for (const x of [-1.745, -1.02]) for (const z of [-0.68, -0.2])
    box("block" + x + z, x, x + 0.085, z, z + 0.086, 0, 0.127, "wood");
  box("salvage", -2.035, -1.75, -0.657, -0.297, 0, 0.122, "wood", "deck");
  box("flotsam", -0.85, -0.47, 0.36, 0.72, 0, 0.128, "wood", "deck");
  box("letterbox", 0.29, 0.74, -0.56, -0.16, 0, 0.142, "wood", "deck");

  // The long walk back is clear of salt, but over half a metre up.
  box("first-tread", 1.29, 1.71, -1.8, -1.51, 0, 0.16, "stone", "cutSalt");
  box("second-tread", 1.29, 1.71, -1.51, -1.22, 0, 0.32, "wood", "deck");
  box("pier", 1.29, 1.71, -1.22, 1.03, 0.415, 0.48, "board", "deck");
  for (const x of [1.31, 1.62]) for (const z of [-1.2, 0.86])
    post("leg" + x + z, x + 0.03, z, 0.045, 0, 0.415, "wood", "pile");
  box("pier-end", 1.29, 1.71, 1.03, 1.31, 0, 0.32, "wood", "deck");
  box("pier-foot", 1.29, 1.71, 1.31, 1.59, 0, 0.16, "stone", "cutSalt");

  post("west-mast", -1.45, 1.29, 0.25, 0, 1.63, "none", "porcelain");
  post("east-mast", 2.12, -0.32, 0.24, 0, 1.18, "none", "porcelain");
  post("west-stump", -2.36, -1.99, 0.19, 0, 0.77, "none", "porcelain");
  post("mooring", 0.96, 1.94, 0.17, 0, 0.43, "wood", "pile");
  box("capstan", -1.95, -1.46, -2.4, -2.03, 0, 0.13, "wood", "deck");
  washway(level, box);
  cableDrum(level, box, recovered.includes(level.memory));

  // Turn the sluice beside the altar to wash prints away. A spool adds a
  // taut path over the fen all the way to the unbroken part of the rail.
  control("sluice", "wash", 0.346, 0.402, -1.623);
  control("gangway", "tie", -0.35, 0.401, -1.62);
  // Clear the full body of a partner balanced on the first step, heel out.
  level.shortcut = box("gangway", -0.484, -0.309, -1.42, 0.216, 0.296, 0.326, "cloth", "line");
  level.shortcut.active = false;
  anchor(-1, 0.018);
  exit("west", -2.16, 0.018, 2.57, Math.PI, 0.31);

  // Each slot has one identity across the whole run. Variations never move
  // the actual trail or bury the clue. Names for hands are assigned in sack.js.
  pickup("eye", "tide_ring", 0, 0.326, -1.608, -0.24);
  pickup("lock", "brass_key", 0.473, 0.142, -0.306, 0.37);
  pickup("coil", "copper_wire", -1.18, 0, 1.04, -0.32);
  pickup("stem", "wax", 0.307, 0.016, 2.038);
  pickup("keel", "red_thread", -1.34, 0, -0.365, 0.42);
  pickup("keepsake", "silver_spoon", -1.688, 0.13, -2.19, -0.4);
  pickup("bread", "crust", -0.645, 0.128, 0.521, 0.2);
  pickup("lunch", "loaf", -1.28, 0.255, -0.36, 0.2);
  pickup("fruit", "pear", 1.47, 0.48, roll() < 0.5 ? -0.78 : 0.58, -0.26);
  if (level.drum.open) pickup("silvering", "mirror_shard", level.drum.x, 0, 0.707, -0.48);
  if (level.drum.open && recovered.includes("sun_crumb")) stages(level, box, pickup);
  return level;
}
