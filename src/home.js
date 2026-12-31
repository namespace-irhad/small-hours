// Where he keeps what he brought home. The first five places are those of next/walls.
import light from "./walls/light.json";
import { chain } from "./food/chain.js";
const places = light.store, of = (name) => places[name].at;
export const STORE = {
  ham: [of("ham"), 0], loaf: [of("loaf"), Math.PI / 2], cheese: [of("cheese"), 0.5 + Math.PI / 2], crust: [of("crust"), 0.3], crust2: [of("crust2"), 1.2],
  // On the floor in front of the plank.
  honey: [[0.665, 0, 2.742], 0.4], nuts: [[0.752, 0, 2.74], 1.1], apple: [[0.84, 0, 2.742], 2.2], egg: [[0.612, 0, 2.77], 0.5], pear: [[0.61, 0, 2.7], 1.9],
  // On edge against the side board, and the pie on the plank, out of the title's picture. What is not eaten: stash.js.
  wheel: [[0.868, 0.09, 2.6], Math.PI / 2, Math.PI / 2], pie: [[0.885, 0.0365, 2.85], 0.2],
  // From a nail in the beam, by the tail.
  fish: [[0.66, 0.166, 2.885], 0.3],
};
export const FILL = [[0.0008, 0.0004, 0.0001], [0.034, 0.0118, 0.0038]];
let ham = null;
export function store(o, name) {
  if (name === "ham") ham = o;
  // The ham needs the whole plank.
  const s = name === "pie" && ham?.visible && ham.position.z > 2.4 ? [[0.79, 0, 2.49], 0.2] : STORE[name];
  if (!s) return;
  o.position.set(...s[0]);
  o.rotation.set(s[2] ?? 0, s[1], 0, "YXZ");
}
