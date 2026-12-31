// The house for a thief who can get low: narrow places in the wall ways, and two shallow
// places to hide. Everything else is ./house.js.
import * as H from "./house.js";
export * from "./house.js";
const box = (name, min, max, surface = "wood") => ({ name, min, max, surface, loose: false });
// 12 cm of air below each. None of them on the way of the ham.
export const NARROW = [
  box("narrow-front", [-1.78, 0.12, 2.2], [-1.62, 0.5, 2.4]),
  box("narrow-end", [-2.1, 0.12, 2.72], [-1.9, 0.5, 2.9]),
  box("narrow-middle", [-4.95, 0.12, 0.85], [-4.8, 0.5, 1.05]),
  box("narrow-pantry", [-5.1, 0.12, 1.16], [-4.9, 0.5, 1.3]),
  box("narrow-bedroom", [-5.1, 0.12, 0.68], [-4.9, 0.5, 0.8]),
];
// The crate in the hall and the trunk by the bed stand on feet, 13 cm of air below. Not deep:
// whoever lies there is found if he is heard breathing.
const RAISED = ["hall-crate", "trunk"];
export const SHALLOW = [{ x: -3.52, z: -2.7, room: "Hall" }, { x: -4.62, z: -3.2, room: "Bedroom" }];
const lift = (b) => (RAISED.includes(b.name) ? { ...b, min: [b.min[0], 0.13, b.min[2]] } : b);
export const BOXES = [...H.BOXES.map(lift), ...NARROW];

// Food with the numbers of next/food/MERGE.md. drag: too long for the sack, he pulls it.
const NEW = [
  { name: "sausages", at: [-5.65, 1.68, 3.55], size: [0.041, 0.52, 0.03], weight: 0.45, feeds: 5, hangs: true, drag: true },
  { name: "honey", at: [-5.88, 1.2, 3.45], size: [0.071, 0.073, 0.071], weight: 0.4, feeds: 7 },
  { name: "fish", at: [-5.44, 1.02, 2.92], size: [0.034, 0.248, 0.073], weight: 0.35, feeds: 6, hangs: true },
  { name: "apple", at: [-2.46, 0.45, 2.72], size: [0.08, 0.07, 0.079], weight: 0.18, feeds: 2 },
  { name: "pie", at: [-6.9, 0.64, -2.42], size: [0.162, 0.095, 0.162], weight: 0.6, feeds: 9 },
  { name: "egg", at: [-5.88, 0.4, 2.9], size: [0.058, 0.044, 0.044], weight: 0.1, feeds: 3 },
  { name: "nuts", at: [-2.46, 0.45, 2.26], size: [0.076, 0.052, 0.076], weight: 0.22, feeds: 3 },
  { name: "spoon", at: [-6.92, 0.5, -0.95], size: [0.118, 0.015, 0.024], weight: 0.12, feeds: 4 },
];
const GONE = ["sausage", "honeycomb", ...NEW.map((f) => f.name)];
export const FOOD = [...H.FOOD.filter((f) => !GONE.includes(f.name)).map((f) => ({ ...f, drag: f.weight > 0.7 })), ...NEW];
