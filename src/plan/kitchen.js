// Where everything stands. Metres at the monster's scale: his kitchen has the
// size of a real one and the player is 20 cm tall. x right, y up, z toward the
// wall with the hole. The rules collide with these boxes, the room is built on them.
export const ROOM = { x: [-2.1, 2.1], z: [-1.9, 1.9], height: 2.7 };

// The thief.
export const THIEF = { radius: 0.045, height: 0.2, eye: 0.172, climb: 0.21 };

// The way home: an arch gnawed through the foot of the front wall (z = 1.9).
export const HOLE = { x: 1.35, z: 1.9, width: 0.2, height: 0.24, depth: 0.55 };

export const FIRE = { x: 0.3, y: 0.24, z: -2.08 };
// Opening in the back wall (z = -1.9), and the window the moon comes through, in
// the right wall (x = 2.1). moon is the direction its light travels.
export const FIREPLACE = { x: [-0.35, 0.95], height: 1.0, depth: 0.5 };
export const WINDOW = { z: [0.1, 0.75], y: [1.35, 2.1] };
export const MOON = { x: -0.72, y: -0.66, z: 0.2 };

// He sits on a block of oak, back to the hole, and faces the fire (-z).
export const SEAT = { x: 0.3, y: 0.52, z: -0.3 };

// name, [min], [max], what it sounds like to step on it.
const box = (name, min, max, surface = "wood", loose = false) => ({ name, min, max, surface, loose });
export const BOXES = [
  box("tabletop", [-1.62, 0.75, -1.1], [-0.7, 0.82, 0.58], "board"),
  box("leg-a", [-1.56, 0, -1.04], [-1.46, 0.75, -0.94]),
  box("leg-b", [-0.86, 0, -1.04], [-0.76, 0.75, -0.94]),
  box("leg-c", [-1.56, 0, 0.42], [-1.46, 0.75, 0.52]),
  box("leg-d", [-0.86, 0, 0.42], [-0.76, 0.75, 0.52]),
  // The way up: log, sack, bench, a small chest on the bench, table.
  box("bench-top", [-1.72, 0.4, 0.66], [-0.72, 0.45, 0.96], "board"),
  box("bench-leg-a", [-1.66, 0, 0.69], [-1.58, 0.4, 0.93]),
  box("bench-leg-b", [-0.86, 0, 0.69], [-0.78, 0.4, 0.93]),
  box("chest", [-1.56, 0.45, 0.67], [-1.28, 0.63, 0.88]),
  box("sack", [-0.7, 0, 0.64], [-0.38, 0.28, 0.98], "cloth"),
  box("log", [-0.36, 0, 0.6], [-0.2, 0.13, 1.02], "wood"),
  box("seat", [0.02, 0, -0.56], [0.58, 0.52, -0.04]),
  box("feet", [0.0, 0, -1.02], [0.6, 0.12, -0.6], "cloth"),
  box("hearth", [-0.6, 0, -1.9], [1.2, 0.05, -1.45], "stone"),
  // Clutter that makes shade and cover.
  box("barrel", [1.45, 0, -0.75], [1.95, 0.72, -0.25]),
  box("basket", [0.95, 0, 0.35], [1.27, 0.24, 0.67], "cloth"),
  box("firewood", [1.3, 0, -1.85], [2.05, 0.42, -1.35]),
];
// Flat things on the floor that change the sound of a step. Circles.
export const PATCHES = [
  { name: "hide", x: 0.25, z: 0.62, r: 0.42, surface: "fur" },
  { name: "bones", x: 0.62, z: 1.2, r: 0.2, surface: "bones" },
  { name: "straw", x: -0.75, z: 1.4, r: 0.3, surface: "straw" },
];

// What lies on the table. at = centre of its underside. size = box around it as
// it lies. weight 0..1. Bone end of the ham points to +x.
export const FOOD = [
  { name: "crust", at: [-1.3, 0.82, 0.42], size: [0.07, 0.04, 0.05], weight: 0.06, feeds: 1 },
  { name: "crust2", at: [-0.8, 0.82, 0.3], size: [0.06, 0.035, 0.05], weight: 0.06, feeds: 1 },
  { name: "cheese", at: [-0.92, 0.82, 0.08], size: [0.13, 0.08, 0.1], weight: 0.3, feeds: 3 },
  { name: "loaf", at: [-1.28, 0.82, -0.12], size: [0.2, 0.1, 0.13], weight: 0.5, feeds: 5 },
  { name: "ham", at: [-1.0, 0.82, -0.5], size: [0.34, 0.14, 0.17], weight: 1, feeds: 10 },
];
// A stub of candle was left burning on the table. The fire is too low to reach the top.
export const CANDLE = { x: -1.42, y: 1.05, z: -0.62 };
// Set dressing on the table that the thief cannot walk through.
export const TABLE_THINGS = [
  { name: "candle", at: [-1.42, 0.82, -0.62], size: [0.09, 0.2, 0.09] },
  { name: "bowl", at: [-1.4, 0.82, 0.16], size: [0.2, 0.08, 0.2] },
  { name: "jug", at: [-1.36, 0.82, -0.9], size: [0.17, 0.26, 0.17] },
];

// The palms at rest on his knees, and the shoulders. One arm is ARM long.
export const HAND_REST = { left: [0.06, 0.66, -0.88], right: [0.54, 0.66, -0.88] };
export const SHOULDER = { left: [-0.02, 1.16, -0.42], right: [0.62, 1.16, -0.42] };
export const ARM = 1.2;
export const HEAD = [0.3, 1.3, -0.68];
