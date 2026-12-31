// The hall gives him space to start, plant and brake without hitting a wall.
// All movement, crouching, drops and grabs start from a real rules instance.
// The controlled load pairs swap only the view of the player after the tick.
import { createGame } from "../../src/rules.js";
const at = (t, values = {}) => ({ t, ...values });
const move = (t, z, other = {}) => at(t, { x: 0, z, ...other });
const stop = (t, extra = {}) => move(t, 0, { run: false, ...extra });
const walk = [move(0.65, -1), stop(5.05)];
const low = [at(0.45, { low: true }), move(1.4, -1), stop(5.7), at(6.25, { low: false })];
const run = [move(0.55, -1, { run: true }), stop(3.62)];
const hall = [-3.13, 0, 3.37];
const haul = ["loaf", "watch", "egg", "coin", "marble"];
const full = { load: 1, fill: 1 };
const make = (name, duration, cues, more = {}) => ({
  actor: "thief", seed: 18, player: hall, name, duration, cues, ...more,
});
const retrieve = (item, dz, name, options = {}) => make(name, 3.6,
  [at(0.8, { take: true })], { item, dz, pitch: -1, ...options });

export const thiefClips = {
  prowl: make("Soft walk", 6.2, walk, { steady: [1.55, 4.94] }),
  loaded: make("Full sack at the same speed", 6.2, walk, { steady: [1.55, 4.94], ...full }),
  weight: make("Mass without extra volume", 6.2, walk, { steady: [1.55, 4.94], load: 1, fill: 0 }),
  packed: make("All 21 spaces with real slowing", 6.2, walk, { steady: [1.55, 4.94], bag: haul }),
  fold: make("Crouch, hold breath and rise", 5.4, [
    at(0.5, { low: true }), at(1.45, { hold: true }), at(3.1, { hold: false }), at(3.95, { low: false }),
  ]),
  sneak: make("Low walk", 7.45, low, { steady: [2.3, 5.65] }),
  laden: make("Low walk with a full sack", 7.45, low, { steady: [2.3, 5.65], ...full }),
  scramble: make("Run to a stop", 4.85, run, { steady: [1.35, 3.52] }),
  rush: make("Run with a full sack", 4.85, run, { steady: [1.35, 3.52], ...full }),
  scurry: make("Run low", 6.15, [
    at(0.35, { low: true }), move(1.3, -1, { run: true }), stop(4.6), at(5.05, { low: false }),
  ], { steady: [2.1, 4.53] }),
  feint: make("Walk, dash, brake and double back", 6.15, [
    move(0.42, -1), at(1.76, { run: true }), at(2.85, { run: false, low: true }),
    stop(3.32), move(3.71, 1), at(4.23, { low: false }), stop(5.22),
  ]),
  circle: make("Pivot on the spot", 6.4, [
    at(0.51, { turn: 1.82 }), at(2.21, { turn: 0 }), at(3.05, { turn: -2.7 }), at(5.35, { turn: 0 }),
  ]),
  sidle: make("Sidestep, reverse and turn", 5.85, [
    move(0.42, 0, { x: 1 }), move(1.54, 0, { x: -1 }), move(2.92, -1),
    move(3.21, -1, { turn: 1.45 }), stop(4.94, { turn: 0 }),
  ], { player: [-3.21, 0, 2.86] }),
  retreat: make("Back away", 5.45, [move(0.55, 1), stop(4.33)],
    { player: [-3.13, 0, 1.79], steady: [1.55, 4.27] }),
  change: make("Change feet mid-step", 6.12, [
    move(0.52, -1), at(1.75, { low: true }), at(3, { run: true }),
    at(3.55, { low: false }), at(4.08, { run: false }), stop(4.83),
  ], { ...full }),
  shoulder: make("Load builds and releases", 7.6, [
    at(1, { load: 0.32, fill: 0.23 }), move(2.1, -1), at(3.14, { load: 1, fill: 0.91 }),
    stop(4.68), at(5.73, { load: 0, fill: 0 }),
  ], { load: 0, fill: 0 }),
  slip: make("Lower a full sack", 4.6, [
    move(0.4, -1), stop(1.45), at(1.98, { drop: true }),
  ], { bag: haul, load: 1 }),
  bed: make("Over the 30 mm bed", 3.84, [move(0.35, -1), stop(2.48)],
    { player: [0.746, 0, 2.662], yaw: Math.PI / 2, surface: ["bed"] }),
  plank: make("Step onto the plank", 3.64, [move(0.5, -1), stop(2.07)],
    { player: [0.805, 0, 2.613], yaw: Math.PI, surface: ["plank"] }),
  stone: make("Climb down off the hearth", 3.8, [move(0.25, -1), stop(2.87)],
    { player: [0.93, 0.05, -1.67], yaw: -Math.PI / 2, surface: ["hearth"] }),
  wall: make("Climb the log", 3.9, [move(0.34, -1), stop(2.65)],
    { player: [-0.284, 0, 1.18], surface: ["log"] }),
  coin: retrieve("coin", -0.069, "Pick up the coin on the boards"),
  farCoin: retrieve("coin", -0.115, "Reach farther for the coin"),
  lowCoin: retrieve("coin", -0.071, "Reach from a crouch",
    { cues: [at(0.28, { low: true }), at(1.24, { take: true }), at(3, { low: false })], duration: 4.25 }),
  pear: retrieve("pear", 0.073, "Stow the pear"),
  ring: retrieve("ring", -0.065, "Take the kitchen ring"),
  crock: retrieve("nuts", 0.1, "Carry the bowl with both hands", {
    cues: [at(0.73, { take: true }), move(2.05, 1), stop(2.57), at(3.12, { take: true })], duration: 4.03,
  }),
  pot: retrieve("honey", 0.081, "Hold a tilting pot", {
    cues: [at(0.65, { take: true }), at(2.32, { turn: 2.8 }), at(2.81, { turn: 0 }),
      at(3.52, { take: true })], duration: 4.65,
  }),
  pie: retrieve("pie", 0.13, "Gather up the pie", {
    cues: [at(0.68, { take: true }), at(2.31, { turn: -0.76 }), at(3.21, { turn: 0 }),
      at(3.65, { take: true })], duration: 4.77,
  }),
  cover: retrieve("pie", 0.12, "Take off the lid", {
    cues: [at(0.68, { take: true, hold: true }), at(1.28, { hold: false })], duration: 3.7,
  }),
  draw: retrieve("ham", 0, "Take the bone and brace", {
    dx: 0.198, yaw: Math.PI / 2, surface: ["tabletop"],
    cues: [at(0.78, { take: true }), move(2.18, 1), stop(3.07), at(3.64, { take: true })], duration: 4.66,
  }),
  pull: retrieve("ham", 0.14, "Brace and drag the ham", {
    cues: [at(0.78, { take: true }), move(2.18, 1), stop(4.13), at(4.68, { take: true })], duration: 5.58,
  }),
  trail: retrieve("ham", 0, "Turn away with the ham", {
    dx: 0.198, yaw: Math.PI / 2, surface: ["tabletop"],
    cues: [at(0.78, { take: true }), at(2.24, { turn: -2.36 }), at(3.57, { turn: 0 }),
      move(3.86, -1), stop(4.56), at(5.17, { take: true })], duration: 6.14,
  }),
  unhook: retrieve("sausages", 0, "Bring down the string", {
    dx: -0.128, dy: -0.08, yaw: -Math.PI / 2, surface: ["shelf-4"],
  }),
};

