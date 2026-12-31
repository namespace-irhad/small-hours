// The whole house in numbers. Same axes and scale as src/layout.js: metres at the
// monster's scale, x right, y up, floor at 0. The kitchen comes from src/layout.js,
// everything else is here. The rules collide with these boxes, the rooms are built on
// them, so a model may be rounder than its box but its top has to be where the box says.
import * as K from "./kitchen.js";
export * from "./kitchen.js";

// ---- Rooms, doorways and wall ways: the free space. All else is wall (see WALLS). ----
// name, [x], [z], how high, what the floor sounds like. way: only for the thief.
const free = (name, x, z, height, floor = "stone", way = false) => ({ name, x, z, height, floor, way });
export const AREAS = [
  free("kitchen", K.ROOM.x, K.ROOM.z, 2.7, "stone"),
  free("fireplace", K.FIREPLACE.x, [-2.4, -1.9], 1.0, "stone"),
  free("hall", [-3.7, -2.3], [-4, 4], 2.7, "wood"),
  free("pantry", [-6.1, -3.9], [1.4, 3.8], 2.4, "stone"),
  free("bedroom", [-7.1, -3.9], [-3.8, 0.6], 2.7, "wood"),
  free("kitchen-door", [-2.3, -2.1], [1.0, 1.8], 2.15, "stone"),
  free("pantry-door", [-3.9, -3.7], [2.2, 2.9], 2.05, "wood"),
  free("bedroom-door", [-3.9, -3.7], [-1.6, -0.8], 2.15, "wood"),
  // Way 1: kitchen hole, home, along the front wall, crack in the hall skirting.
  free("hole", [1.25, 1.45], [1.9, 2.45], 0.24, "stone", true),
  free("front-way", [-2.1, 1.45], [2.2, 2.4], 0.24, "cloth", true),
  free("home", [0.35, 1.05], [2.4, 2.95], 0.42, "cloth", true),
  free("beam-gap-1", [-0.55, 0.05], [2.2, 2.4], 0.38, "cloth", true),
  free("beam-gap-2", [-1.55, -0.95], [2.2, 2.4], 0.38, "cloth", true),
  free("front-way-end", [-2.1, -1.9], [2.2, 3.3], 0.24, "cloth", true),
  free("hall-crack", [-2.3, -2.1], [3.1, 3.3], 0.24, "stone", true),
  // Way 2: hall, then a fork to the bedroom and to the pantry.
  free("middle-hole", [-3.9, -3.7], [0.85, 1.05], 0.24, "stone", true),
  free("middle-way", [-5.1, -3.9], [0.85, 1.05], 0.24, "cloth", true),
  free("beam-gap-3", [-4.7, -4.1], [0.85, 1.05], 0.38, "cloth", true),
  free("bedroom-hole", [-5.1, -4.9], [0.6, 0.85], 0.24, "cloth", true),
  free("pantry-hole", [-5.1, -4.9], [1.05, 1.4], 0.24, "cloth", true),
];
// His home: in here everything he carries is safe.
export const HOME = { x: [0.35, 1.05], z: [2.4, 2.95] };
export const START = { x: 0.7, y: 0, z: 2.62 };

// ---- Light. A lamp on a bracket beside the kitchen door, and the moon in the bedroom. ----
export const LAMP = { x: -2.42, y: 1.75, z: 1.95 };
// The bedroom window is in the wall x = -7.1; moon2 is the way its light travels. The
// patch it makes lies on the floor between the door and the bed.
export const WINDOW2 = { z: [-2.0, -1.3], y: [1.0, 2.1] };
export const MOON2 = { x: 0.72, y: -0.66, z: 0.25 };

const box = (name, min, max, surface = "wood", loose = false) => ({ name, min, max, surface, loose });
const legs = (name, [x0, x1], [z0, z1], top, w = 0.06) => [[x0, z0], [x1 - w, z0], [x0, z1 - w], [x1 - w, z1 - w]]
  .map(([x, z], i) => box(`${name}-leg-${"abcd"[i]}`, [x, 0, z], [x + w, top, z + w]));

