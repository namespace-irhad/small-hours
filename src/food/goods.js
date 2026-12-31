// Eight more things to steal, in the form FOOD has in src/layout.js, with what
// the rules and the ears need on top. `at` follows next/house-rules/layout.js.
//   size   as it lies, along x. hung: the same as it hangs, at = the middle of its underside
//   feeds  what it is worth at home, a crust is 1
//   weight the sack holds 1.1 in all; above 0.7 the rules drag a thing like the ham; below 0.2 it bounces
//   takes  "bag", "drag" (on the end of his arm, like the ham) or "arms" (carried before him, no climbing)
//   noise  how loud: take = lifting it, step = every step with it, run = the same running, drop = a fall from the table
//          (a footstep on stone is about 0.05, the ham falling about 1)
//   smell  how far away the walker can smell it, in metres. bagged = the same inside the sack. Cheese would be 0.8, the ham 1.2
//   sheet  the pair of pictures it wears, one for the pantry, one for hall and bedroom: assets/goods-<sheet>-color.webp and -shape.webp
export const GOODS = [
  { name: "sausages", room: "pantry", place: "hung from the rack in the pantry", at: [-5.65, 1.68, 3.55], size: [0.52, 0.03, 0.03], weight: 0.45, feeds: 5, takes: "drag", hangs: true, hung: [0.041, 0.52, 0.03],
    noise: { take: 0.12, step: 0.03, run: 0.09, drop: 0.3 }, smell: 1.6, bagged: 1.6, sheet: "pantry", links: 5, link: 0.104,
    plays: "Too long for the sack: it drags half a metre behind him, slides off edges after him and catches on corners he has already passed." },
  { name: "egg", room: "pantry", place: "on the lowest shelf", at: [-5.88, 0.4, 2.9], size: [0.058, 0.044, 0.044], weight: 0.1, feeds: 3, takes: "bag",
    noise: { take: 0.02, step: 0, run: 0, drop: 0.25 }, smell: 0, bagged: 0, sheet: "pantry", breaks: { drop: 0.12, land: 1.6, into: ["egg-shells", "egg-white", "egg-yolk"], smell: 1.2 },
    plays: "Weighs nothing and says nothing, but one fall of a hand's height or one hard landing with it in the sack and it is gone, and the spill smells." },
  { name: "apple", room: "hall", place: "on the settle, under the lamp", at: [-2.46, 0.45, 2.72], size: [0.08, 0.07, 0.079], weight: 0.18, feeds: 2, takes: "bag",
    noise: { take: 0.03, step: 0, run: 0.02, drop: 0.35 }, smell: 0.3, bagged: 0.1, sheet: "house", rolls: { slows: 0.35, knock: 0.18 },
    plays: "Rolls when it is touched wrong or thrown, a long way and with a knock at every wall: a mistake on a slope, a good lure on purpose." },
  { name: "honey", room: "pantry", place: "on the third shelf, stuck to the board", at: [-5.88, 1.2, 3.45], size: [0.071, 0.073, 0.071], weight: 0.4, feeds: 7, takes: "arms",
    noise: { take: 0.14, step: 0.01, run: 0.03, drop: 0.8 }, smell: 1.0, bagged: 1.0, sheet: "pantry", leaves: { mark: "honey-drop", every: 0.22, run: 0.09, smell: 0.7, sticks: 1.25 },
    plays: "Runs over with every step and leaves drops that the walker follows by nose, right to the hole, unless he goes slowly or lays a false trail first." },
  { name: "nuts", room: "hall", place: "on the settle, at the end under the lamp", at: [-2.46, 0.45, 2.26], size: [0.076, 0.052, 0.076], weight: 0.22, feeds: 3, takes: "arms",
    noise: { take: 0.12, step: 0.07, run: 0.3, drop: 0.7 }, smell: 0.1, bagged: 0.1, sheet: "house", spills: { mark: "nut", count: 9, turn: 2.2, loud: 0.12 },
    plays: "Rattles with every step and every quick turn: only for someone who creeps, or who walks while something else is louder." },
  { name: "fish", room: "pantry", place: "hung by the tail among the herbs", at: [-5.44, 1.02, 2.92], size: [0.248, 0.034, 0.073], weight: 0.35, feeds: 6, takes: "bag", hangs: true, hung: [0.034, 0.248, 0.073],
    noise: { take: 0.05, step: 0, run: 0.01, drop: 0.2 }, smell: 2.6, bagged: 1.9, sheet: "pantry", stays: 40,
    plays: "Silent, but he reeks of it, even through the sack and for a while after: the walker stops, lifts its nose and turns. Keep out of the same room." },
  { name: "pie", room: "bedroom", place: "on the night stand, an arm away from the pillow", at: [-6.9, 0.64, -2.42], size: [0.162, 0.095, 0.162], weight: 0.6, feeds: 9, takes: "arms",
    noise: { take: 0.2, step: 0.05, run: 0.35, drop: 1.2 }, smell: 1.3, bagged: 1.3, sheet: "house", lid: { part: "pie-lid", up: 0.0445, slides: 1.4, off: 0.45, clink: 0.22, smell: 0.4 },
    plays: "The lid clinks when he hurries or turns fast. Lifting it off first costs one clink beside the sleeper and lets the smell out." },
  { name: "spoon", room: "bedroom", place: "on the small table along the window wall", at: [-6.92, 0.5, -0.95], size: [0.118, 0.015, 0.024], weight: 0.12, feeds: 4, takes: "bag",
    noise: { take: 0.09, step: 0.01, run: 0.12, drop: 0.95 }, smell: 0, bagged: 0, sheet: "house", metal: true, shines: 1.2,
    plays: "Nothing to eat, he just wants it. It rings on stone louder than anything its size, and flashes when the walker's lamp finds it in his hands." },
];
