import * as T from "three";
import { clamp, random, smooth } from "../measure.js";
import { dimensions } from "./fixtures.js";

const tau = Math.PI * 2;
const flat = (mesh) => { mesh.rotation.x = Math.PI / 2; return mesh; };

function block(k, root, b) {
  const m = k.mat, { x, z, w, h, d, base } = dimensions(b);
  const o = k.group(root, x, base, z), anvil = b.kind === "anvil", high = h > .24;
  const lip = Math.min(h * .23, .026);
  k.box(o, m.black, 0, h * .5, 0, w - .005, h - .01, d - .005, .009);
  k.box(o, anvil ? m.iron : m.carbon, 0, h - lip / 2, 0, w, lip, d, .004);
  k.box(o, m.iron, 0, .5 * lip, 0, w, lip, d, .003);
  k.box(o, high ? m.copper : m.brass, 0, h - lip - .004, 0, w, .006, d, .0014);
  for (const s of [-1, 1]) {
    if (high) for (const a of [-1, 1])
      k.box(o, m.iron, (w / 2 - .036) * s, h / 2, (d / 2 - .014) * a, .031, h - lip * 2, .034, .003);
    if (d > .1 && w > .1) for (const a of [-1, 1])
      k.peg(o, m.brass, (w / 2 - .029) * s, h, (d / 2 - .029) * a, .008, .003, 6);
  }
  if (high) {
    const r = Math.min(w * .23, h * .24);
    k.peg(o, m.iron, 0, h / 2, d / 2, r, .008, 30).rotation.x = Math.PI / 2;
    k.ring(o, m.brass, 0, h / 2, d / 2 + .004, .79 * r, .006, 26);
    for (let i = 0; i < 8; i++) {
      const a = tau * i / 8;
      k.box(o, m.copper, Math.cos(a) * r * .52, h / 2 + Math.sin(a) * r * .52, d / 2 + .004,
        r * .29, .009, .007).rotation.z = a;
    }
    k.peg(o, m.soot, 0, h / 2, d / 2 + .006, .32 * r, .009, 12).rotation.x = Math.PI / 2;
  }
  if (b.kind === "die" && w >= .19) {
    for (let x = -w / 2 + .056; x < w / 2 - .04; x += .045)
      k.box(o, m.iron, x, h, d / 2 - .032, .021, .0018, .006, .0007);
  }
}

function stack(k, root, b) {
  const m = k.mat, { x, z, h } = dimensions(b), r = b.radius;
  const o = k.group(root, x, 0, z);
  k.peg(o, m.black, 0, h * .5, 0, r * .955, h, 32, r * .87);
  k.peg(o, m.soot, 0, h, 0, r * .78, .005, 26);
  for (const y of [.051, .138, h * .45, h - .22, h - .073, h - .035]) {
    const m1 = y > h - .1 ? m.copper : m.iron;
    k.peg(o, m1, 0, y, 0, r, .039, 32);
    flat(k.ring(o, m.brass, 0, y, 0, r, .0073, 36, 6));
  }
  const step = Math.ceil(r * 46);
  for (let i = 0; i < step; i++) {
    const a = tau * i / step;
    const fin = k.box(o, m.iron, r * .94 * Math.sin(a), h * .47, r * .94 * Math.cos(a),
      .051, h * .66, .026, .006);
    fin.rotation.y = a;
    k.peg(o, m.brass, r * .91 * Math.sin(a), h, r * .91 * Math.cos(a), .015, .016, 6);
  }
  flat(k.ring(o, m.heat, 0, h - .146, 0, r * .91, .007, 39));
}

function grating(k, root, b) {
  const m = k.mat, { x, w, z, h, d, base } = dimensions(b);
  const o = k.group(root, x, base, z);
  for (const side of [-1, 1]) {
    k.box(o, m.iron, (w / 2 - .023) * side, h * .5, 0, .046, h, d, .005);
    k.box(o, m.brass, (w / 2 - .014) * side, h, 0, .012, .002, d);
  }
  const n = Math.ceil(d / .042);
  for (let i = 0; i < n; i++) {
    k.box(o, m.carbon, 0, h * .75, ((i + .5) / n - .5) * d, w - .08, h * .5, d / n - .009, .002);
  }
  for (let i = -2; i <= 2; i++) k.box(o, m.black, i * .058, h * .43, 0, .012, h * .51, d);
}

