import * as T from "three";
import { inlay } from "./iron.js";
import { random, smooth } from "../measure.js";
import { dimensions } from "./fixtures.js";
import { wallPieces } from "./threshold.js";
import { tide } from "./tide.js";
import { harbour } from "./harbour.js";
import { sluice } from "./sluice.js";
import { keel } from "./wreck.js";
import { relay } from "./drum.js";
import { ebb } from "./ebb.js";
import { rigging } from "./stages.js";
import { meniscus } from "./meniscus.js";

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
  const bar = k.box(o, m.rail, 0, h * .5, 0, width, h, length, .003);
  const { uv, position } = bar.geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i,2 * position.getX(i)/width,position.getZ(i));
  for (const s of [-1, 1]) {
    k.box(o, m.edge, s * (width * .5 - .009), h, 0, .008, .002, length, .0006);
    k.box(o, m.black, s * (width * .5 - .018), h, 0, .004, .001, length, .0004);
    k.box(o, m.trim, s * (width * .5 - .047), h + .0001, 0, .002, .00058, length);
    for (let j = .054; j < length; j += .126)
      k.peg(o, m.iron, s * (width * .5 - .028), h, j - length / 2, .0058, .004, 6);
    for (let j = 0; j < 6; j++)
      k.box(o, j === 0 ? m.trim : m.brass, 0, h + .0006,
        s * (length * .5 - .015 - .012 * j), width - .055, .00079, j < 3 ? .005 : .0022).rotation.y = .13;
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
      const crystal = k.box(o, j % 3 ? m.flake : m.pearls, peak + offset,
        h - .038 + width * .48, .082 * (roll() - .5), width * .96, .043 + width * .94, width);
      crystal.rotation.set(.36 + (roll() - .5) * .89, .32 * roll(), (roll() - .5) * 1.36);
    }
  }
}

// Same tide lines as the cliff, cut into much smaller steps. The upper
// seam is bright from wear. The low rust line runs round all four sides.
function cutSalt(k, o, b, roll) {
  const { w, h, d } = dimensions(b), m = k.mat, altar = b.name === "altar";
  const map = [
    [0, .37], [.07, .62], [.12, .47], [.16, .76], [.24, .85], [.27, .38],
    [.29, .54], [.35, .83], [.44, .69], [.49, .78], [.63, 1.06],
    [.76, .77], [.791, .44], [.827, .54], [.889, .96], [.97, 1.15], [1, .94],
  ];
  for (let side = 0; side < 4; side++) {
    const width = side % 2 ? d : w, length = side % 2 ? w : d;
    const edge = k.group(o);
    edge.rotation.y = side * Math.PI / 2;
    const n = Math.ceil(width / .027);
    const face = new T.PlaneGeometry(width, h, n, map.length - 1);
    const p = face.attributes.position, tint = new Float32Array(p.count * 3);
    for (let i = 0; i <= n; i++) {
      const x = (i / n - .5) * width;
      const layer = Math.sin(16.3 * x + b.max[1]) * .009 + Math.sin(.74 + 51.7 * x) * .002;
      const end = !i || i === n;
      for (let j = 0; j < map.length; j++) {
        const u = (map.length - 1 - j) * (n + 1) + i;
        const [f, shade] = map[j];
        const bend = end ? 0 : layer * Math.sin(Math.PI * f) + .002 * (roll() - .5);
        const fleck = end ? 0 : (roll() - .5) * .0027;
        p.setXYZ(u, x, f * (h - .009) + bend, length / 2 + fleck);
        const v = shade * (.69 + .61 * roll()) * (altar ? .73 : 1.);
        const rust = smooth(.7, .39, f) * .11;
        tint.set([v * (.89 + rust), v, v * (1.07 - rust)], u * 3);
      }
    }
    face.setAttribute("color", new T.BufferAttribute(tint, 3));
    face.computeVertexNormals();
    k.mesh(edge, face, m.strata);
  }
  k.box(o, m.salt, 0, h - .006, 0, w, .012, d, .0018);
  if (altar) {
    for (const y of [.199, .264])
      k.box(o, m.brass, 0, y, 0, w + .005, .009, d + .005, .002);
    for (const s of [-1, 1])
      k.box(o, m.copper, .217 * s, h, .142, .248, .0018, .005);
  }
}

export function shore(k, scenery, root, g) {
  const m = k.mat, roll = random(g.seed ^ 32);
  m.salt = k.metal(0xe2e1d5, .67, .059, 1.67, 1.16);
  // Backlit chunks above the rim transmit a little moonlight. Without it
  // the near bank merged with the sky and the poles looked cut in half.
  m.flake = k.metal(0xd4e6df, .32, .093, 2.2, .77);
  m.flake.emissive.setRGB(.075,.16,.19);
  m.strata = k.metal(0xe9efe5, .62, .043, 2.93, 1.4);
  m.strata.vertexColors = true;
  m.stone = k.metal(0xa0aca9, .59, .1);
  m.trim = k.bare(0x8dd1d4, 1.13);
  m.glass = k.metal(0x528583, .19, .23, 1.38, .67);
  m.pearls = k.metal(0xb0d5ca, .21, .075, 1.68, .68);
  for (const b of g.level.boxes) {
    if (["arc", "drum", "deck", "line", "notice", "mount", "anchor", "bar",
      "stage", "brace", "web", "receiver"].includes(b.kind)) continue;
    const { x, w, z, d, h, base } = dimensions(b);
    const o = k.group(scenery, x, base, z);
    switch (b.kind) {
      case "rail": iron(k, o, b); break;
      case "pool":
        o.position.y -= .00224; // Space for the skin of water above the rivets.
        iron(k, o, b);
        break;
      case "porcelain": mast(k, o, b.radius, h); break;
      case "hull": keel(k, o, w, h, d); break;
      case "pile":
        k.peg(o, m.oak, 0, h / 2, 0, b.radius, h, 17);
        k.peg(o, m.pine, 0, h - .009, 0, b.radius, .018, 17);
        for (const y of [.042, .057, .072])
          flat(k.ring(o, m.linen, 0, h - y, 0, b.radius, .008, 24, 6));
        break;
      case "breakwater":
        for (const part of wallPieces(b, g.level.exits)) coast(k, scenery, part, roll);
        break;
      case "ledge": case "cutSalt": cutSalt(k, o, b, roll); break;
      default: k.box(o, m.wood, 0, h / 2, 0, w, h, d, .005);
    }
  }
  for (const hoop of g.level.hoops) vow(k, scenery, hoop);
  if (g.level.station) rigging(k, scenery, g.level);
  harbour(k, root, g);
  const water = tide(k, root, g), gate = sluice(k, scenery, root, g);
  const message = relay(k, scenery, g), way = ebb(k, scenery, root, g), rail = inlay(k,g);
  const silver = meniscus(k,root,g);
  return (_dt, height, camera) => { water(height); gate(); message(); way(); rail(); silver(camera); };
}
