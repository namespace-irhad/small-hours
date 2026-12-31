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
    // The stem is solid, but the handle at its top must be reachable. A
    // spool feeds the crossing and leaves just its plate after use.
    let base = 0;
    for (const b of boxes) {
      if (b.active && b.max[1] < y && x >= b.min[0] && x <= b.max[0] &&
          z >= b.min[2] && z <= b.max[2] && (!b.radius || Math.hypot(b.x - x, b.z - z) <= b.radius))
        base = Math.max(base, b.max[1]);
    }
    controls.push({ name, action, ...pt(x, y, z), range, base });
    const stem = post(name + "-stem", x, z, action === "lamp" ? 0.031 : 0.022, base, y - 0.005, "none", "mount");
    if (action === "tie") Object.defineProperty(stem, "active", { get: () => !level.shortcut?.active });
  }
  function exit(name, x, y, z, yaw, width = 0.38) {
    exits.push({ name, ...pt(x, y, z), yaw, width });
  }
  function anchor(side, foot) {
    const { min, max } = level.shortcut;
    const x = (side < 0 ? min[0] : max[0]) + side * 0.028, z = max[2] - 0.045;
    post("tie-post", x, z, 0.019, foot, max[1] + 0.039, "none", "anchor");
    // The crossbar is the landing. Keep the webbing flush underfoot even
    // for a second thief already balanced here when the line pays out.
    box("crossbar", Math.min(min[0], x), Math.max(max[0], x), z - 0.026, z + 0.026,
      min[1] - 0.037, max[1], "metal", "bar");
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
  return { level, box, post, pickup, control, exit, anchor, rim, roll };
}
