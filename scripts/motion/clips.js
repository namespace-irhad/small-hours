// Studio cues drive the real rig inputs. Times in seconds, positions in metres,
// yaw in radians. A missing field inherits the previous cue. Controls can set
// a field to null to release a target.
import { thiefClips } from "./thief-clips.js";
import { sleeperClips } from "./sleeper-clips.js";
import { frontDoor, crossHisPath, underGlass } from "./fixtures.js";
import { createGame } from "../../src/rules.js";
import { BOXES, WALLS } from "../../src/layout.js";

const listen = { act: "listen", look: [0.65, 0.17, -1.55], alert: 0.64 };
const idle = { act: "none", look: null, alert: 0 };
export const clips = {
  patrol: {
    name: "Patrol and brake", actor: "walker", duration: 13, steady: [2.2, 8.25],
    cues: [{ t: 0.5, speed: 0.45 }, { t: 8.3, speed: 0 }],
  },
  hurry: {
    name: "Hurry and check", actor: "walker", duration: 14, steady: [2.9, 7.9],
    cues: [{ t: 0.5, speed: 0.75, alert: 0.85 }, { t: 8, speed: 0 }, { t: 10.4, ...listen }],
  },
  pivot: {
    name: "Turn and return", actor: "walker", duration: 13,
    cues: [{ t: 0.5, spin: 0.75 }, { t: 4.7, spin: 0 }, { t: 6.6, spin: -0.75 }, { t: 10.8, spin: 0 }],
  },
  bend: {
    name: "Walk a corner", actor: "walker", duration: 12,
    cues: [{ t: 0.25, speed: 0.45 }, { t: 3.1, spin: -0.75 }, { t: 5.2, spin: 0 }, { t: 8.2, speed: 0 }],
  },
  weave: {
    name: "Hurry through an S turn", actor: "walker", duration: 14,
    cues: [
      { t: 0.2, speed: 0.75, spin: -0.75, alert: 0.7 }, { t: 2.4, spin: 0.75 },
      { t: 6.3, spin: -0.75, speed: 0.45 }, { t: 8.2, speed: 0 }, { t: 10, spin: 0 },
    ],
  },
  hesitate: {
    name: "Interrupted starts", actor: "walker", duration: 13,
    cues: [
      { t: 0.2, speed: 0.45 }, { t: 0.95, speed: 0 }, { t: 1.4, speed: 0.45, spin: -0.75 },
      { t: 2.1, speed: 0, spin: 0.75 }, { t: 3.3, spin: 0 }, { t: 4.4, speed: 0.45 },
      { t: 6.5, speed: 0 }, { t: 7.7, ...listen }, { t: 8.6, ...idle, spin: 0.75 }, { t: 10, spin: 0 },
    ],
  },
  listen: {
    name: "Stop and listen", actor: "walker", duration: 14,
    cues: [{ t: 0.3, speed: 0.45 }, { t: 3.7, speed: 0 }, { t: 5.1, ...listen }, { t: 9.4, ...idle }, { t: 10.5, speed: 0.45 }],
  },
  hark: {
    name: "A sound to the left", actor: "walker", duration: 7,
    cues: [
      { t: 0.4, ...listen, look: [-1.12, 0.33, -1.03] },
      { t: 2.3, look: [-0.83, 0.19, -1.29], blend: 0.36 }, { t: 4.9, ...idle },
    ],
  },
  sniff: {
    name: "Sniff and release", actor: "walker", duration: 8,
    cues: [{ t: 0.5, act: "sniff", alert: 0.55, look: [-0.8, 1.2, -1] }, { t: 5.8, ...idle }],
  },
  peer: {
    name: "Look under furniture", actor: "walker", duration: 10,
    cues: [{ t: 0.3, act: "peer", look: [0.2, 0.08, -1.1] }, { t: 5.8, ...idle }],
  },
  reach: {
    name: "Reach to the floor", actor: "walker", duration: 7,
    cues: [
      { t: 0.25, act: "reach", reach: [0.21, 0.105, -0.82], alert: 0.85 },
      { t: 1.98, grip: 1 }, { t: 2.45, grip: 0 }, { t: 3.65, ...idle },
    ],
  },
  snatch: {
    name: "Grip and let go", actor: "walker", duration: 7,
    cues: [
      { t: 0.2, act: "reach", reach: [0.3, 0.80, -0.42], alert: 1 },
      { t: 0.6, reach: [0.2, 0.38, -0.54] }, { t: 1.1, reach: [0.14, 0.16, -0.55] },
      { t: 1.75, reach: [0.14, 0.04, -0.55] }, { t: 1.95, grip: 0.5 }, { t: 2.1, grip: 1 },
      { t: 2.55, grip: 0.6 }, { t: 2.7, grip: 0, reach: [0.18, 0.38, -0.64] }, { t: 3.0, ...idle },
    ],
  },
  jar: {
    name: "Transfer between props", actor: "walker", duration: 9,
    cues: [
      { t: 0.3, act: "peer", look: [0.12, 0.84, -0.81], depth: 0.56, fist: true },
      { t: 1.4, prop: [0.23, 1.02, -0.61], fist: false },
      { t: 3.6, prop: [0.34, 0.86, -0.6], blend: 0.8, arc: 0.05 }, { t: 5, ...idle, depth: 0, prop: null },
    ],
  },
  glass: {
    name: "The kitchen jar", actor: "walker", duration: 9,
    rules: true, glass: true, seed: 18, cues: [],
  },
  catch: {
    name: "Caught at the front door", actor: "walker", duration: 4.25,
    rules: true, crossing: true, seed: 18, cues: [],
  },
  escape: {
    name: "Step out of his path", actor: "walker", duration: 4.25,
    rules: true, crossing: true, dodge: true, seed: 18, cues: [],
  },
  ...sleeperClips,
  ...thiefClips,
  house: {
    name: "House • seed 18", actor: "walker", duration: 64,
    rules: true, seed: 18, cues: [],
  },
};
export const houseSolids = [...BOXES, ...WALLS];

