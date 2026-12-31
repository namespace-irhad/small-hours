import { pt, random } from "../measure.js";

// One set of dimensions for the picture, the feet, the hands and the AI.
// Coordinates are intervals in X, Z, then bottom and top, in metres.
export function plan(id, seed, floor, start) {
  const boxes = [], pickups = [], controls = [], exits = [], roll = random(seed);
  function box(name, x0, x1, z0, z1, y0, y1, surface, kind = surface) {
    const solid = { name, min: [x0, y0, z0], max: [x1, y1, z1], surface, kind, active: true };
    boxes.push(solid);
    return solid;
  }
  function post(name, x, z, radius, y0, y1, surface, kind) {
    const solid = box(name, x - radius, x + radius, z - radius, z + radius, y0, y1, surface, kind);
    Object.assign(solid, { x, z, radius });
    return solid;
  }
  function pickup(slot, cargo, x, y, z, turn = 0) {
    pickups.push({ slot, cargo, ...pt(x, y, z), turn });
  }
  function control(name, action, x, y, z, range = 0.17) {
    controls.push({ name, action, ...pt(x, y, z), range });
  }
  function exit(name, x, y, z, yaw, width = 0.38) {
    exits.push({ name, ...pt(x, y, z), yaw, width });
  }
  // The walls are always solid. The little return arches stand on their inner
  // face. Press E inside the arch to go back through it.
  function rim(x, z, kind) {
    box("rim-west", -x - 0.2, -x, -z, z, -0.14, 0.45, "none", kind);
    box("rim-east", x, x + 0.2, -z, z, -0.14, 0.45, "none", kind);
    box("rim-north", -x - 0.2, x + 0.2, -z - 0.2, -z, -0.14, 0.45, "none", kind);
    box("rim-south", -x - 0.2, x + 0.2, z, z + 0.2, -0.14, 0.45, "none", kind);
    return { x, z };
  }
  const level = { id, seed, start, boxes, pickups, controls, exits, floor };
  return { level, box, post, pickup, control, exit, rim, roll };
}