// ---- Kitchen: the door into the hall. ----
// Hinge at x -2.3, z 1.8. The leaf (0.78 long, 0.05 thick) stands 48 degrees open into
// the hall and throws the lamp's shadow over the crossing to way 2. Its lower corner at
// the hinge has rotted away: 0.26 wide, 0.26 high, the thief goes through there.
export const DOOR = { hinge: { x: -2.3, z: 1.8 }, open: 48, length: 0.78, thick: 0.05, height: 2.1, rot: { along: 0.29, height: 0.26 } };
function leaf() {
  const n = 9, a = (DOOR.open * Math.PI) / 180, s = -Math.sin(a), c = -Math.cos(a), r = (v) => +v.toFixed(4);
  return Array.from({ length: n }, (_, i) => {
    const u = (i * DOOR.length) / n, v = ((i + 1) * DOOR.length) / n, h = DOOR.hinge, t = DOOR.thick / 2;
    return box(`door-${i}`, [r(h.x + s * v), v <= DOOR.rot.along ? DOOR.rot.height : 0.01, r(h.z + c * v - t)], [r(h.x + s * u), DOOR.height, r(h.z + c * u + t)]);
  });
}

export const HALL = [
  ...leaf(),
  // Settle on the kitchen side, hollow below. One goes along the wall underneath it.
  box("settle-seat", [-2.62, 0.41, 2.1], [-2.3, 0.45, 2.9], "board"),
  box("settle-back", [-2.34, 0.45, 2.1], [-2.3, 1.05, 2.9]),
  box("settle-arm", [-2.62, 0.45, 2.86], [-2.42, 0.8, 2.9]),
  ...legs("settle", [-2.62, -2.36], [2.1, 2.9], 0.41, 0.045),
  // Up to it, fast, in the lamplight: a shoe, a bundle.
  box("shoe", [-2.78, 0, 2.2], [-2.62, 0.13, 2.42], "cloth"),
  box("bundle", [-2.78, 0, 2.42], [-2.62, 0.3, 2.64], "cloth"),
  // Slow, behind the arm: two low boxes next to the crack.
  box("box-low", [-2.64, 0, 2.9], [-2.5, 0.15, 3.07]),
  box("box-high", [-2.5, 0, 2.9], [-2.3, 0.31, 3.07]),
  // Cover along the way south.
  box("wood-box", [-3.7, 0, 0.1], [-3.42, 0.4, 0.7]),
  box("cupboard", [-2.6, 0.25, -2.3], [-2.3, 1.7, -0.9]),
  ...legs("cupboard", [-2.6, -2.3], [-2.3, -0.9], 0.25, 0.05),
  box("hall-barrel", [-2.75, 0, 3.5], [-2.3, 0.75, 3.95]),
  box("hall-crate", [-3.7, 0, -3.0], [-3.35, 0.5, -2.4]),
];
// Shut for now. Flush with the boards, nothing to bump into.
export const TRAPDOOR = { x: [-3.4, -2.6], z: [-3.85, -3.1] };
export const FRONT_DOOR = { x: [-3.45, -2.55], z: 4.0, height: 2.1 };

