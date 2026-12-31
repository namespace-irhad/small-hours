// Common household things, kept close to their original size. A mug has
// 9 cm between its lips, a teaspoon fits either the kitchen or a whole bed.
import * as T from "three";
import { HALF, PI, TURN, bronze, brass, cord, iron, linen, silver, tar } from "./workshop.js";
import { button, spool } from "./pieces.js";

const enamel = 0x628f89, ivory = 0xefdaa9, wheat = 0xe8bd70, husk = 0xb78440;

function turn(b, profile, tone, finish = "metal", detail = 22) {
  const points = profile.map((p) => new T.Vector2(...p));
  b.cast(new T.LatheGeometry(points, detail), [0, 0, 0], tone, finish);
}

// The second cup has gone cold.
export function teacup(b, opposite = false) {
  const tone = opposite ? 0xb75140 : enamel;
  turn(b, [[0.007, 0], [0.011, 0.003], [0.014, 0.011], [0.014, 0.019], [0.012, 0.019],
    [0.012, 0.011], [0.009, 0.004], [0, 0.003]], tone, "paint", 14);
  b.ring([0, 0.019, 0], 0.013, 0.0011, brass, "metal", [HALF], 14);
  b.ring([0.015, 0.011, 0], 0.006, 0.0015, ivory, "paint", [], 10);
  if (!opposite) {
    b.disc([0, 0.014, 0], 0.012, 0.0015, 0x603921, "paint", [], 14);
    b.ring([0, 0.015, 0], 0.0112, 0.0005, wheat, "paint", [HALF], 12, 1.92);
  }
}

function oat(b, x, z, height, angle, shade) {
  const c = b.sub([x, 0.027, z], [0.15 * Math.sin(x * 1800), b.rand() * TURN, angle]);
  const bend = 0.018 * Math.cos(z * 71);
  const point = (u) => [bend * u * u, height * u, 0.005 * Math.sin(PI * u)];
  c.wire([point(0), point(0.45), point(0.78), point(1)], 0.0014, shade, "paint", 8, 4);
  for (let i = 0; i < 8; i++) {
    const [x, y, z] = point(0.72 + i * 0.038), d = i % 2 ? 1 : -1;
    const end = [x + d * 0.009, y + 0.014, z + i % 3 * 0.0019];
    c.rod([x, y, z], end, 0.0035, i % 3 ? shade : wheat, "paint", 0.0012, 5);
    c.rod(end, [x + d * 0.014, y + 0.03, z], 0.00067, wheat, "paint", 0.00015, 3);
  }
  // The narrow greenish blade has folded on itself.
  const [u, v, w] = point(0.54);
  const leaf = new T.PlaneGeometry(1, 1, 2, 7);
  const { position } = leaf.attributes;
  for (let j = 0; j < 8; j++) for (let k = 0; k < 3; k++) {
    const t = j / 7, edge = Math.sin(t * PI) * (k - 1);
    position.setXYZ(3 * j + k, 0.061 * t, 0.037 * Math.sin(t * 2.6) + 0.004 * Math.abs(edge), edge * 0.007);
  }
  leaf.computeVertexNormals();
  c.cast(leaf, [u, v, w], 0xa69051, "paint");
}

function grain(shop) {
  const c = shop.sub([0.228, 0, 3.381], [0, 0.46]);
  // A broken tea mug. The bottom of the loop and a shard are still attached.
  turn(c, [[0, 0.004], [0.023, 0.004], [0.026, 0], [0.031, 0.001], [0.032, 0.007], [0.037, 0.012],
    [0.044, 0.028], [0.046, 0.055], [0.046, 0.078], [0.042, 0.078], [0.041, 0.04],
    [0.036, 0.022], [0.027, 0.01], [0, 0.01]], enamel, "paint", 28);
  c.wire([[-0.045, 0.066, 0], [-0.058, 0.071, 0], [-0.068, 0.052, 0.001]], 0.005, ivory, "paint", 9);
  c.wire([[-0.066, 0.039, 0], [-0.055, 0.027, 0.001], [-0.041, 0.02, 0]], 0.005, ivory, "paint", 9);
  for (const y of [0.066, 0.071, 0.078]) c.ring([0, y, 0], 0.0459, 0.0012, y === 0.071 ? brass : ivory, "metal", [HALF], 25);
  // A crack laid in with gold wire by somebody fond of this cup.
  const crack = [[-0.003, 0.079, 0.046], [0.007, 0.063, 0.0456], [0.003, 0.056, 0.046], [0.017, 0.049, 0.042],
    [0.011, 0.036, 0.044], [0.016, 0.026, 0.041]];
  for (let k = 1; k < crack.length; k++) c.rod(crack[k - 1], crack[k], 0.0012, brass, "metal", 0.00095, 4);
  for (let i = 0; i < 10; i++) {
    const a = i * TURN / 10 + 0.38;
    const mark = c.sub([0.0457 * Math.sin(a), 0.05, 0.0457 * Math.cos(a)], [0, a, 0.73]);
    mark.box([0, 0, 0], [0.007, 0.007, 0.0015], ivory, "paint", 0);
  }
  c.disc([0, 0.045, 0], 0.041, 0.015, 0x674328, "earth", [], 20);
  for (let i = 0; i < 8; i++) {
    const x = 0.018 * Math.sin(i * 2.4), z = 0.017 * Math.cos(i * 2.4);
    oat(c, x, z, 0.167 + c.rand() * 0.095, -0.39 + 0.124 * i, i % 3 ? husk : wheat);
  }
}