function ladle(k, root, b) {
  const m = k.mat, { x, z, base } = dimensions(b);
  const spoon = k.group(root, x, base, z);
  k.turn(spoon, m.silver, 0, 0, 0, [[0, .002], [.075, .002], [.099, .003], [.14, .013],
    [.166, .034], [.174, .041], [.172, .049], [.159, .042], [.139, .031], [.078, .018], [0, .018]], 56);
  flat(k.ring(spoon, m.edge, 0, .047, 0, .17, .0042, 55));
  flat(k.ring(spoon, m.heat, 0, .019, 0, .074, .0024, 47));
  k.box(spoon, m.brass, 0, .014, -.258, .069, .011, .25, .006);
  k.box(spoon, m.silver, 0, .022, -.322, .052, .007, .123, .003);
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12;
    k.box(spoon, m.copper, Math.sin(a) * .111, .026, Math.cos(a) * .111,
      .003, .002, .037).rotation.set(.0, a, 0, "YXZ");
  }
}

function parapet(k, root, b) {
  const m = k.mat, { x, z, w, d } = dimensions(b), side = d > w;
  const o = k.group(root, x, 0, z);
  if (side) o.rotation.y = Math.PI / 2;
  const length = Math.max(w, d), n = Math.ceil(length / .372);
  k.box(o, m.black, 0, .19, 0, length, .48, .198, .006);
  k.box(o, m.iron, 0, .439, 0, length, .022, .195, .006);
  for (const a of [-1, 1]) {
    k.box(o, m.brass, 0, .397, a * .099, length, .012, .004);
    for (let i = 0; i < n; i++) {
      const at = ((i + .5) / n - .5) * length;
      k.box(o, m.iron, at, .24, .096 * a, .036, .35, .016, .003);
    }
  }
}

// A casting wheel above the last course. Six flooded moulds; the last two
// are dark, with only hot metal in the seams. The crescent beyond is still
// the same night the thief left. The blade turns as the shadow moves.
function castingWheel(k, root) {
  const m = k.mat, centre = k.group(root, .25, 2.36, -4.29);
  const spokes = k.group(centre), moulds = k.group(centre), iris = k.group(centre, 0, 0, .31);
  for (const [r, size, metal] of [[1.74, .086, m.black], [1.63, .025, m.brass], [1.052, .093, m.iron],
    [.896, .031, m.heat], [.716, .037, m.brass]]) k.ring(spokes, metal, 0, 0, 0, r, size, 96);
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 16;
    k.box(spokes, m.iron, Math.cos(a) * 1.377, Math.sin(a) * 1.377, -.08,
      .776, .086, .121, .009).rotation.z = a;
    k.box(iris, m.black, Math.cos(a) * .81, Math.sin(a) * .81, .012 * (i % 2),
      .296, .17, .045, .01).rotation.z = a - .45;
    k.box(iris, m.edge, Math.cos(a) * .72, Math.sin(a) * .72, .036,
      .031, .092, .011).rotation.z = a - .45;
    if (i % 2) continue;
    const x = Math.cos(a) * 1.34, y = Math.sin(a) * 1.34;
    k.peg(moulds, m.black, x, y, .052, .241, .178, 24).rotation.x = Math.PI / 2;
    k.ring(moulds, m.brass, x, y, .16, .216, .021);
    k.ring(moulds, m.heat, x, y, .189, .176, .008, 28);
    if (i !== 12 && i !== 14) k.orb(moulds, m.light, x, y, .179, .164, 20);
  }
  k.orb(spokes, m.noon, 0, 0, 0, .788, 40);
  k.batch(spokes); k.batch(moulds); k.batch(iris);
  const blades = [];
  for (const side of [-1, 1]) {
    const a = k.group(centre, side * 1.04, 0, .766);
    k.box(a, m.carbon, 0, 0, 0, .84, 1.81, .11, .02);
    k.box(a, m.brass, -side * .392, 0, .065, .027, 1.79, .023, .008);
    for (let j = -3; j <= 3; j++) k.box(a, m.black, 0, j * .27, .076, .84, .084, .068, .01);
    k.batch(a);
    blades.push(a);
  }
  return (g, dt) => {
    const t = g.night.clock;
    moulds.rotation.z = t * .047;
    iris.rotation.z = -t * .084;
    const open = g.open("iris") || g.open("wick");
    const width = open ? 1.44 : g.changed ? .454 : 1.067;
    for (const blade of blades)
      blade.position.x += (Math.sign(blade.position.x) * width - blade.position.x) * (1 - Math.exp(-3.8 * dt));
  };
}

