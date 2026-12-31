// Two paper ferries on slots in a singing box. The backcloth and the apron
// are part of the shelf. Only the cut-outs, winding key and tines move.
import * as T from "three";
import { chiming, notes, TINES, TUNE } from "../ferry.js";
import { brass, bronze, linen, tar, HALF, PI, TURN, workshop } from "./workshop.js";

const paper = (shop, outline, at, color) => {
  const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(.001 * x, .001 * y)));
  shop.cast(new T.ShapeGeometry(shape), at, color, "paint");
};

function proscenium(b) {
  const cherry = 0x9a4635, enamel = 0x285155;
  b.box([0, .027, .015], [.348, .052, .123], 0xc38651, "wood", .005);
  b.box([0, .112, -.041], [.339, .135, .016], linen, "plank");
  b.box([0, .112, -.032], [.319, .125, .003], 0x1d3756, "paint");
  b.box([0, .018, .077], [.316, .028, .005], enamel, "paint", .001);
  b.box([0, .045, .078], [.315, .012, .006], cherry, "paint");
  for (const sign of [-1, 1]) {
    // Shelf brackets bent from a pair of flat hairpins.
    b.box([sign * .141, -.027, -.055], [.016, .112, .016], 0xe8c68f, "wood");
    b.rod([sign * .141, -.07, -.046], [sign * .141, .003, .052], .005, bronze);
    b.knob([sign * .141, -.074, -.044], .005, brass);
    b.box([sign * .165, .111, .016], [.015, .137, .113], cherry, "plank", .003);
    b.disc([sign * .151, .111, .071], .009, .128, bronze, "metal", [], 9, .006);
    for (const y of [.049, .169]) b.disc([sign * .151, y, .071], .012, .009, brass, "metal", [], 12);
    for (let i = 0; i < 3; ++i) {
      const x = sign * (.14 - .017 * i);
      b.box([x, .012, .081], [.007, .009, .004], brass, "metal", .0007, [0, 0, PI / 4]);
    }
  }
  b.box([0, .181, .004], [.354, .012, .141], 0xd7a76e, "wood", .003);
  b.box([0, .171, .074], [.346, .015, .005], enamel, "paint");
  for (let i = -8; i <= 8; ++i) {
    b.disc([i * .018, .164, .073], .009, .004, i % 2 ? cherry : linen, "paint", [HALF], 12);
    b.knob([i * .018, .162, .076], .0018, brass, "metal", [], 6);
  }
  for (let i = 0; i < 30; ++i) {
    const x = (b.rand() - .5) * .3, y = .097 + .069 * b.rand();
    if (Math.hypot(x - .067, y - .133) < .029) continue;
    const h = .001 + .0024 * b.rand();
    b.box([x, y, -.029], [h * .77, h * 1.6, .001], linen, "paint", 0, [0, 0, PI / 4]);
  }
  // A crescent snipped from the lid of the brass pot.
  b.disc([.067, .133, -.028], .018, .002, 0xffcd70, "paint", [HALF], 24);
  b.disc([.061, .138, -.026], .0174, .002, 0x1d3756, "paint", [HALF], 24);
  b.box([0, .024, .081], [.174, .022, .005], tar, "paint");
  for (let i = 0; i < TINES.length; ++i) {
    const x = (i - 2.5) * .027;
    b.box([x, .024, .084], [.019, .019, .002], brass, "metal", .001);
    b.knob([x, .039, .081], [.0015, .0015, .001], brass, "metal", [], 6);
  }
}

function skiff(coat, red) {
  const b = workshop(coat, red ? 111 : 222);
  const tone = red ? 0xd44626 : 0x409fba;
  // Fold lines are separate faces so that they catch the candle differently.
  paper(b, [[-40, 10], [36, 9], [21, -7], [-20, -7]], [0, 0, 0], linen);
  paper(b, [[-40, 10], [-3, -6], [-21, -7]], [0, 0, .0004], tone);
  paper(b, [[-5, -6], [36, 9], [21, -7]], [0, 0, .0005], tone);
  paper(b, [[-14, 9], [0, 19], [13, 9]], [0, 0, -.001], 0xe09a45);
  b.rod([-.002, .008, -.002], [-.002, .059, -.002], .0012, 0xcbae82, "paint", .0008, 4);
  paper(b, [[-29, 13], [-6, 48], [-5, 14]], [0, 0, -.002], 0xffe5af);
  paper(b, [[1, 46], [1, 12], [23, 16], [16, 33]], [0, 0, -.002], linen);
  paper(b, [[1, 46], [7, 27], [1, 12]], [0, 0, -.0016], 0xf0b275);
  paper(b, [[-2, 61], [16, 57], [-2, 53]], [0, 0, -.0015], tone);
  return b.assemble(red ? "Keeper’s ferry" : "Visitor’s ferry");
}

