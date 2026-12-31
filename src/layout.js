// The numbers everybody uses. The house comes from next/house-rules (src/plan), here is what only
// showed when the finished rooms were put into it: things the models have and the boxes did not.
import * as H from "./plan/low.js";
import { HOME_THINGS } from "./walls/plan.js";
export * from "./plan/low.js";
const box = (name, min, max, surface = "wood") => ({ name, min, max, surface, loose: false });
export const MORE = [
  // What stands in his home.
  ...HOME_THINGS.map((b) => ({ loose: false, ...b })),
  // The burrow behind the kitchen hole bends round, there is earth in its outer corner.
  box("hole-corner", [1.38, 0, 2.38], [1.45, 0.24, 2.45], "stone"),
  // Under the coats in the hall, and beside its front door.
  box("hall-boots", [-3.7, 0, 1.1], [-3.5, 0.42, 1.92], "cloth"),
  // The big jars below the lowest shelf of the pantry, and the open sack by the barrel.
  box("jar-1", [-6.1, 0, 2.08], [-5.8, 0.31, 2.34], "stone"),
  box("jar-2", [-6.1, 0, 2.41], [-5.83, 0.31, 2.6], "stone"),
  box("jar-3", [-6.1, 0, 2.7], [-5.83, 0.27, 2.91], "stone"),
  box("jar-4", [-6.1, 0, 3.42], [-5.79, 0.16, 3.7], "stone"),
  box("sack-open", [-4.87, 0, 3.5], [-4.56, 0.33, 3.75], "cloth"),
  box("broom", [-3.7, 0, 3.6], [-3.47, 0.42, 3.95]),
];
export const BOXES = [...H.BOXES, ...MORE];

// How much room it takes in the sack (fields of 4 cm, by its form in stash/list.js), and how many mouthfuls it is
// worth. Far, loud, smelling or heavy is worth more. Precious things are worth none. Without room: in both arms, or dragged.
import { THINGS, roomOf } from "../stash/list.js";
const FEEDS = { crust: 1, crust2: 1, apple: 2, pear: 3, egg: 3, cheese: 4, spoon: 0, loaf: 5, fish: 6, wheel: 9, nuts: 4, sausages: 7, honey: 7, pie: 9, ham: 12 };
export const FOOD = [...H.FOOD, ...THINGS].map((f) => ({ ...f, room: roomOf(f.name), feeds: FEEDS[f.name] ?? 0 }));
