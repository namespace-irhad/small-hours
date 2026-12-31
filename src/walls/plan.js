// Where one can go and look. Metres, axes of src/layout.js.
// Cracks to look through: middle, width and height of the hole in the room's plaster. face: the axis it looks along.
export const CRACKS = {
  kitchen: [{ x: -0.5, y: 0.158, w: 0.085, h: 0.16 }, { x: -1.46, y: 0.165, w: 0.08, h: 0.15 }],
  hall: [{ z: 2.75, y: 0.158, w: 0.08, h: 0.16, wall: -2.3 }],
  bedroom: [{ x: -4.6, y: 0.158, w: 0.085, h: 0.16, wall: 0.6 }],
  pantry: [{ x: -4.78, y: 0.158, w: 0.08, h: 0.16, wall: 1.4 }],
};
// Holes to walk through: each needs an opening about 0.24 wide and 0.25 high in the room's wall; the ragged plaster round it is in ways.glb.
export const HOLES = [{ to: "hall", x: -2.3, z: 3.2 }, { to: "hall", x: -3.7, z: 0.95 }, { to: "bedroom", x: -5, z: 0.6 }, { to: "pantry", x: -5, z: 1.4 }];
// The free floor is AREAS in next/house-rules/layout.js. On top of that one can lean into the cracks (boxes for the middle of the body, radius already off).
export const LEAN = [[-0.52, -0.48, 2.15, 2.3], [-1.48, -1.44, 2.15, 2.3], [-2.09, -1.98, 2.73, 2.77], [-4.62, -4.58, 0.8, 0.95], [-4.8, -4.76, 0.95, 1.1]];
// What stands in his home. Boxes like in src/layout.js; the bed is soft and low enough to step on.
export const HOME_THINGS = [
  { name: "bed", min: [0.36, 0, 2.555], max: [0.565, 0.03, 2.855], surface: "cloth" },
  { name: "candle", min: [0.575, 0, 2.46], max: [0.65, 0.09, 2.54], surface: "none" },
  { name: "spool", min: [0.573, 0, 2.853], max: [0.611, 0.049, 2.891], surface: "wood" },
  { name: "plank", min: [0.625, 0, 2.785], max: [1.02, 0.0365, 2.937], surface: "wood" },
  { name: "side-board", min: [0.922, 0, 2.47], max: [1.05, 0.158, 2.727], surface: "wood" },
];
