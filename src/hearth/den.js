// The drawer behind the sleeping nook. Metres, +Y up and -Z forwards.
// Only the room between heists uses this little level floor. No night advances.
import { THIEF } from "../layout.js";
import { FINDS } from "./catalog.js";

export const FLOOR = { left: -0.11, right: 1.69, front: 3.22, back: 4.75 };
export const STATIONS = {
  cellar: [0.545, 0.167, 3.533],
  house: [0.79, 0.187, 3.523],
  attic: [1.035, 0.167, 3.533],
  winder: [1.188, 0.119, 3.582],
  hatch: [1.602, 0.18, 3.878],
  drawer: [1.455, 0.089, 4.192],
  line: [0.041, 0.175, 3.886],
  lens: [0.792, 0.129, 4.495],
  chart: [1.246, 0.202, 4.625],
  plan: [1.572, 0.268, 4.678],
  bed: [0.196, 0.105, 4.473],
  ferry: [0.139, 0.238, 3.363],
};

// Tops, aprons and legs follow these footprints in the model.
export const FURNITURE = {
  map: [0.355, 1.225, 3.22, 3.593],
  hatch: [1.502, 1.69, 3.57, 4.06],
  drawer: [1.341, 1.69, 4.035, 4.402],
  line: [-0.11, 0.09, 3.632, 4.103],
  lens: [0.616, 0.967, 4.399, 4.75],
  chart: [1.033, 1.534, 4.526, 4.75],
  bed: [-0.11, 0.421, 4.365, 4.75],
  nightstand: [0.436, 0.558, 4.463, 4.59],
  sill: [-0.11, 0.053, 4.103, 4.305],
  ferry: [-0.067, 0.305, 3.22, 3.407],
  grain: [-0.015, 0.116, 3.441, 3.554],
  books: [1.237, 1.468, 3.258, 3.464],
};
const solids = Object.values(FURNITURE), radius = THIEF.radius;
// Only the material underfoot and whether the load pressed hard enough
// to leave a deep trace are visible in the den. No list of private finds.
export function shoeDust(slip, step) {
  if (slip.result !== "home") return;
  const grams = slip.goods.reduce((g, name) => g + FINDS[name].grams, 0);
  return { id: slip.id, deep: grams >= 24 || slip.food > 0, step };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const inside = (x, z) => x >= FLOOR.left + radius && x <= FLOOR.right - radius &&
  z >= FLOOR.front + radius && z <= FLOOR.back - radius && !solids.some(([l, r, f, b]) =>
    x > l - radius && x < r + radius && z > f - radius && z < b + radius);

export function spawn(id = "a") {
  return {
    x: id === "a" ? 0.79 : 0.97, y: 0, z: id === "a" ? 3.965 : 4.032,
    yaw: id === "a" ? 0 : 0.34, pitch: 0, vx: 0, vy: 0, vz: 0, speed: 0, low: 0,
    foot: 1, stride: 0, still: 1, grounded: true,
  };
}

// Keep the same stride and input convention as game.blood so the existing rig
// can use its regular movement API. The safe floor is padded with cloth.
export function walkDen(p, dt, input) {
  p.yaw = input.yaw;
  p.pitch = input.pitch;
  p.low += ((input.low ? 1 : 0) - p.low) * (1 - Math.exp(-dt * 8));
  const speed = (input.run ? 0.62 : 0.21) * (1 - 0.45 * p.low) / Math.max(1, Math.hypot(input.x, input.z));
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), k = 1 - Math.exp(-dt * (input.run ? 8 : 12));
  p.vx += (speed * (input.x * c + input.z * s) - p.vx) * k;
  p.vz += (speed * (input.z * c - input.x * s) - p.vz) * k;
  const nextX = p.x + p.vx * dt, nextZ = p.z + p.vz * dt;
  if (inside(nextX, p.z)) p.x = nextX;
  else p.vx = 0;
  if (inside(p.x, nextZ)) p.z = nextZ;
  else p.vz = 0;
  const v = Math.hypot(p.vx, p.vz);
  p.speed += (v - p.speed) * Math.min(1, dt * 14);
  p.still = p.speed < 0.03 ? p.still + dt : 0;
  p.stride += v * dt;
  if (p.stride < (input.run ? 0.15 : 0.085 - 0.03 * p.low)) return false;
  p.foot *= -1;
  p.stride = 0;
  return true;
}

export function renderBody(game, pose) {
  for (const k of ["x", "y", "z", "yaw", "pitch", "vx", "vy", "vz", "speed", "foot", "grounded", "still"]) game.player[k] = pose[k];
  game.stride = pose.stride;
  game.body.low = pose.low;
}

// Focus a small object by looking toward it. A broader cone up close means
// children of the same desk remain selectable by looking along its edge.
export function focus(p, yaw = p.yaw, pitch = p.pitch) {
  let selected = null, best = Infinity;
  for (const [id, [x, y, z]] of Object.entries(STATIONS)) {
    const dx = x - p.x, dz = z - p.z, distance = Math.hypot(dx, dz);
    if (distance > 0.68) continue;
    const horizontal = (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / Math.max(0.0001, distance);
    const vertical = Math.atan2(y - (THIEF.eye - 0.068 * p.low), distance);
    const error = 1 - horizontal + 0.38 * (1 - Math.cos(vertical - pitch));
    // The spool is only 46 mm wide, right beside the foundry pin.
    if (id === "winder" && error > 0.007 + 0.035 * Math.max(0, 1 - distance / 0.34)) continue;
    if (error > 0.115 + 0.12 * Math.max(0, 1 - distance / 0.25)) continue;
    if (error + 0.025 * distance < best) {
      best = error + 0.025 * distance;
      selected = id;
    }
  }
  return selected;
}