// ---- Pantry. ----
// A rack on the far wall whose boards get shorter toward the top, so that each one leaves
// a step free at the hole side. Fast way up: the steps, in the light from the door.
const RACK = { x: [-6.1, -5.72], z1: 3.8 };
const board = (name, y, z0) => box(name, [RACK.x[0], y - 0.03, z0], [RACK.x[1], y, RACK.z1], "board");
export const STEPS = { x: [-4.93, -5.72], z: [3.0, 3.3], count: 7, rise: 0.2 };
export const PANTRY = [
  box("shelf-1", [-6.1, 0.37, 1.93], [-5.72, 0.4, 3.8], "board"),
  board("shelf-2", 0.8, 2.25),
  board("shelf-3", 1.2, 2.55),
  board("shelf-4", 1.6, 2.85),
  // Slow way up, in the dark corner by the hole.
  box("sack-small", [-5.6, 0, 1.4], [-5.3, 0.2, 1.75], "cloth"),
  box("sack-big", [-6.1, 0, 1.4], [-5.6, 0.39, 1.93], "cloth"),
  box("crock-1", [-6.1, 0.4, 2.05], [-5.86, 0.6, 2.25], "stone"),
  box("crock-2", [-6.1, 0.8, 2.35], [-5.86, 1.0, 2.55], "stone"),
  box("crock-3", [-6.1, 1.2, 2.65], [-5.86, 1.4, 2.85], "stone"),
  // Bunches of herbs from the ceiling. Nobody stands on them, they shade the upper steps.
  box("herbs-1", [-5.62, 0.95, 2.3], [-5.5, 2.4, 2.62], "cloth"),
  box("herbs-2", [-5.62, 1.05, 2.62], [-5.5, 2.4, 2.9], "cloth"),
  // The steps: seven treads going up to the top shelf.
  ...Array.from({ length: STEPS.count }, (_, i) => {
    const w = (STEPS.x[1] - STEPS.x[0]) / STEPS.count, y = STEPS.rise * (i + 1);
    return box(`step-${i + 1}`, [+(STEPS.x[0] + w * (i + 1)).toFixed(4), y - 0.03, STEPS.z[0]], [+(STEPS.x[0] + w * i).toFixed(4), y, STEPS.z[1]], "board");
  }),
  // Clutter for cover.
  box("pantry-barrel", [-4.5, 0, 3.25], [-3.95, 0.72, 3.8]),
  box("pantry-crate", [-4.6, 0, 1.4], [-4.2, 0.34, 1.75]),
];

// ---- Bedroom. ----
export const BEDROOM = [
  // Bed along the back wall, head under the window side. One walks upright below it.
  box("bed", [-7.1, 0.27, -3.8], [-4.98, 0.56, -2.7], "cloth"),
  box("bed-foot", [-4.98, 0, -3.8], [-4.92, 0.66, -2.7]),
  ...legs("bed", [-7.1, -5.1], [-3.8, -2.7], 0.27, 0.08).filter((_, i) => i % 2 === 0),
  box("pillow", [-7.08, 0.56, -3.6], [-6.68, 0.68, -2.95], "cloth"),
  // The striped blanket hangs to the floor (next/bedroom). By its folds he gets up in one
  // go, slowly and without a sound: grip.
  { ...box("blanket-fall", [-6.5, 0, -2.7], [-5.6, 0.56, -2.56], "cloth"), grip: true },
  // The chair behind the door. Its legs stand a little wider than the seat.
  box("chair-seat", [-4.4, 0.46, -0.62], [-3.96, 0.5, -0.16], "board"),
  box("chair-back", [-4.02, 0.5, -0.62], [-3.96, 1.37, -0.16], "board"),
  ...legs("chair", [-4.43, -3.93], [-0.65, -0.13], 0.46, 0.06),
  // Fast way up, by the moonlight: boot, box, trunk, over the foot of the bed.
  box("trunk", [-4.92, 0, -3.8], [-4.45, 0.52, -2.8]),
  box("low-box", [-4.86, 0, -2.8], [-4.56, 0.36, -2.6]),
  box("boot", [-4.86, 0, -2.6], [-4.66, 0.19, -2.38], "cloth"),
  // Slow way, along the walls: under the wardrobe, under the table, up below the window.
  box("wardrobe", [-6.7, 0.25, 0.1], [-5.35, 2.0, 0.6]),
  ...legs("wardrobe", [-6.7, -5.35], [0.1, 0.6], 0.25, 0.06),
  box("side-table", [-7.1, 0.46, -1.4], [-6.72, 0.5, -0.4], "board"),
  ...legs("side-table", [-7.1, -6.72], [-1.4, -0.4], 0.46, 0.05).slice(1),
  box("linen", [-6.85, 0, -1.72], [-6.6, 0.17, -1.44], "cloth"),
  box("basket-2", [-7.1, 0, -1.75], [-6.85, 0.34, -1.4], "cloth"),
  box("wash-box", [-7.1, 0, -2.2], [-6.8, 0.5, -1.75]),
  box("night-stand", [-7.1, 0, -2.7], [-6.7, 0.64, -2.2]),
];

