import * as T from "three";
import { random } from "../measure.js";
import { dimensions } from "./fixtures.js";
import { tide } from "./tide.js";

const tau = 2 * Math.PI;
const flat = (mesh) => { mesh.rotation.x = Math.PI / 2; return mesh; };

function vow(k, root, h) {
  const m = k.mat, r = h.radius, w = h.band * .5, d = h.depth * .5;
  const o = k.group(root, h.x, h.y, h.z);
  const band = k.turn(o, m.brass, 0, 0, 0, [
    [r - w, -d + .007], [r - w + .006, -d], [r + .018, -d],
    [r + w, -d + .009], [r + w, d - .009], [r + w - .008, d], [r - w + .006, d],
    [r - w, d - .008], [r - w, -d + .007],
  ], 126);
  band.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    k.ring(o, m.edge, 0, 0, d * side, r + w * .56, .004, 110);
    k.ring(o, m.edge, 0, 0, d * side, r - w * .7, .0036, 110);
    k.ring(o, m.copper, 0, 0, side * (d + .001), r - w * .37, .0026, 101, 6);
  }
  for (let i = 0; i < 80; i++) {
    const a = i * tau / 80;
    if (r * Math.cos(a) + h.y < -.02) continue;
    const stud = k.box(o, i % 4 ? m.edge : m.copper, r * Math.sin(a), r * Math.cos(a), d + .002,
      i % 4 ? .004 : .012, .019, .004, .0005);
    stud.rotation.z = -a + (i % 4 ? .2 : .64);
  }
  const setting = k.group(o, 0, r, d + .009);
  for (const x of [-.024, .024]) {
    k.peg(setting, m.brass, x, 0, 0, .029, .016, 12).rotation.x = Math.PI / 2;
    k.ring(setting, m.edge, x, 0, .009, .023, .004, 24);
    k.orb(setting, x < 0 ? m.pearls : m.light, x, 0, .012, .019, 16).scale.z = .43;
  }
}

function mast(k, o, r, h) {
  const m = k.mat;
  k.peg(o, m.iron, 0, h * .5, 0, r * .91, h, 36, r * .67);
  for (const y of [.033, .11, .155]) flat(k.ring(o, m.copper, 0, y, 0, r * .92, .024, 32));
  const count = h > 1.1 ? 5 : 3, stride = (h - .29) / count;
  for (let i = 0; i < count; i++) {
    const y = .184 + stride * i;
    k.turn(o, i % 2 ? m.glass : m.pearls, 0, y, 0, [
      [r * .63, .018], [r * .82, .006], [r * .92, 0], [r * .98, .006], [r, .034],
      [r * .97, .054], [r * .79, stride * .46], [r * .68, stride * .68],
      [r * .64, stride * .87], [r * .67, stride], [r * .61, stride],
    ], 44);
    flat(k.ring(o, m.glass, 0, y + .015, 0, r * .968, .012, 36, 6));
    flat(k.ring(o, m.iron, 0, y + stride * .74, 0, r * .683, .014, 36, 6));
  }
  k.peg(o, m.pearls, 0, h - .113, 0, r * .77, .098, 40, r * .95);
  flat(k.ring(o, m.copper, 0, h - .068, 0, r * .924, .015, 40));
  k.peg(o, m.brass, 0, h - .039, 0, r * .58, .048, 8, r * .46);
  k.peg(o, m.iron, 0, h - .012, 0, r * .22, .024, 16);
}

function telegraph(k, o, roll) {
  const m = k.mat;
  for (let row = 0; row < 2; row++) {
    const side = row === 0 ? -1 : 1;
    let previous = null;
    for (let i = 0; i < 7; i++) {
      const x = side * (3.48 + i * .362 + .34 * roll()), z = 4 - 2.2 * i;
      const h = 2.44 + .73 * roll() + .28 * Math.cos(i), lean = side * (.16 + .22 * roll());
      k.rod(o, m.oak, [x + lean, -.32, z], [x, h, z], .072, 10);
      k.box(o, m.wood, x, h - .18, z, .87, .067, .081);
      for (const s of [-1, 1]) {
        const dx = s * .365;
        k.peg(o, m.pearls, x + dx, h - .112, z, .066, .072, 12, .037);
        k.peg(o, m.iron, x + dx, h - .065, z, .02, .075, 10);
        if (previous) {
          const [a, b, c] = previous;
          const y = (h + b) / 2;
          k.cord(o, m.soot, [[x + dx, h - .06, z], [(x + a) * .5 + dx, y - .42, (c + z) / 2],
            [a + dx, b - .06, c]], .009, 16, 5);
        }
      }
      previous = [x, h, z];
    }
  }
  for (const z of [-1.4, .3, 1]) {
    const y = 3.6 + .23 * z;
    k.cord(o, m.iron, [[-4.5, y, z - 2.5], [.6, y * .55, z - 2], [4.42, y - .22, z - 1.55]], .006, 24, 5);
  }
  k.cord(o, m.copper, [[-1.45, 1.59, 1.29], [-2.28, 1.61, .51], [-3.9, 2.79, -1.15]], .011);
  k.cord(o, m.copper, [[2.12, 1.12, -.32], [2.97, 1.38, -.05], [3.73, 2.74, .17]], .013);
}