export function thiefDriver(clip) {
  const game = createGame(clip.seed ?? 18), p = game.player;
  const item = clip.item && game.items.find(i => i.name === clip.item);
  const [x, y, z] = item ? [item.x + (clip.dx ?? 0), item.y + (clip.dy ?? 0), item.z + clip.dz] : clip.player;
  const yaw = clip.yaw ?? (clip.dz < 0 ? Math.PI : 0);
  const input = { x: 0, z: 0, yaw, pitch: clip.pitch ?? -0.1, run: false, low: false,
    turn: 0, load: clip.load, fill: clip.fill };
  Object.assign(p, { x, y, z, yaw, pitch: input.pitch, vx: 0, vy: 0, vz: 0, grounded: true });
  if (clip.bag) p.bag = clip.bag.map(name => game.items.find(i => i.name === name));
  let t = 0, n = 0;
  game.smooth = true;
  // Prime both interpolation samples at the chosen starting height.
  for (let i = 0; i < 2; i++) game.update(1 / 120, input);
  const view = Object.create(game);
  view.items = item ? [item] : [];
  let again = false;
  return dt => {
    if (!again) input.take = input.drop = input.toss = false;
    while (n < clip.cues.length && clip.cues[n].t <= t + 1e-8) Object.assign(input, clip.cues[n++]);
    input.yaw += (input.turn ?? 0) * dt;
    if (dt) again = game.update(dt, input);
    t += dt;
    // Never write the cosmetic comparison load back into the simulation.
    if (input.load != null || input.fill != null) {
      const load = game.body.hasSack ? input.load ?? p.load : 0;
      view.player = { ...p, load, motionLoad: load, purse: { ...p.purse, filled: input.fill ?? p.purse.filled } };
    } else view.player = p;
    return { game: view, input, item, t, simulation: game };
  };
}