function move(value, goal, amount) {
  return value + Math.max(-amount, Math.min(amount, goal - value));
}

export function walkerDriver(clip) {
  if (clip.rules) {
    const game = createGame(clip.seed);
    game.smooth = true;
    if (clip.glass) return underGlass(game);
    if (clip.crossing) frontDoor(game, clip.lateral, clip.ahead);
    return dt => {
      if (dt) game.update(dt, clip.crossing ? crossHisPath(game.walker, clip.dodge) : { x: 0, z: 0, yaw: 0 });
      return game.walker;
    };
  }
  const target = { speed: 0, spin: 0, ...idle };
  const root = { x: 0, z: 0, heading: 0, speed: 0, spin: 0 };
  let time = 0, i = 0;
  function advance(dt) {
    // Keep the acceleration and turn rates of rules/walker.blood. Integrate
    // the midpoint on short pieces, independent of the rate used by the rig.
    const speed = move(root.speed, target.speed, 0.34 * dt);
    const spin = move(root.spin, target.spin, 1.2 * dt);
    const step = (speed + root.speed) * 0.5 * dt;
    const turn = (spin + root.spin) * 0.5 * dt;
    root.x -= Math.sin(root.heading + turn / 2) * step;
    root.z -= Math.cos(root.heading + turn / 2) * step;
    root.heading += turn;
    root.speed = speed;
    root.spin = spin;
  }
  const paths = {};
  function sample(key) {
    const path = paths[key], end = target[key];
    if (!path) return end;
    const u = Math.min(1, (time - path.t) / path.blend), t = u * u * (3 - 2 * u);
    return end.map((v, i) => path.from[i] * (1 - t) + v * t + (i === 1 ? path.arc * Math.sin(Math.PI * t) : 0));
  }
  function world(key) {
    const point = sample(key);
    if (!point) return null;
    const [x, y, z] = point, s = Math.sin(root.heading), c = Math.cos(root.heading);
    return { x: root.x + x * c + z * s, y, z: root.z + z * c - x * s };
  }
  return dt => {
    const end = time + dt;
    const cue = () => {
      while (i < clip.cues.length && clip.cues[i].t <= time + 1e-9) {
        const { t, blend, arc = 0, ...values } = clip.cues[i++];
        for (const key of ["look", "reach", "prop"]) if (key in values) {
          const from = sample(key);
          paths[key] = blend > 0 && from && values[key] ? { from, t, blend, arc } : null;
        }
        Object.assign(target, values);
      }
    };
    cue();
    while (time < end - 1e-10) {
      const next = Math.min(end, time + 1 / 240, clip.cues[i]?.t ?? Infinity);
      advance(next - time);
      time = next;
      cue();
    }
    return { ...target, ...root, look: world("look"), reach: world("reach"), prop: world("prop") };
  };
}
