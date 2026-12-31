// Fireside takes drive the committed game rules. Staging sets a starting
// position and sends a sound through the existing public hear() function.
// Even the sweep under the table comes from an ordinary run on hover.
import { createGame } from "../../src/rules.js";

const table = [-0.92, 0.82, -0.24];
const noise = (t, at, loud = 1.8, count = 1) => ({ t, at, loud, count });
const setup = (name, duration, cues, player, more = {}) => ({
  actor: "sleeper", rules: true, seed: 18, name, duration, player, cues, ...more,
});
const face = (name, point, duration = 6.8) => setup(name, duration, [noise(0.5, point)], point);

export const sleeperClips = {
  embers: setup("A natural pause in the snore", 34, []),
  doze: setup("Two quiet breaths", 14, []),
  stir: setup("A faint sound in the pause", 10, [noise(1.55, table, 0.25, 2)]),
  wake: setup("Stir, look and fall asleep", 17, [noise(1.55, table, 0.25, 2), noise(3.2, table, 0.9)]),
  behind: setup("A sound behind the stool", 9, [noise(1.1, [1.46, 0.2, 1.3])]),
  hearth: face("Sweeping the flags", [-0.43, 0, -1.28], 7),
  right: face("Catch beside the stool", [1.04, 0, -0.96], 7.2),
  knees: face("Between his feet", [0.3, 0, -1.25]),
  board: face("Catch on the table", table, 8.3),
  diagonal: face("The far knee", [0.18, 0, -1.24]),
  step: face("Right edge of the hearth", [0.80, 0, -1.28], 7.55),
  aside: face("Around the stool", [1.13, 0, -0.42], 7.9),
  corner: face("Beyond the front of the board", [-0.87, 0.82, -0.82], 7.65),
  spill: { ...face("A run off the edge", [-0.735, 0.82, -0.77], 9.85),
    runOnHover: { delay: 0.37, x: 1, drop: true, duration: 0.85 } },
  underneath: setup("A hand under the table", 10.56, [noise(0.5, [-0.59, 0, -0.2])],
    [-0.59, 0, -0.2], { runOnHover: { delay: 0, x: -1, duration: 1.2 } }),
};

const position = ([x, y, z]) => ({ x, y, z });
export function sleeperDriver(clip, reference) {
  const game = createGame(clip.seed ?? 18), m = game.monster;
  game.smooth = true;
  // A numeric check can run the same inputs through an unsmoothed copy.
  // The display view interpolates even the event coordinates.
  const runs = reference ? [game, reference] : [game];
  if (clip.player) for (const run of runs) Object.assign(run.player, position(clip.player), { grounded: true });
  let time = 0, next = 0, run = -2;
  const wish = { x: 0, z: 0, yaw: 0, run: false };
  return dt => {
    while (next < clip.cues.length && clip.cues[next].t <= time + 1e-8) {
      const cue = clip.cues[next++];
      if (cue.at) {
        const p = position(cue.at);
        for (let i = 0; i < Math.min(9, cue.count ?? 1); i++) for (const run of runs) run.monster.hear(cue.loud, p);
      }
    }
    const escape = clip.runOnHover;
    if (escape && run < 0 && m.phase === "hover" && m.arm.t >= escape.delay) run = time;
    wish.run = !!escape && time - run < escape.duration;
    wish.x = wish.run ? escape.x : 0;
    wish.drop = wish.run && !!escape.drop;
    if (dt) for (const run of runs) run.update(dt, wish);
    time += dt;
    return game;
  };
}
