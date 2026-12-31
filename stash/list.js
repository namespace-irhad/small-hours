// The precious and the useful things: numbers for layout.js, the rules and the page. Metres as in layout.js.
// room: fields in the sack (4 cm), form: how they lie, first row nearest to him.
export const FORM = {
  crust: ["##"], crust2: ["##"], cheese: ["###", "##."], loaf: [".###.", "#####", "#####"], wheel: [".##.", "####", "####", ".##."], pear: ["##", "##"], fish: ["#####", ".###."], apple: ["##", "##"], egg: ["##"], spoon: ["###"],
  ring: ["#"], coin: ["#"], button: ["#"], thimble: ["#"], marble: ["#"], key: ["###"], watch: ["##", "##"], thread: ["#"], match: ["##"], needle: ["###"], cork: ["#"],
};
export const roomOf = (name) => (FORM[name] ?? []).join("").replaceAll(".", "").length;
// Number 15 and on in the list of things. drop: how loud it falls, run: how loud it is when he runs.
export const THINGS = [
  { name: "ring", at: [0.36, 0.05, -1.6], size: [0.034, 0.008, 0.036], weight: 0.03, kind: "Spoon", drop: 0.3 },
  { name: "coin", at: [-3.0, 0, 3.8], size: [0.036, 0.003, 0.036], weight: 0.04, kind: "Spoon", drop: 0.4 },
  { name: "button", at: [-6.82, 0.68, -3.25], size: [0.034, 0.005, 0.034], weight: 0.02, kind: "Plain", drop: 0.1 },
  { name: "thimble", at: [1.52, 0.42, -1.5], size: [0.03, 0.032, 0.03], weight: 0.03, kind: "Spoon", drop: 0.45 },
  { name: "marble", at: [-3.53, 0.4, 0.36], size: [0.032, 0.032, 0.032], weight: 0.05, kind: "Apple", drop: 0.4 },
  { name: "key", at: [-6.95, 0.5, -1.95], size: [0.096, 0.009, 0.026], weight: 0.15, kind: "Spoon", drop: 0.8, run: 0.14, step: 0.008 },
  { name: "watch", at: [-6.77, 0.64, -2.64], size: [0.061, 0.018, 0.078], weight: 0.25, kind: "Spoon", drop: 0.9 },
  { name: "thread", at: [-4.7, 0.36, -2.7], size: [0.036, 0.042, 0.036], weight: 0.04, kind: "Plain", drop: 0.1, useful: true },
  { name: "match", at: [-2.52, 0.45, 2.5], size: [0.084, 0.007, 0.007], weight: 0.01, kind: "Plain", drop: 0.05, useful: true },
  { name: "needle", at: [-5.7, 0.56, -3.02], size: [0.094, 0.0026, 0.0026], weight: 0.02, kind: "Spoon", drop: 0.15, useful: true },
  { name: "cork", at: [-5.9, 0.8, 2.78], size: [0.033, 0.031, 0.033], weight: 0.02, kind: "Plain", drop: 0.05, useful: true },
];
export const USEFUL = new Set(["spoon", ...THINGS.filter((t) => t.useful).map((t) => t.name)]);
export const PRECIOUS = new Set(["spoon", ...THINGS.map((t) => t.name)]);
// Where they are kept in his nook. The rail with eight pins hangs over the plank, the box stands at the foot of the bed.
export const RAIL = [0.835, 0.272, 2.9], TRAY = [0.47, 0, 2.497];
const pin = (i) => RAIL[0] - 0.164 + 0.0468 * i, H = Math.PI / 2, r = RAIL, t = TRAY;
// at, turned about x, y, z (order YXZ)
export const KEPT = {
  spoon: [[pin(1), r[1] + 0.003, r[2] - 0.016], [-1.1, 0.02, 0.02]],
  ring: [[pin(3), r[1] - 0.031, r[2] - 0.017], [H - 0.12, 0, 0]], watch: [[pin(4) + 0.006, r[1] - 0.041, r[2] - 0.008], [H - 0.09, Math.PI, 0]], button: [[pin(5) + 0.008, r[1] - 0.006, r[2] - 0.017], [-H + 0.1, 0, 0.5]],
  key: [[pin(6), r[1] - 0.038, r[2] - 0.016], [0, H, -H + 0.04]], thread: [[pin(7) - 0.004, r[1] + 0.014, r[2] - 0.012], [-H, 0, 0]],
  thimble: [[t[0] - 0.041, 0.0045, t[2] - 0.004], [0, 0.4, 0]], marble: [[t[0] - 0.008, 0.0045, t[2] - 0.002], [0, 0.7, 0]], cork: [[t[0] + 0.027, 0.0045, t[2] - 0.006], [0, 1.2, 0]], coin: [[t[0] + 0.012, 0.016, t[2] + 0.034], [-1.05, 0, 0.3]],
  needle: [[t[0] + 0.002, 0.005, t[2] - 0.034], [0, 0.03, 0]], match: [[t[0] - 0.012, 0.0045, t[2] - 0.0265], [0, -0.05, 0]],
};
