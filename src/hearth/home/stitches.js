// Reclaimed textiles. The same pattern runs over the folds, around the end
// of each scarf and under the hem. Piece colours bake into the sack batch.
import * as T from "three";
import { linen, HALF, PI, bronze, brass, cord } from "./workshop.js";
import { button } from "./pieces.js";

const damson = 0xa54230, faded = 0xbb6443, denim = 0x456677, honey = 0xe7af63;
const bell = (x) => Math.exp(-x * x);
const origin = [0, 0, 0];

function cloth(b, nx, ny, width, length, drape, pattern) {
  const surface = new T.PlaneGeometry(1, 1, nx, ny);
  const { position, uv } = surface.attributes;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, k = j * (nx + 1) + i;
    position.setXYZ(k, ...drape(u, v));
    uv.setXY(k, u * width / 0.148, v * length / 0.148);
  }
  surface.computeVertexNormals();
  // Retain smooth normals while giving adjacent checks a crisp boundary.
  const folded = surface.toNonIndexed();
  const dye = new T.BufferAttribute(new Float32Array(folded.attributes.position.count * 3), 3);
  const c = new T.Color();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    c.setHex(pattern(i, j));
    const shade = 0.92 + b.rand() * 0.08;
    for (let k = 0; k < 6; k++) dye.setXYZ((j * nx + i) * 6 + k, c.r * shade, c.g * shade, c.b * shade);
  }
  folded.setAttribute("color", dye);
  b.cast(folded, origin, 0xffffff, "sack");
}

// A woollen wrap, unpicked at one end to mend the smaller one on the rail.
export function blanket(b) {
  function cover(u, v, lift = 0) {
    const x = (u - 0.5) * 0.289, z = (v - 0.5) * 0.35;
    const curl = Math.max(0, Math.abs(z) - 0.09), fold = 0.024 * bell((x + 0.102 + 0.06 * z) / 0.016);
    const gathers = 0.004 * Math.sin(142 * x + 19 * z) + 0.003 * Math.sin(z * 81 + 2.2 * u) +
      0.009 * bell((x - 0.04 + 0.23 * z) / 0.03) * Math.sin(74 * z - 1.5);
    return [x + 0.055 + 0.006 * Math.cos(z * 27) - 0.009 * Math.sin(26 * z) * u,
      0.115 + fold + gathers - 10.7 * curl * curl - 0.019 * u ** 6 + lift,
      z - Math.sign(z) * curl * 0.53 + gathers * 0.7];
  }
  cloth(b, 42, 44, 0.289, 0.35, cover, (x, y) => {
    const dx = Math.min(41 - x, x), dy = Math.min(43 - y, y);
    if (dy === 1 || dx === 2) return honey;
    if (dy === 3 || dx === 5) return denim;
    if (dx === 4 || dy === 2) return 0xb8825d;
    if (x === 13 || x === 30 || y === 11 || y === 32) return 0xce7854;
    if (x < 6 || y === 0) return 0x973a28;
    return ((x / 4 | 0) + (y / 4 | 0)) % 2 ? 0x984230 : 0xaa5037;
  });
  for (let n = 0; n < 32; n++) {
    const x = (n + 0.5) / 32, [a, h, z] = cover(x, 0);
    b.rod([a, h + 0.001, z], [a - 0.003, Math.max(0.001, h - 0.007 - b.rand() * 0.011), z - 0.003],
      0.0012, n % 2 ? linen : honey, "sack", 0.0007, 4);
  }
  for (let i = 1; i <= 22; i++) {
    const v = i / 24;
    b.rod(cover(0.171, v - 0.011, 0.0013), cover(0.174, v + 0.01, 0.0013), 0.001, linen, "paint", 0.0007, 4);
  }
  button(b, cover(0.798, 0.32, 0.002), 0.014, 0xc99963, [0.16, 0.67, -0.24]);
}

function scarf(b, short, blue) {
  const w = short ? 0.056 : 0.075, h = short ? 0.134 : 0.204;
  const ground = blue ? denim : damson;
  function drape(u, v) {
    const fold = 0.0043 * Math.sin(11 * u + 1.3 * v) + 0.0028 * Math.sin(25 * u - 1.7 * v);
    return [(u - 0.5) * w * (0.55 + 0.45 * Math.sin(v * 3 + 0.31)) + 0.013 * Math.sin(4.6 * v),
      -h * v - (u - 0.5) * (0.016 * v) + 0.005 * Math.cos(u * 5) * v ** 2,
      0.009 + fold + 0.007 * Math.cos(7 * v)];
  }
  cloth(b, 10, 21, w, h, drape, (i, j) => {
    if (j === 19 || j === 15) return honey;
    if (j === 17) return i % 3 === 0 ? linen : blue ? faded : denim;
    return i === 1 || i === 8 ? (blue ? 0x699199 : faded) : ground;
  });
  for (let i = 0; i < 11; i++) {
    const [x, y, z] = drape(i / 10, 1);
    b.rod([x, y, z], [x + b.rand() * 0.004, y - 0.008 - b.rand() * 0.009, z + 0.004], 0.0016,
      i % 3 ? ground : honey, "sack", 0.001, 4);
  }
  b.knob([0, 0.004, 0.012], [w * 0.39, 0.016, 0.014], ground, "sack", [], 12);
}