// The embers: too hot to climb on.
export const EMBERS = box("embers", [-0.35, 0, -2.4], [0.95, 0.2, -2.02], "none");
// Beams across the ways, a hand's climb each. The ham does not go over them.
export const BEAMS = [
  box("beam-1", [-0.3, 0, 2.2], [-0.2, 0.12, 2.4]),
  box("beam-2", [-1.3, 0, 2.2], [-1.2, 0.12, 2.4]),
  box("beam-3", [-4.45, 0, 0.85], [-4.35, 0.12, 1.05]),
];
export const KITCHEN = K.BOXES;
export const BOXES = [...KITCHEN, ...HALL, ...PANTRY, ...BEDROOM, ...BEAMS, EMBERS];

// Flat things that change the sound of a step: circles, and long rugs.
export const PATCHES = [
  ...K.PATCHES,
  { name: "bed-hide", x: -5.55, z: -1.9, r: 0.55, surface: "fur" },
  { name: "onion-skins", x: -5.1, z: 2.55, r: 0.28, surface: "straw" },
];
export const RUGS = [{ name: "hall-runner", x: [-3.25, -2.75], z: [-2.9, 0.6], surface: "cloth" }];

// at = centre of the underside, size = box as it lies or hangs. hangs: from a string.
export const FOOD = [
  ...K.FOOD,
  { name: "apple", at: [-2.46, 0.45, 2.72], size: [0.08, 0.07, 0.08], weight: 0.12, feeds: 2 },
  { name: "wheel", at: [-5.9, 0.8, 3.3], size: [0.18, 0.09, 0.18], weight: 0.6, feeds: 7 },
  { name: "honeycomb", at: [-5.88, 1.2, 3.45], size: [0.12, 0.05, 0.09], weight: 0.2, feeds: 6 },
  { name: "fish", at: [-5.44, 1.02, 2.92], size: [0.06, 0.26, 0.04], weight: 0.25, feeds: 4, hangs: true },
  { name: "sausage", at: [-5.65, 1.68, 3.55], size: [0.06, 0.32, 0.06], weight: 0.45, feeds: 9, hangs: true },
  { name: "pie", at: [-6.84, 0.64, -2.42], size: [0.16, 0.06, 0.13], weight: 0.35, feeds: 5 },
  { name: "pear", at: [-6.92, 0.5, -0.75], size: [0.07, 0.1, 0.07], weight: 0.12, feeds: 2 },
];

// Where the walker can go: free of furniture for a body 0.44 wide. It turns at each end.
export const WALKER = {
  radius: 0.22, height: 2.0,
  bedside: [-5.7, -2.3], bedroom: [-4.5, -1.2], bedroomDoor: [-3.8, -1.2], hall: [-3.05, -1.2],
  hallMiddle: [-3.1, 0.4], kitchenDoor: [-3.2, 0.95], hallNorth: [-3.3, 2.55], pantryDoor: [-3.8, 2.55], pantry: [-4.7, 2.6],
};

// ---- Walls: all that is not free, as boxes. ----
export const TOP = 2.9;
export const WALLS = (() => {
  const cuts = (side, more) => [...new Set([...AREAS.flatMap((a) => a[side]), ...more])].sort((a, b) => a - b);
  const xs = cuts("x", [-7.4, 2.4]), zs = cuts("z", [-4.3, 4.3]), used = new Set(), out = [];
  const high = (i, j) => {
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
    return Math.max(0, ...AREAS.filter((a) => x > a.x[0] && x < a.x[1] && z > a.z[0] && z < a.z[1]).map((a) => a.height));
  };
  const open = (i, j, h) => i < xs.length - 1 && j < zs.length - 1 && !used.has(i + "," + j) && high(i, j) === h;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    if (used.has(i + "," + j)) continue;
    const h = high(i, j);
    let a = i + 1, b = j + 1;
    while (open(a, j, h)) a++;
    while (b < zs.length - 1 && Array.from({ length: a - i }, (_, k) => open(i + k, b, h)).every(Boolean)) b++;
    for (let q = j; q < b; q++) for (let p = i; p < a; p++) used.add(p + "," + q);
    out.push(box(h ? "above" : "wall", [xs[i], h, zs[j]], [xs[a], TOP, zs[b]], "stone"));
  }
  return out;
})();
