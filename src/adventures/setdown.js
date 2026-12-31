// Decisions about putting things down belong to the journey. The WebGL
// picture and a headless room use the same ground, opening and loose goods.
// Measure a long spoon along its handle, not as a sphere the length of it.
import { settler, FRONT, WIDE } from "../settle.js";
import { THIEF, clamp, flat, pt } from "./measure.js";

const tiny = 1e-6, crumb = [.013, .012, .013], sack = { size: [.082, .082, .077] };
const local = (c, s, x, z) => [x * c - z * s, x * s + z * c];

export function outline(it) {
  const [width, h, depth] = it.size ?? crumb;
  const turn = it.turn ?? 0;
  return { w: width / 2, d: depth / 2, h, c: Math.cos(turn), s: Math.sin(turn), r: .5 * Math.hypot(width, depth) };
}

function separate(a, dx, dz, w, d, c = 1, s = 0, air = 0) {
  const dot = Math.abs(a.c * c + a.s * s), cross = Math.abs(a.s * c - a.c * s);
  return Math.abs(dx * a.c - dz * a.s) >= a.w + w * dot + d * cross + air ||
    Math.abs(dx * a.s + dz * a.c) >= a.d + w * cross + d * dot + air ||
    Math.abs(dx * c - dz * s) >= w + a.w * dot + a.d * cross + air ||
    Math.abs(dx * s + dz * c) >= d + a.w * cross + a.d * dot + air;
}

export function touches(a, x, z, box) {
  if (box.radius) {
    const [u, v] = local(a.c, a.s, box.x - x, box.z - z);
    return (u - clamp(u, -a.w, a.w)) ** 2 + (v - clamp(v, -a.d, a.d)) ** 2 < box.radius ** 2;
  }
  const w = (box.max[0] - box.min[0]) / 2, d = (box.max[2] - box.min[2]) / 2;
  return !separate(a, box.min[0] + w - x, box.min[2] + d - z, w, d);
}

export function occupied(g, a, x, y, z) {
  const list = a.r > .09 ? g.level.boxes : g.space.nearby(x, z);
  for (const b of list) {
    if (!b.active || b.max[1] <= y + tiny || b.min[1] >= y + a.h - tiny ||
        b.min[0] > x + a.r || b.max[0] < x - a.r || b.min[2] > z + a.r || b.max[2] < z - a.r) continue;
    if (touches(a, x, z, b)) return b;
  }
  return null;
}

const loose = (i) => !i.bagged && !i.inHand && !i.flying && !i.away;

export function clearOfGoods(g, it, a, p) {
  for (const i of g.items) {
    if (i === it || !loose(i) || i.y >= p.y + a.h || p.y >= i.y + i.size[1]) continue;
    const b = outline(i);
    if (!separate(a, i.x - p.x, i.z - p.z, b.w, b.d, b.c, b.s, .003)) return false;
  }
  return true;
}

// Use the house's solution for the open sack. Its bounds follow the real
// mouth, even when he had to kneel to the side or turn to clear the wall.
export function site(g, yaw = g.player.yaw) {
  const p = g.player;
  // The original open-sack view needs 155 mm at the head. Test this end
  // before searching all the neighbouring supports under a low roof.
  if (g.space.roof(p, .018) < .155) return null;
  const around = g.items.filter((i) => loose(i) && i.y >= p.y - .05 && i.y < p.y + .13)
    .map((i) => ({ x: i.x, z: i.z, r: .39 * Math.max(i.size[0], i.size[2]) }));
  const find = settler(g.level.boxes.filter((b) => b.active));
  return find(p, yaw, THIEF.eye - .088 * g.body.low, around);
}

export function supported(g, a, at) {
  const { x, y, z } = at;
  if (occupied(g, a, x, y, z)) return false;
  // Centre and four points under the load. The end of a handle can stick
  // out a little, but a heel hanging over the edge cannot hold up a loaf.
  if (Math.abs(g.space.ground(x, y + tiny, z) - y) > tiny) return false;
  if (y < tiny) return true;
  for (const u of [-.54, .54]) for (const v of [-.54, .54]) {
    const tx = x + u * a.w * a.c + v * a.d * a.s;
    const tz = z - u * a.w * a.s + v * a.d * a.c;
    if (g.space.ground(tx, y + tiny, tz) < y - .003) return false;
  }
  return true;
}