function mendingRail(shop) {
  const rail = shop.sub([0.217, 0.362, 4.686], [0, PI, -0.029]);
  rail.box([0, 0, -0.009], [0.391, 0.042, 0.039], 0xc4a180, "plank", 0.005);
  for (const x of [-0.147, -0.046, 0.062, 0.148]) {
    rail.rod([x, 0, 0], [x, 0.013, 0.055], 0.0064, linen, "wood", 0.005, 8);
    rail.knob([x, 0.013, 0.054], 0.009, brass);
    if (x < -0.07 || x > 0.08) rail.knob([x * 1.21, 0, 0.011], 0.0036, bronze);
  }
  // The far hook still has a loop, its scarf hung nearer the sleeper.
  scarf(rail.sub([-0.147, 0.012, 0.012], [0, 0.1, -0.05]), true, false);
  scarf(rail.sub([0.062, 0.012, 0.008], [-0.04, 0.06, 0.068]), false, true);
  rail.wire([[0.148, 0.013, 0.03], [0.151, -0.045, 0.046], [0.109, -0.059, 0.045],
    [0.096, -0.041, 0.043], [0.148, 0.013, 0.03]], 0.0016, cord);
  rail.ring([-0.046, -0.012, 0.035], 0.012, 0.002, bronze);
  rail.rod([-0.046, 0.008, 0.035], [-0.046, 0, 0.035], 0.0018, brass);
}

// Short scraps have been pinned to the long line above the routes. The
// space above the house is left open so the chimney always reads in silhouette.
function lengths(shop) {
  const b = shop.sub([0.79, 0, 3.426]);
  const point = (t) => [1.578 * t - 0.789, 0.476 - 0.064 * Math.sin(t * PI) - 0.002 * t, -0.044 + 0.035 * Math.sin(t * PI)];
  b.wire(Array.from({ length: 9 }, (_, i) => point(i / 8)), 0.0022, cord, "paint", 28);
  for (const t of [0, 1]) {
    b.rod([point(t)[0], 0.52, -0.044], point(t), 0.003, bronze);
    b.knob(point(t), 0.006, brass);
  }
  for (const [t, w, h, dye] of [[0.113, 0.081, 0.117, denim], [0.191, 0.086, 0.078, linen],
    [0.237, 0.024, 0.098, cord], [0.71, 0.025, 0.071, linen], [0.82, 0.078, 0.097, faded], [0.88, 0.07, 0.157, denim]]) {
    const a = b.sub(point(t), [0, 0.1 * Math.sin(52 * t), -0.12 * Math.cos(PI * t)]);
    cloth(a, 8, 11, w, h, (u, v) => [(u - 0.5) * w + 0.012 * Math.sin(v * 3.5) * v,
      -h * v + 0.01 * Math.sin(4 * u) * v, 0.002 + 0.007 * Math.sin(10 * u + v) + 0.014 * Math.cos(v * 3)],
      (i, j) => i === 1 || j === 9 ? honey : dye);
    for (const x of w > 0.06 ? [-0.28, 0.28] : [0]) {
      a.box([x * w, 0.002, 0.01], [0.008, 0.03, 0.014], 0xd5a674, "wood", 0, [0.12, 0, x * 0.23]);
      a.rod([x * w - 0.004, 0.004, 0.016], [x * w + 0.005, 0.004, 0.016], 0.0016, bronze, "metal", 0.0014, 4);
    }
  }
}

function slippers(shop) {
  const shoes = shop.sub([0.198, 0, 4.414], [0, -0.09]);
  for (const side of [-1, 1]) {
    const foot = shoes.sub([side * 0.019, 0, 0.004 * side], [0, -0.12 + side * 0.13]);
    foot.knob([0, 0.004, 0], [0.016, 0.004, 0.028], 0x5f4132, "sack", [], 12);
    foot.knob([0, 0.011, -0.011], [0.016, 0.012, 0.018], 0xb35d42, "sack", [0.06], 12);
    foot.knob([0, 0.013, 0.008], [0.0127, 0.007, 0.014], 0x322721, "paint", [], 9);
    const rim = new T.TorusGeometry(0.014, 0.0026, 5, 16);
    rim.scale(0.93, 1.14, 1);
    foot.cast(rim, [0, 0.017, 0.008], linen, "sack", [HALF + 0.24]);
  }
}

export function stitches(shop) {
  lengths(shop);
  mendingRail(shop);
  slippers(shop);
}
