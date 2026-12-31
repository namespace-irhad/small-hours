// One set of little physical finds, for the distant floors, the drawer
// and the single key on the wrong side of the shutter.
import * as T from "three";
import { brass, bronze, cord, iron, silver, linen, HALF, PI, TURN } from "./workshop.js";

export function key(b) {
  b.ring([-0.029, 0.004, 0], 0.013, 0.0032, brass, "metal", [HALF]);
  b.ring([-0.029, 0.004, 0], 0.0095, 0.0009, bronze, "metal", [HALF]);
  b.rod([-0.018, 0.004, 0], [0.046, 0.004, 0], 0.003, brass);
  for (const x of [-0.014, -0.011, 0.021, 0.043]) b.disc([x, 0.004, 0], 0.0043, 0.002, bronze, "metal", [0, 0, HALF], 10);
  b.box([0.033, 0.004, 0.005], [0.015, 0.004, 0.009], brass, "metal", 0.00055);
  b.box([0.039, 0.004, 0.012], [0.0045, 0.004, 0.006], brass, "metal", 0.00045);
  b.box([0.025, 0.004, 0.012], [0.0045, 0.004, 0.009], brass, "metal", 0.00045, [0, -0.56, 0]);
  b.rod([0.0225, 0.004, 0.015], [0.019, 0.004, 0.013], 0.0018, brass);
}

export function coin(b, at, turn = 0, r = 0.012) {
  const c = b.sub(at, [0, turn, 0]);
  c.disc([0, 0, 0], r, 0.002, brass, "metal", [], 16);
  c.ring([0, 0.001, 0], r * 0.79, 0.00053, bronze, "metal", [HALF], 16);
  for (const z of [-0.003, 0.003]) c.rod([-0.002, 0.001, 0], [0.002, 0.001, z], 0.0008, bronze, "metal", 0.00065, 4);
}

export function button(b, at, r, tone, rot = []) {
  const c = b.sub(at, rot);
  c.disc([0, r * 0.1, 0], r, r * 0.2, tone, "paint", [], 16);
  c.ring([0, r * 0.2, 0], r * 0.86, r * 0.092, tone, "paint", [HALF], 16);
  for (const x of [-0.23, 0.23]) for (const z of [-0.23, 0.23]) {
    c.disc([r * x, r * 0.204, r * z], 0.105 * r, 0.0002, 0x271710, "paint", [], 7);
  }
  c.rod([-0.23 * r, 0.22 * r, -0.23 * r], [0.23 * r, 0.22 * r, 0.23 * r], r * 0.042, linen, "paint");
}

export function spool(b, at, radius, high, tone, rot = []) {
  const c = b.sub(at, rot), r = radius;
  c.disc([0, high * 0.5, 0], r * 0.82, high * 0.84, tone, "paint");
  for (const y of [0.055, 0.945]) c.disc([0, y * high, 0], r, 0.11 * high, linen, "wood");
  c.disc([0, high * 1.003, 0], r * 0.31, 0.0005, 0x241605, "paint", [], 12);
  for (let i = 0; i < 10; i++) {
    c.ring([0, high * (0.14 + i * 0.08), 0], r * 0.82, 0.046 * high, tone, "paint", [HALF, 0, Math.sin(i * 4.3) * 0.04], 14);
  }
}

export function wax(b, at, r, height, tone = 0xeac788, surface = "paint") {
  const c = b.sub(at);
  c.disc([0, height * 0.5, 0], r, height, tone, surface, [], 18, r * 0.86);
  c.knob([0, 0.001, 0], [r * 1.3, 0.002, r * 1.25], tone, surface, [], 14);
  c.ring([0, height * 0.96, 0], r * 0.72, r * 0.18, tone, surface, [HALF], 15);
  c.rod([0, height, 0], [0.001, height + 0.006, 0], 0.0012, 0x1b100b, "paint", 0.00065, 5);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.41, h = height * (0.15 + c.rand() * 0.53);
    c.knob([0.87 * r * Math.sin(a), height - h * 0.5, r * 0.87 * Math.cos(a)],
      [r * 0.14, h * 0.5, r * 0.18], tone, surface, [], 7);
  }
}

function spoon(b) {
  const bowl = new T.SphereGeometry(1, 16, 9, 0, TURN, HALF, HALF);
  bowl.scale(0.028, 0.011, 0.017);
  b.cast(bowl, [-0.046, 0.011, 0], silver, "metal");
  for (const t of [-1, 1]) b.wire([[-0.019, 0.011, 0], [0.004, 0.013, 0.001 * t],
    [0.049, 0.008, 0.002 * t], [0.07, 0.004, 0.003 * t]], 0.002, silver, "metal");
  b.knob([0.067, 0.004, 0], [0.012, 0.0025, 0.007], silver);
  b.ring([0.071, 0.0063, 0], 0.003, 0.0005, iron, "metal", [HALF], 10);
}

function shard(b) {
  const rim = [[-0.033, -0.014], [-0.021, -0.03], [0.019, -0.024], [0.03, -0.012],
    [0.017, 0.019], [-0.007, 0.025], [-0.014, 0.021], [-0.02, 0.025]];
  const form = new T.Shape(rim.map((v) => new T.Vector2(...v)));
  const piece = new T.ExtrudeGeometry(form, { depth: 0.002, bevelSize: 0.0009, bevelThickness: 0.001, bevelSegments: 1 });
  b.cast(piece, [0, 0.002, 0], 0x9ec1cb, "metal", [-HALF]);
  const cracks = [[[-0.006, 0.029], [0.002, 0.012], [0, 0.003], [0.009, -0.017]],
    [[0, 0.003], [-0.021, 0.013]], [[0.002, 0.012], [0.01, 0.012], [0.026, 0.006]]];
  for (const line of cracks) b.wire(line.map(([x, z]) => [x, 0.0042, z]), 0.00049, 0x252c2f, "paint", line.length * 2, 3);
}

export function find(b, id, at = [0, 0, 0], turn = []) {
  const c = b.sub(at, turn);
  switch (id) {
    case "brass_key": return key(c);
    case "mirror_shard": return shard(c);
    case "red_thread":
      spool(c, [0, 0, 0], 0.0145, 0.032, 0xbd3720);
      return c.wire([[0.009, 0.021, 0.01], [0.021, 0.001, 0.013], [0.027, 0.001, 0.023],
        [0.014, 0.001, 0.031], [0.022, 0.001, 0.034]], 0.0008, cord);
    case "copper_wire":
      for (let i = 0; i < 5; i++) c.ring([0, 0.0023 + i * 0.002, 0], 0.016 + 0.001 * Math.sin(i * 1.4), 0.0012, 0xcd7041, "metal", [HALF, 0.08 * i], 19);
      return c.wire([[0.014, 0.011, 0], [0.011, 0.012, 0.012], [0.003, 0.014, 0.019], [0.013, 0.017, 0.025]], 0.0012, 0xdf804c, "metal");
    case "wax": return wax(c, [0, 0, 0], 0.013, 0.018);
    case "silver_spoon": return spoon(c);
  }
}