function furnaces(k, root, roll) {
  const m = k.mat;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * (3.65 + .69 * roll()), z = 4 - 1.5 * i;
      const h = 3.31 + 1.81 * roll();
      k.peg(root, m.black, x, .5 * h, z, .49, h, 16, .42);
      for (let j = 0; j < 4; j++) {
        const y = (j + .5) * .77;
        flat(k.ring(root, m.iron, x, y, z, .47, .049, 20, 6));
        flat(k.ring(root, m.heat, x, y + .081, z, .465, .021, 20, 6));
      }
      const a = side * 2.88;
      k.box(root, m.iron, a, h + .23, z, 1.75, .174, .23, .024);
      k.box(root, m.black, a, .5 * h, z, .144, h * 1.12, .157);
      const y = 1.54 + .68 * roll();
      k.rod(root, m.soot, [a - .28 * side, y, z], [a - .28 * side, h + .18, z], .026, 8);
      k.peg(root, m.brass, a - .28 * side, y, z, .21, .18, 22, .074);
      k.orb(root, m.noon, a - .28 * side, y - .181, z, .178);
    }
  }
  for (const z of [-2.57, -.85, 1.15, 2.79]) {
    for (const y of [3.83, 4.18]) k.box(root, m.black, 0, y, z, 7.16, .126, .182);
    for (let i = 0; i < 11; i++) k.box(root, m.iron, (i - 5) * .578, 4.02, z, .062, .65, .094)
      .rotation.z = i % 2 ? 1.04 : -1.04;
  }
  for (let x = -2; x <= 2; x++) {
    const u = x * 1.22;
    k.peg(root, m.black, u, .665, 4.05, .56, 1.33, 21);
    k.peg(root, m.heat, u, 1.34, 4.05, .55, .076, 22);
    k.orb(root, m.noon, u, 1.49, 4.05, .34);
    k.peg(root, m.iron, u, 2.18, 4.05, .41, .32, 20, .21);
    k.peg(root, m.soot, u, 3.18, 4.05, .11, 2, 21);
  }
}

function pour(k, root, g) {
  const m = k.mat, o = k.group(root, 1.27, 2.148, -1.761);
  k.peg(o, m.black, 0, .83, 0, .14, 1.77, 26);
  k.peg(o, m.iron, 0, -.034, 0, .224, .22, 26, .32);
  k.peg(o, m.copper, 0, -.193, 0, .067, .128, 26, .205);
  k.peg(o, m.heat, 0, -.267, 0, .064, .021, 20);
  for (const y of [.18, .24, .31]) flat(k.ring(o, m.brass, 0, y, 0, .15, .024));
  k.batch(o);
  const drops = [];
  for (let i = 0; i < 4; i++) drops.push(k.orb(o, i ? m.light : m.noon, 0, 0, 0, .016, 12));
  return () => {
    for (let i = 0; i < drops.length; i++) {
      const t = (g.night.clock * .52 + i * .028) % 1;
      const drop = drops[i];
      drop.visible = !g.changed && t < .78 && !g.progression.clues.includes(g.level.memory);
      drop.position.y = -.266 - t * t * 1.647;
      drop.scale.setScalar(i ? .53 : 1.4);
      drop.scale.y *= 1.64;
    }
  };
}

export function works(k, scenery, root, g) {
  const m = k.mat;
  m.carbon = k.metal(0x3b383c, .43, .64, 2.61, 1.29);
  m.heat = k.bare(0xff790e, 2.9);
  m.noon = k.bare(0xffdf83, 11);
  for (const b of g.level.boxes) {
    switch (b.kind) {
      case "stamp": case "anvil": case "oven": case "die": block(k, scenery, b); break;
      case "stack": stack(k, scenery, b); break;
      case "quay": parapet(k, scenery, b); break;
      case "grating": grating(k, scenery, b); break;
      case "bolt": {
        const { x, y, z, h } = dimensions(b);
        k.peg(scenery, m.iron, x, y, z, b.radius, h, 12);
        for (const height of [.036, h - .045])
          k.peg(scenery, m.brass, x, height, z, b.radius * 1.1, .057, 8);
        break;
      }
      case "bowl": ladle(k, scenery, b); break;
    }
  }
  const far = k.group(root);
  furnaces(k, far, random(g.seed ^ 8350));
  k.batch(far);
  for (const mesh of far.children) mesh.castShadow = mesh.receiveShadow = false;
  const wheel = castingWheel(k, root), drops = pour(k, root, g);
  return (dt) => {
    wheel(g, dt);
    drops();
  };
}