// On the last fraction of a bounce a long find can be balanced on a corner,
// or be just touching another item. Look for a seat on that same surface.
// A step down needs more movement under gravity, never a snap to the floor.
export function seat(g, it, a, at) {
  const legal = (p) => supported(g, a, p) && clearOfGoods(g, it, a, p) &&
    g.space.support(p.x, p.y + tiny, p.z)?.surface !== "none";
  if (legal(at)) return pt(at.x, at.y, at.z);
  for (const d of [.006, .016, .029, .043, .062, .084, .106]) {
    for (let i = 0; i < 16; i++) {
      const x = at.x + Math.sin(i * Math.PI / 8) * d, z = at.z + Math.cos(i * Math.PI / 8) * d;
      const p = pt(x, at.y, z);
      if (legal(p) && g.space.clear(pt(at.x, at.y + .5 * a.h, at.z),
        pt(x, at.y + .5 * a.h, z), .001)) return p;
    }
  }
  return null;
}

function reachable(g, at, height) {
  const p = g.player;
  if (Math.abs(p.y - at.y) > .024) return false;
  const eye = pt(p.x, p.y + THIEF.eye - .088 * g.body.low, p.z);
  const to = pt(at.x, at.y + height * .52, at.z);
  return g.space.clear(eye, to, .001);
}

// Search a small arc from his hands outwards. If he is unpacking, the
// thing must clear the open mouth as well as all the other loose items.
// A refusal leaves it where it was. It never goes below the steps.
export function beside(g, it, mouth) {
  const p = g.player, a = outline(it);
  const d = .135 + .32 * Math.max(it.size[0], it.size[2]);
  for (const radius of [.12, d, .097, .069]) {
    for (const angle of [1, 1.31, .71, .44, .2, 0, 1.395]) {
      for (const side of [-1, 1]) {
        const x = p.x - Math.sin(p.yaw + angle * side) * radius;
        const z = p.z - Math.cos(p.yaw + angle * side) * radius;
        const y = g.space.ground(x, p.y + .023, z);
        const at = pt(x, y, z);
        if (mouth && mouth.y + .095 > y && y + a.h > mouth.y &&
            !separate(a, mouth.x - x, mouth.z - z, WIDE, FRONT,
              Math.cos(mouth.yaw), Math.sin(mouth.yaw), .004)) continue;
        if (!reachable(g, at, a.h) || !supported(g, a, at) || !clearOfGoods(g, it, a, at)) continue;
        return at;
      }
    }
  }
  return null;
}

// A torn strap is different. Getting out of the sack must work even in
// the flue. Look beside him first. Soft cloth can fold at his feet when
// the passage is too narrow. Lift uses the same reach and line of sight.
export function shed(g) {
  const p = g.player, a = outline(sack);
  let soft = null;
  for (const radius of [.111, .147, .084, .046, .021, 0]) {
    for (let i = 0; i < 12; i++) {
      const angle = p.yaw + ((i * 5 + 9) % 12) * Math.PI / 6;
      const x = p.x - Math.sin(angle) * radius, z = p.z - Math.cos(angle) * radius;
      const y = g.space.ground(x, p.y + .023, z);
      const at = pt(x, y, z);
      if (!reachable(g, at, a.h)) continue;
      if (!soft && !g.space.hit(x, y, z, .08, .037, .001)) soft = at;
      if (supported(g, a, at) && clearOfGoods(g, sack, a, at)) return at;
    }
  }
  if (soft) return soft;
  // At the very edge only a fraction of the sole need be in contact.
  const under = g.space.support(p.x, p.y + .021, p.z, THIEF.radius);
  if (!under) return pt(p.x, 0, p.z);
  if (under.radius) {
    const s = Math.min(1, (under.radius - .002) / Math.max(.001, flat(p, under)));
    return pt(under.x + (p.x - under.x) * s, under.max[1], under.z + (p.z - under.z) * s);
  }
  return pt(clamp(p.x, under.min[0] + .001, under.max[0] - .001), under.max[1],
    clamp(p.z, under.min[2] + .001, under.max[2] - .001));
}