function waves(coat, far) {
  const b = workshop(coat, 37);
  const shade = far ? 0x437a83 : 0x285567;
  const froth = far ? 0x97c3ae : 0xa5b997;
  for (let i = -5; i <= 5; ++i) {
    const x = i * .027;
    paper(b, [[-14, -17], [-14, -3], [-6, -2], [1, 2], [7, 4], [11, 4], [12, 2], [7, 1],
      [12, -2], [14, -3], [14, -17]], [x, 0, 0], shade);
    paper(b, [[-4, -1], [4, 4], [11, 4], [12, 2], [7, 2]], [x, 0, .0004], froth);
  }
  return b.assemble("Folded water");
}

function crank(coat) {
  const b = workshop(coat, 18);
  b.disc([0, 0, 0], .013, .006, bronze, "metal", [HALF]);
  for (const i of [-1, 1]) b.ring([.012 * i, 0, .005], .008, .0024, brass, "metal", [], 14);
  b.box([0, 0, .005], [.011, .006, .004], brass, "metal");
  return b.assemble("Wind");
}

export function theatre(shop, coat) {
  const b = shop.sub([.139, .146, 3.298], [0, .1]);
  proscenium(b);
  const red = b.add(skiff(coat, true), [0, .069, .034]);
  const blue = b.add(skiff(coat, false), [0, .077, .005]);
  const far = b.add(waves(coat, true), [0, .076, -.018]);
  const here = b.add(waves(coat, false), [0, .065, .05]);
  const key = b.add(crank(coat), [.12, .031, .084]);
  // One draw for the six little square needles. The effect lasts longer
  // than an audible attack, so that it reads even with the mixer down.
  const tines = new T.InstancedMesh(new T.BoxGeometry(.015, .015, .003),
    new T.MeshBasicMaterial(), TINES.length);
  const mat = new T.Matrix4(), color = new T.Color();
  const last = new Float32Array(TINES.length);
  b.add(tines, [0, .024, .087]);
  let mask = -1, animate = false;
  const strike = ({ when, key }) => { last[key] = when; };
  return ({ ferry, profile, home, line }) => {
    const pins = ferry ? ferry.a | ferry.b : notes(profile);
    // Two recovered pieces restore the answer even for a lone player.
    const both = ferry ? ferry.together !== undefined || ferry.echo : home.seated.length === 2;
    const first = ferry?.first ?? line.id ?? "a";
    red.visible = both || first !== "b";
    blue.visible = both || first === "b";
    if (!ferry && !animate && mask === pins) return;
    mask = pins;
    animate = !!ferry;
    const t = ferry?.elapsed ?? 0;
    const travel = .5 - .5 * Math.cos(t / TUNE * TURN);
    const tide = Math.sin(3.45 * t);
    const rise = ferry?.together !== undefined && !ferry.echo ? T.MathUtils.smoothstep(t - ferry.together, 0, .42) : 1;
    red.scale.setScalar(first === "a" ? 1 : rise);
    blue.scale.setScalar(first === "b" ? 1 : rise);
    red.position.set(-.092 + .179 * travel, .003 * tide, 0);
    red.rotation.z = .08 * tide;
    blue.position.set(.092 - .179 * travel, -.003 * tide, 0);
    blue.rotation.z = -.08 * tide;
    here.position.set(.006 * Math.sin(3.45 * t + .67), .0015 * tide, 0);
    far.position.set(-.006 * tide, -.0018 * tide, 0);
    key.rotation.z = -.4 - 2 * TURN * t / TUNE;
    last.fill(-1);
    if (ferry) chiming(ferry, t - .41, t, strike);
    for (let i = 0; i < TINES.length; ++i) {
      const lit = Math.max(0, 1 - (t - last[i]) / .41);
      const kept = mask & 1 << i;
      color.setHex(kept ? 0xd5743e : 0x462b1c);
      if (ferry?.b & 1 << i) color.setHex(ferry.a & 1 << i ? 0xe7bc65 : 0x5d99aa);
      color.r += lit; color.g += lit * .77; color.b += lit * .46;
      tines.setColorAt(i, color);
      tines.setMatrixAt(i, mat.makeTranslation((i - 2.5) * .027, .005 * lit, .0018 * lit));
    }
    tines.instanceMatrix.needsUpdate = tines.instanceColor.needsUpdate = true;
  };
}
