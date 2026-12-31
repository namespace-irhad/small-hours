// Throw from the house grip. Each loose object has its own shape and
// weight. Predict a short flight on the actual supports before letting go
// of a find. Refuse to pitch the only spoon into the unreachable scenery.
// No view queries, dice or peer messages during prediction.
import { RATE, STEP, THIEF, clamp, flat, here, mix, pt } from "./measure.js";
import { occupied, outline, seat, supported } from "./setdown.js";

const rest = (p) => ({ ...here(p), vx: 0, vy: 0, vz: 0 });
const frame = (p) => ({ ...here(p), vx: p.vx, vy: p.vy, vz: p.vz });

function release(g, it, a) {
  const p = g.player, f = -Math.sin(p.yaw), h = -Math.cos(p.yaw);
  const centre = pt(p.x, p.y + THIEF.eye - .009 - .085 * g.body.low, p.z);
  const v = it.name === "spoon" ? 3.6 : 3 / (1 + 4.5 * it.weight);
  const pitch = clamp(p.pitch + .28, -1.2, 1.2), along = v * Math.cos(pitch);
  // Leave room for the open hand behind the object. Beside a wall the
  // wrist cannot reach as far before the find departs.
  for (const reach of [1, .72, .45, .24]) {
    const x = p.x + (f * .078 - h * .03) * reach, z = p.z + (h * .078 + f * .03) * reach;
    const y = centre.y - .5 * a.h;
    if (occupied(g, a, x, y, z) || !g.space.clear(centre, pt(x, centre.y, z), .004)) continue;
    return { x, y, z, vx: f * along, vy: v * Math.sin(pitch), vz: h * along };
  }
  return null;
}

// Thin plates can be only a few millimetres thick. Subdivide a fast toss
// so its near edge cannot pass through one of them between physics steps.
function move(g, a, p, apple, rebound) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy), Math.abs(p.vz)) * STEP / .007));
  const dt = STEP / n;
  let impact = 0, floor = false;
  for (let i = 0; i < n; i++) {
    p.vy -= 9.8 * dt;
    const x = p.x + p.vx * dt, z = p.z + p.vz * dt;
    if (occupied(g, a, x, p.y, p.z)) {
      impact = Math.max(impact, Math.abs(p.vx));
      p.vx *= apple ? -.5 : -.25;
    } else p.x = x;
    if (occupied(g, a, p.x, p.y, z)) {
      impact = Math.max(impact, Math.abs(p.vz));
      p.vz *= apple ? -.5 : -.25;
    } else p.z = z;
    const y = p.y + p.vy * dt, slab = occupied(g, a, p.x, y, p.z);
    floor = false;
    if (!slab && y > 0) p.y = y;
    else {
      const v = Math.abs(p.vy);
      impact = Math.max(impact, v);
      if (p.vy > 0) p.vy *= -.28;
      else {
        p.y = slab?.max[1] ?? 0;
        p.vy = v > .35 ? v * rebound : 0;
        floor = p.vy === 0;
        if (!floor) {
          const speed = apple ? .88 : .58;
          p.vx *= speed;
          p.vz *= speed;
        }
      }
    }
  }
  return { floor, impact };
}

function settle(g, it, shape, p, frames) {
  const target = seat(g, it, shape, p);
  if (!target) return false;
  const steps = Math.ceil(flat(p, target) / (.43 * STEP));
  for (let i = 1; i <= steps; i++) {
    const x = mix(p.x, target.x, i / steps), z = mix(p.z, target.z, i / steps);
    if (occupied(g, shape, x, p.y, z)) return false;
    frames.push(rest(pt(x, p.y, z)));
  }
  return true;
}

function predict(g, it, shape, start) {
  const p = frame(start), frames = [], crumb = it === g.crumb, apple = it.name === "apple";
  const rebound = apple ? .45 : it.name === "spoon" ? .25 : it.weight < .2 ? .34 : .08;
  const bounds = g.level.bounds;
  let last = -RATE;
  for (let t = 0; t < RATE * 7; t++) {
    const { floor, impact } = move(g, shape, p, apple, rebound);
    if (Math.abs(p.x) >= bounds.x || Math.abs(p.z) >= bounds.z) return crumb ? frames : null;
    const step = frame(p);
    frames.push(step);
    const v = Math.hypot(p.vx, p.vz);
    if (impact > .29 && t - last > RATE * .063) {
      last = t;
      step.hit = impact;
    } else if (apple && floor && v > .075 && t - last > RATE * .32) {
      last = t;
      step.rolling = v;
    }
    if (!floor) continue;
    if (crumb) return frames;
    if (v < .043) return settle(g, it, shape, p, frames) ? frames : null;
    const slowdown = apple ? Math.max(0, 1 - .39 * STEP / v) : Math.exp(-STEP * (it.weight < .2 ? 5 : 9));
    p.vx *= slowdown;
    p.vz *= slowdown;
  }
  return null;
}

function strike(g, it, at, v) {
  const surface = g.space.surface(at);
  const soft = surface === "cloth" ? .22 : surface === "ash" ? .77 : surface === "wood" ? .64 : 1;
  const scale = it.name === "spoon" ? .47 : .092 + .24 * it.weight + (it.clink ?? 0);
  g.sound("bounce", at, clamp((.06 + v * scale) * soft), surface, it.name);
}

export function throwing(g) {
  const active = new Map();

  function launch(it) {
    const shape = outline(it);
    const at = release(g, it, shape);
    const frames = at && predict(g, it, shape, at);
    if (!frames?.length) return false;
    active.set(it, { frames, shape, index: 0, tied: g.level.shortcut.active });
    Object.assign(it, at, { flying: true, inHand: false, asleep: false });
    g.sound("throw", g.player, .025);
    return true;
  }

  function step(land) {
    if (!active.size) return;
    for (const [it, path] of active) {
      if (!it.flying) { active.delete(it); continue; }
      // The sole change to solid geometry during a trip is a paid-out
      // line. A companion can catch a moving apple with it.
      if (path.tied !== g.level.shortcut.active) {
        path.tied = g.level.shortcut.active;
        const wall = occupied(g, path.shape, it.x, it.y, it.z);
        if (wall?.kind === "line" || wall?.kind === "riser") it.y = wall.max[1];
        const now = predict(g, it, path.shape, it);
        if (now?.length) {
          path.frames = now;
          path.index = 0;
        }
      }
      const f = path.frames[path.index++];
      Object.assign(it, frame(f));
      if (f.hit) strike(g, it, f, f.hit);
      if (f.rolling) g.sound("roll", f, clamp(.12 * f.rolling, .012, .25), g.space.surface(f), it.name);
      if (path.index < path.frames.length) continue;
      active.delete(it);
      if (it === g.crumb) land(g, it, here(f));
      else {
        // Loose goods are personal on the way out of a hand and shared
        // when still. Check a partner hasn't just put something here.
        const at = seat(g, it, path.shape, f);
        if (at) land(g, it, at);
        else {
          const safe = path.frames.findLast((s) => supported(g, path.shape, s));
          land(g, it, here(safe ?? f));
        }
      }
    }
  }
  return { launch, step };
}
