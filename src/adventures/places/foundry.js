import { plan } from "./build.js";
import { cameraObscura } from "./station.js";
import { pt } from "../measure.js";

// The press line behind the return arch. Use the same eccentric drive for
// the motion, the moment of contact and its sound, including after a pause.
export const presses = Object.freeze([-2.44, -1.22, 0, 1.22, 2.44]);
export const cycle = (time, index) => (time / 10.34 + .2 * index) % 1;
export const impact = .27, drip = 1.687;

// The shadow of the chain hoists, as a little railway. Each length is a
// capsule between two endpoints. The very same strips are drawn in the ash.
// All are on the bottom course, never on the bright steps above it.
export const bearings = {
  mouth: [-1.72, 0.22], feed: [-1.14, 0.22], latch: [-0.63, 0.22],
  cross: [0, 0.22], north: [0, -0.54], south: [0, 1.37],
  left: [-1.72, 1.33], loop: [-1.72, -0.54], return: [-1.12, -0.54],
  east: [1.65, -0.54], spill: [1.65, 0.84], tail: [1.65, 1.5],
  fork: [1.65, .494], lunch: [2.481, .494],
};
// A resonant tin at the very end of the west lane. A morsel striking
// the membrane keeps it ringing a little longer than ordinary loose ash.
export const tin = Object.freeze({ x:bearings.left[0], z:bearings.left[1], r:.119, height:.00023, seconds:3.89 });
export function rings(at) {
  return Math.abs(at.y-tin.height) < .017 && (at.x-tin.x)**2 + (at.z-tin.z)**2 <= tin.r**2;
}
export const shades = [
  // Endpoints, half-width, appears when the sun is gone, broken by.
  ["mouth", "feed", 0.19], ["feed", "latch", 0.153, false, "iris"],
  ["latch", "cross", 0.19], ["cross", "north", 0.33],
  ["cross", "south", 0.33], ["mouth", "left", 0.24],
  ["mouth", "loop", 0.22], ["loop", "return", 0.18, true],
  ["return", "north", 0.19, true, "wick"], ["north", "east", 0.22, true],
  ["east", "fork", 0.26], ["spill", "tail", 0.22, true],
  ["fork", "spill", .26], ["fork", "lunch", .165, true],
];

