import * as T from "three";
import { camera } from "./obscura.js";
import { random } from "../measure.js";
import { dimensions } from "./fixtures.js";
import { wallPieces } from "./threshold.js";
import { block, blade, flue } from "./press.js";
import { carousel, daylight, pour, pressLine } from "./daylight.js";
import { stamper } from "./stamper.js";
import { hoist } from "./hoist.js";

const tau = Math.PI * 2;
const flat = (mesh) => { mesh.rotation.x = Math.PI / 2; return mesh; };

// The stacks stand above the press shoes.

function stack(k, root, b) {
  const m = k.mat, { x, z, h } = dimensions(b), r = b.radius;
  const o = k.group(root, x, 0, z);
  k.peg(o, m.black, 0, h * .5, 0, r * .955, h, 32, r * .87);
  k.peg(o, m.soot, 0, h, 0, r * .78, .005, 26);
  for (const y of [.051, .138, h * .45, h - .22, h - .073, h - .035]) {
    const m1 = y > h - .1 ? m.copper : m.iron;
    k.peg(o, m1, 0, y, 0, r, .039, 32);
    flat(k.ring(o, m.brass, 0, y + .018, 0, r - .006, .006, 36, 6));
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
  k.turn(spoon, m.silver, 0, 0, 0, [[0, .0004], [.092, .0004], [.112, .003], [.144, .008],
    [.166, .013], [.174, .016], [.173, .02], [.159, .021], [.139, .019], [.078, .018], [0, .018]], 56);
  flat(k.ring(spoon, m.edge, 0, .019, 0, .17, .0028, 55));
  flat(k.ring(spoon, m.copper, 0, .019, 0, .145, .0015, 47));
  k.box(spoon, m.brass, 0, .0099, -.274, .069, .018, .255, .006);
  k.box(spoon, m.silver, 0, .017, -.322, .052, .005, .123, .002);
  for (let i = 0; i < 24; i++) {
    const a = tau * i / 24;
    k.box(spoon, i % 2 ? m.copper : m.brass, Math.sin(a) * .114, .019, Math.cos(a) * .114,
      .003, .002, i % 2 ? .027 : .043).rotation.set(.0, a, 0, "YXZ");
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

// Rows of suspension bells receive the next casting.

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
      flat(k.ring(root, m.black, a - .28 * side, y - .212, z, .193, .012, 21, 6));
      flat(k.ring(root, m.copper, a - .28 * side, y - .347, z, .108, .018, 21, 6));
      for (const v of [-1,1])
        k.rod(root, m.soot, [a - .28 * side, y - .082, z + .184 * v],
          [a - .28 * side, y - .352, z + .112 * v], .011, 6);
    }
  }
  for (const z of [-2.57, -.85, 1.15, 2.79]) {
    for (const y of [3.83, 4.18]) k.box(root, m.black, 0, y, z, 7.16, .126, .182);
    for (let i = 0; i < 11; i++) k.box(root, m.iron, (i - 5) * .578, 4.02, z, .062, .65, .094)
      .rotation.z = i % 2 ? 1.04 : -1.04;
  }
}

// The controls are reachable at the base of the real moving parts.

export function works(k, scenery, root, g) {
  const m = k.mat, time = { value: g.night.clock };
  m.carbon = k.metal(0x202b3a, .42, .71, 3.31, 1.29);
  m.black.color.setHex(0x141c27);
  m.iron.color.setHex(0x616573);
  m.soot.color.setHex(0x111424);
  m.ember = k.bare(0xff6a18, 1.94);
  m.heat = k.bare(0xff790e, 2.9);
  m.noon = daylight(k, time);
  for (const b of g.level.boxes) {
    switch (b.kind) {
      case "stamp": case "anvil": case "oven": case "die": block(k, scenery, b); break;
      case "stack": stack(k, scenery, b); break;
      case "quay":
        for (const part of wallPieces(b, g.level.exits)) parapet(k, scenery, part);
        break;
      case "grating": grating(k, scenery, b); break;
      case "bolt": {
        const { x, y, z, h } = dimensions(b);
        k.peg(scenery, m.iron, x, y, z, b.radius, h, 12);
        for (const height of [.036, h - .045])
          k.peg(scenery, m.brass, x, height, z, b.radius * 1.1, .057, 8);
        break;
      }
      case "bowl": ladle(k, scenery, b); break;
      case "blade": blade(k, scenery, b); break;
      case "flue": flue(k, scenery, b); break;
    }
  }
  if (g.level.station) camera(k,scenery,g.level);
  const far = k.group(root);
  furnaces(k, far, random(g.seed ^ 8350));
  const line = pressLine(k, far, root, time);
  k.batch(far, k.fixed.keep);
  for (const mesh of far.children) mesh.castShadow = mesh.receiveShadow = false;
  const wheel = carousel(k, k.group(root, .25, 2.36, -4.29), time,
    g.progression.clues.includes("tide_ring"));
  const drops = pour(k, scenery, root, g, time);
  const chains = hoist(k, scenery, root, g);
  const jaws = stamper(k,scenery,root,g);
  return () => {
    time.value = g.night.clock;
    wheel(g);
    drops();
    chains();
    jaws();
    line();
  };
}