export function windowSill(b) {
  b.box([0, -0.146, 0.03], [0.313, 0.018, 0.085], 0xd7bb8a, "wood", 0.003);
  for (const x of [-0.12, 0.12]) {
    b.rod([x, -0.194, -0.042], [x, -0.156, 0.059], 0.0046, bronze);
    b.knob([x, -0.15, 0.071], 0.0032, iron);
  }
  for (let i = 0; i < 16; i++) {
    const a = TURN * i / 16;
    b.knob([0.139 * Math.sin(a), 0.139 * Math.cos(a), 0.029], 0.0034, i % 2 ? iron : brass, "metal", [], 6);
  }
  const latch = b.sub([0.02, -0.133, 0.037], [0, 0, -0.32]);
  latch.box([0, 0, 0], [0.034, 0.016, 0.006], bronze, "metal");
  latch.knob([-0.011, 0, 0.007], 0.004, brass);
  latch.rod([-0.011, 0, 0.005], [0.023, 0.024, 0.01], 0.002, brass, "metal", 0.003);
  const c = b.sub([-0.097, -0.136, 0.042]);
  turn(c, [[0.012, 0], [0.017, 0.023], [0.018, 0.028], [0.017, 0.031], [0.014, 0.03],
    [0.013, 0.014], [0.008, 0.003]], bronze, "metal", 14);
  c.ring([0, 0.029, 0], 0.0178, 0.0013, brass, "metal", [HALF], 16);
  c.knob([0, 0.03, 0], [0.016, 0.012, 0.0155], 0x9b422e, "sack");
  for (const [x, h, tone] of [[0.014, 0.07, enamel], [-0.02, 0.08, cord], [-0.002, 0.087, linen]]) {
    c.rod([0, 0.025, 0], [x, h, x * 0.5], 0.00067, silver, "metal", 0.00091, 4);
    c.knob([x, h, x * 0.5], 0.0044, tone, "paint", [], 7);
  }
  // Two short lengths of the same twine folded into the groove in the sill.
  b.wire([[-0.108, -0.102, 0.053], [-0.086, -0.132, 0.071], [-0.066, -0.132, 0.054],
    [-0.048, -0.14, 0.076], [-0.031, -0.224, 0.092], [0.02, -0.306, 0.083],
    [0.051, -0.31, 0.069], [0.075, -0.31, 0.081]], 0.0014, cord, "paint", 23, 4);
}

function kindling(shop) {
  const b = shop.sub([1.349, 0, 3.36], [0, -0.45]);
  // Repurpose two small spines and a paste pot for salvaged kitchen matches.
  for (let k = 0; k < 3; k++) {
    const y = k * 0.024;
    b.box([0, y + 0.012, 0], [0.186, 0.0235, 0.113], k % 2 ? enamel : 0xb37b48, "sack", 0.003, [0, 0.08 * k]);
    b.box([0, y + 0.012, 0.01], [0.18, 0.014, 0.101], 0xd8be8d, "plaster", 0, [0, 0.08 * k]);
    b.box([0.087, y + 0.012, 0], [0.014, 0.0235, 0.116], k % 2 ? 0x55624d : 0x834639, "sack", 0.002, [0, 0.08 * k]);
  }
  const c = b.sub([0.025, 0.072, 0.004], [0, 0.05]);
  c.disc([0, 0.013, 0], 0.044, 0.026, 0x8b502d, "wood", [], 23, 0.047);
  c.disc([0, 0.028, 0], 0.048, 0.005, 0xe4af5b, "metal", [], 23);
  c.disc([0, 0.031, 0], 0.042, 0.003, 0x51281e, "paint");
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399, l = 0.114 + b.rand() * 0.086;
    const stick = c.sub([0.021 * Math.sin(a), 0.02, 0.021 * Math.cos(a)], [0.08 + 0.31 * Math.cos(a), a, -0.28 * Math.sin(a)]);
    stick.box([0, l * 0.5, 0], [0.008, l, 0.008], 0xd6b081, "wood", 0);
    stick.knob([0, l, 0], [0.0068, 0.0108, 0.0068], i % 4 === 2 ? tar : 0xa13421, "paint", [], 8);
  }
  spool(b, [-0.052, 0.073, 0.032], 0.028, 0.045, 0xc2a26b);
  button(b, [-0.014, 0.073, 0.047], 0.012, 0xa66555);
  b.wire([[-0.075, 0.091, 0.039], [-0.092, 0.074, 0.014], [-0.105, 0.021, 0.005],
    [-0.11, 0.001, 0.039], [-0.09, 0.001, 0.088], [-0.041, 0.001, 0.101]], 0.0016, 0xc2a26b, "paint", 20, 4);
}

export function salvage(shop) {
  grain(shop);
  kindling(shop);
}
