import * as T from "three";
import { random, smooth } from "../measure.js";
import { dimensions } from "./fixtures.js";
import { tide } from "./tide.js";
import { harbour } from "./harbour.js";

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

// A cut through the dried bed. The dark bands are old tide lines. Keep the
// face within three millimetres of the solid rim wherever he can reach it.
// At the top the crust flakes away into big angular grains of rock salt.
function coast(k, root, b, roll) {
  const m = k.mat, { x, z, w, d } = dimensions(b), along = w > d;
  const length = Math.max(w, d), steps = Math.ceil(length / .062);
  const o = k.group(root, x, 0, z);
  o.rotation.y = along ? z < 0 ? 0 : Math.PI : x < 0 ? Math.PI / 2 : -Math.PI / 2;

  const section = [
    [-.04, -.102, .38], [.353, -.1, .61], [.415, -.097, .92], [.445, -.041, 1.21],
    [.446, .061, 1.09], [.416, .092, .87], [.393, .102, 1.23], [.366, .094, .59],
    [.337, .097, .7], [.295, .099, .93], [.238, .1, .91], [.216, .097, .38],
    [.204, .098, .49], [.192, .101, .88], [.152, .098, .8], [.117, .099, .97],
    [.101, .101, 1.16], [.096, .099, .34], [.076, .1, .48], [.036, .101, .81],
    [.023, .102, .86], [-.019, .098, .43],
  ];
  const cut = new T.PlaneGeometry(length, 1, steps, section.length - 1);
  const p = cut.attributes.position, tint = new Float32Array(p.count * 3);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, x = length * (u - .5);
    const fold = .044 * Math.sin(4.7 * x) + .033 * Math.cos(8 * x + .61);
    const chip = fold + .062 * (roll() - .5), seam = Math.sin(7 * x) * .011 + .007 * roll();
    const salt = .36 * roll() + .58, rust = roll() * .33;
    for (let j = 0; j < section.length; j++) {
      const [height, z, tone] = section[j], n = j * (steps + 1) + i;
      const top = smooth(.22, .427, height);
      const edge = i === 0 || i === steps;
      const warp = edge ? 0 : .017 * (roll() - .5);
      const level = height + top * chip + (1 - top) * (seam + .003 * (roll() - .5)) + .025 * top * roll();
      const cleft = (roll() - .5) * (.0017 + top * .013);
      p.setXYZ(n, x + warp, level, z + cleft);
      const value = tone * salt * (.8 + .4 * roll());
      const oxide = tone < .72 && height < .265 ? rust : 0;
      tint.set([value * (.91 + oxide), value, value * (1.1 - oxide)], n * 3);
    }
  }
  cut.setAttribute("color", new T.BufferAttribute(tint, 3));
  cut.computeVertexNormals();
  k.mesh(o, cut, m.strata);
  for (let i = 6; i < steps; i += 6 + Math.floor(roll() * 9)) {
    const peak = i / steps * length - length * .5;
    const h = .44 + .044 * Math.sin(4.7 * peak) + .033 * Math.cos(8 * peak + .61);
    for (let j = 0; j < 6; j++) {
      const width = .039 + .091 * roll(), offset = (roll() - .5) * .29;
      const crystal = k.box(o, j % 3 ? m.salt : m.pearls, peak + offset,
        h - .038 + width * .48, .082 * (roll() - .5), width * .96, .043 + width * .94, width);
      crystal.rotation.set(.36 + (roll() - .5) * .89, .32 * roll(), (roll() - .5) * 1.36);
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
  m.strata = k.metal(0xe9efe5, .62, .043, 2.93, 1.4);
  m.strata.vertexColors = true;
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
  harbour(k, root, g);
  return tide(k, root, g);
}