function iron(k, o, b) {
  const { w, h, d } = dimensions(b), m = k.mat, long = w > d;
  const width = Math.min(w, d), length = Math.max(w, d);
  if (long) o.rotation.y = Math.PI / 2;
  k.box(o, m.rail, 0, h * .5, 0, width, h, length, .003);
  for (const s of [-1, 1]) {
    k.box(o, m.edge, s * (width * .5 - .009), h, 0, .008, .002, length, .0006);
    k.box(o, m.black, s * (width * .5 - .018), h, 0, .004, .001, length, .0004);
    for (let j = .054; j < length; j += .126)
      k.peg(o, m.iron, s * (width * .5 - .028), h, j - length / 2, .0058, .004, 6);
  }
  for (let i = .086; i < length; i += .195)
    k.box(o, m.iron, 0, h, i - length * .5, width * .56, .0012, .003);
}

function coast(k, root, b, roll) {
  const m = k.mat, { x, z, w, d } = dimensions(b), along = w > d;
  const length = Math.max(w, d), count = Math.ceil(length / .279);
  const o = k.group(root, x, 0, z);
  if (!along) o.rotation.y = Math.PI / 2;
  for (let i = 0; i < count; i++) {
    const width = length / count, at = width * (i + .5) - length * .5;
    const h = .425 + .054 * roll();
    k.box(o, i % 3 ? m.salt : m.stone, at, (h - .02) * .5, 0, width + .012, h, .196, .014);
    const ridge = k.box(o, m.salt, at, h, 0, width + .005, .065, .184, .022);
    ridge.rotation.z = roll() * .16 - .08;
    if (i % 4 === 1) for (let j = 0; j < 6; j++) {
      const height = .034 + .17 * roll();
      const crystal = k.peg(o, j % 3 ? m.salt : m.pearls, at + width * (roll() - .5),
        h + height * .36, .14 * (roll() - .5), .023 + .041 * roll(), height, 5, .004);
      crystal.rotation.z = (roll() - .5) * .86;
    }
  }
}

function keel(k, o, w, h, d) {
  const m = k.mat;
  k.box(o, m.oak, 0, h * .5, 0, w, h, d, .016);
  for (let i = 0; i < 8; i++) k.box(o, i % 2 ? m.pine : m.wood,
    0, h - .006, (i - 3.5) * d / 8, w, .013, d / 8 - .003, .0025);
  for (const s of [-1, 1]) {
    k.box(o, m.red, 0, .046, s * d / 2, w - .012, .028, .006);
    for (let j = 0; j < 6; j++) {
      const u = (j - 2.5) * (w - .091) / 5;
      k.orb(o, m.iron, u, .046, s * d / 2, .0062, 8);
    }
  }
}

export function shore(k, scenery, root, g) {
  const m = k.mat, roll = random(g.seed ^ 32);
  m.salt = k.metal(0xe2e1d5, .67, .059, 1.67, 1.16);
  m.stone = k.metal(0xa0aca9, .59, .1);
  m.glass = k.metal(0x528583, .19, .23, 1.38, .67);
  m.pearls = k.metal(0xb0d5ca, .21, .075, 1.68, .68);
  for (const b of g.level.boxes) {
    if (["arc", "deck", "line", "notice", "mount", "anchor", "bar"].includes(b.kind)) continue;
    const { x, w, z, d, h, base } = dimensions(b);
    const o = k.group(scenery, x, base, z);
    switch (b.kind) {
      case "rail": iron(k, o, b); break;
      case "porcelain": mast(k, o, b.radius, h); break;
      case "hull": keel(k, o, w, h, d); break;
      case "pile":
        k.peg(o, m.oak, 0, h / 2, 0, b.radius, h, 17);
        k.peg(o, m.pine, 0, h - .009, 0, b.radius, .018, 17);
        for (const y of [.042, .057, .072])
          flat(k.ring(o, m.linen, 0, h - y, 0, b.radius, .008, 24, 6));
        break;
      case "breakwater": coast(k, scenery, b, roll); break;
      case "ledge": case "cutSalt": {
        const altar = b.name === "altar";
        k.box(o, altar ? m.stone : m.salt, 0, h / 2, 0, w, h, d, .011);
        k.box(o, m.salt, 0, h - .016, 0, w, .031, d, .005);
        if (altar) {
          for (const y of [.2, .265])
            k.box(o, m.brass, 0, y, 0, w + .006, .009, d + .006, .003);
          flat(k.ring(o, m.edge, 0, h + .0004, .142, .092, .0024, 58));
          flat(k.ring(o, m.brass, 0, h + .0004, .142, .077, .0028, 58));
          for (const s of [-1, 1])
            k.box(o, m.copper, .217 * s, h, .142, .248, .0018, .005);
        }
        break;
      }
      default: k.box(o, m.wood, 0, h / 2, 0, w, h, d, .005);
    }
  }
  for (const hoop of g.level.hoops) vow(k, scenery, hoop);
  const distant = k.group(root);
  telegraph(k, distant, roll);
  k.batch(distant);
  for (const mesh of distant.children) mesh.castShadow = mesh.receiveShadow = false;
  return tide(k, root, g);
}