export function noonFoundry(seed, recovered = []) {
  const { level, box, post, pickup, control, exit, anchor, rim, roll } =
    plan("attic", seed, () => "ash", pt(0, 0.016, 2.32));
  level.bounds = rim(2.65, 2.7, "quay");
  level.memory = "sun_crumb";
  level.cooled = recovered.includes(level.memory);
  level.pitch = 0.15;

  // Brass collars and sunlit lips. Stand just outside the long shadow to
  // open the iris and see the dent stop moving before the first crossing.
  box("landing", -0.55, 0.55, 1.76, 2.7, 0, 0.016, "wood", "deck");
  box("notice", 0.122, 0.418, 1.811, 1.838, 0.016, 0.244, "none", "notice");
  exit("arch", 0, 0.016, 2.57, Math.PI);
  box("iris-stand", -0.43, -0.262, 1.817, 1.995, 0.016, 0.083, "metal", "die");
  control("iris", "shutter", -0.34, 0.115, 1.893, 0.21);

  // Two blocks of black lead split the front yard. A slit under the right
  // block and two treads on its flank make quite different ways around.
  box("west-cheek", -1.36, -0.42, 0.57, 1.22, 0, 0.63, "metal", "stamp");
  box("east-cheek", 0.42, 1.26, 0.57, 1.22, 0.127, 0.385, "metal", "stamp");
  for (const x of [0.42, 1.17]) {
    box("cheek-shoe" + x, x, x + 0.09, 0.57, 1.22, 0, 0.127, "metal", "die");
  }
  box("east-toe", 1.015, 1.26, 1.22, 1.53, 0, 0.189, "metal", "die");
  box("press-west", -1.36, -0.47, -0.253, -0.06, 0, 0.57, "metal", "stamp");
  box("press-east", 0.62, 1.26, -0.253, 0.31, 0, 0.398, "metal", "stamp");
  box("press-key", 0.985, 1.26, 0.31, 0.57, 0, 0.198, "metal", "die");
  post("main-valve", -2.296, 0.23, 0.27, 0, 1.765, "none", "stack");
  // The west press stamps a great round from the house. Even at full
  // reach both feet must be in the connected strip to lay hands on it.
  // Its moving collar stays *above* the fixed safety plate. The danger
  // is always the travelling dent, wherever the thief has lured it.
  const mill = level.mill = { x:bearings.mouth[0], z:.581, seat:.00023, guard:.357 };
  post("platen",mill.x,mill.z,.134,0,mill.seat,"ash","platen");
  post("bell",mill.x,mill.z,.158,mill.guard,1.457,"none","headstock");
  post("tin",tin.x,tin.z,tin.r,0,tin.height,"metal","platen");
  // A real way through behind the brazier. The ash chute is 17.6 cm
  // across at the collar and too low to use standing up. Both ways round
  // still have to cross the shadow at the mouth of the lunch recess.
  post("east-stack", 2.201, -0.1, 0.273, 0, 2.47, "none", "stack");
  box("ash-chute", 2.355, 2.65, -.565, .235, .138, .516, "none", "flue");
  post("far-stack", 2.17, -2.15, 0.35, 0, 1.25, "none", "stack");
  post("west-stack", -2.318, -2.31, 0.27, 0, 2.18, "none", "stack");
  box("sun-rack", 1.966, 2.65, 0.87, 1.47, 0, 0.69, "metal", "oven");

  // Up the central steps and turn right towards the pouring lip. The last
  // two risers are on the head of the crane, overlooking the cold flue.
  box("first-tread", -0.335, 0.335, -1.07, -0.783, 0, 0.165, "metal", "die");
  box("second-tread", -0.335, 0.335, -1.37, -1.07, 0, 0.33, "metal", "die");
  box("anvil", -0.67, 0.67, -2.27, -1.37, 0, 0.495, "metal", "anvil");
  // East and west elevated approaches are also ways back down with full arms.
  box("counter", -1.31, -0.67, -2.13, -1.66, 0, 0.327, "metal", "die");
  box("rail-head", -1.7, -1.31, -2.13, -1.66, 0, 0.162, "metal", "die");
  box("cooling", 0.67, 1.07, -2.165, -1.755, 0.602, 0.658, "board", "grating");
  box("high-bridge", 1.07, 1.47, -2.165, -0.92, 0.76, 0.821, "board", "grating");
  for (const z of [-2.065, -1.18]) post("stilt" + z, 1.19, z, 0.06, 0, 0.76, "metal", "bolt");
  post("bowl", 1.27, -1.761, 0.174, 0.821, 0.839, "metal", "bowl");
  box("tang", 1.235, 1.305, -2.166, -1.922, 0.822, 0.84, "metal", "die");
  for (let i = 0; i < 4; i++)
    box("spill-" + i, 1.47 + i * 0.295, 1.47 + (i + 1) * 0.295, -1.42, -0.92,
      0, (4 - i) * 0.164, "metal", "die");
  box("lunch", -1.11, -0.66, 1.22, 1.6, 0, 0.12, "wood", "deck");

  // On the next trip the old shadow is still there, but the shutter has
  // come off its hinges. Walk up the counterweights under its left edge.
  // It stops at the press, short of the second, newly dark length of floor.
  if (level.cooled) {
    box("weight-foot", -1.344, -1.048, 1.487, 1.723, 0, .29, "metal", "die");
    box("weight-top", -1.344, -1.048, 1.22, 1.487, 0, .46, "metal", "die");
    box("fallen-shutter", -1.334, -1.099, -.06, .57, .518, .57, "metal", "blade");
  } else box("standing-shutter", -1.334, -1.099, .518, .57, .57, 1.2, "none", "blade");

  // Carrying out the sun darkens a second route under the hoist. Set a
  // process lamp in the gap to cut it. A teammate may keep its cord tight.
  control("wick", "lamp", -0.427, 0.59, -1.58, 0.20);
  control("gangway", "tie", 0.47, 0.574, -1.565, 0.185);
  // Pay out the first span level with the anvil. Rise beyond its lip so
  // deploying it cannot strand a partner on either tread or the east cheek.
  level.shortcut = box("gangway", 0.391, 0.603, -1.047, 1.594, 0.625, 0.655, "cloth", "line");
  level.shortcut.active = false;
  const start = box("gangway-foot", 0.428, 0.593, -1.37, -1.047, 0.465, 0.495, "cloth", "line");
  const rise = box("gangway-lip", 0.428, 0.593, -1.047, -0.997, 0.465, 0.655, "cloth", "riser");
  for (const b of [start, rise]) Object.defineProperty(b, "active", { get: () => level.shortcut.active });
  anchor(1, 0);
  exit("slag", 2.52, 0, 1.962, -Math.PI / 2, 0.36);

  pickup("spoon", "sun_crumb", 1.27, 0.839, -1.761);
  pickup("spool", "red_thread", 0.765, 0, 0.846, 0.28);
  pickup("glass", "mirror_shard", 1.236, 0.821, -1.16, -0.19);
  pickup("wick", "wax", -0.86, 0.12, 1.495, -0.16);
  pickup("wire", "copper_wire", 0.808, 0.398, 0.051);
  pickup("scale", "silver_spoon", -0.972, 0.327, -1.886, 0.187);
  pickup("bites", "cheese", -0.883, 0.12, 1.343, -0.28);
  pickup("lunch", "loaf", 0.094, 0.495, -2.1, 0.12);
  pickup("fruit", "apple", roll() < 0.5 ? 2.306 : 2.19, 0, 0.494, -0.6);
  if (level.cooled) pickup("breakfast", "egg", -.687, .57, -.166, -.347);
  if (level.cooled && recovered.includes("tide_ring")) cameraObscura(level, box, pickup);
  pickup("round", "wheel", mill.x, mill.seat, mill.z, -.176);
  return level;
}
