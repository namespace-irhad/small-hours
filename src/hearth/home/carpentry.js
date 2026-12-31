import * as T from "three";
import { HALF, PI, TURN, bronze, brass, cord, iron, linen, tar } from "./workshop.js";
import { button, coin, spool, wax } from "./pieces.js";
import { matchPaper, slit } from "./prints.js";
import { blanket, stitches } from "./stitches.js";
import { salvage, windowSill } from "./salvage.js";
import { candleFlame } from "../../room/fire.js";

export const FLAMES = [
  [0.413, 0.076, 3.551, 0.02, 0.083],
  [1.414, 0.121, 4.298, 0.016, 0.061],
  [0.508, 0.098, 4.521, 0.021, 0.088],
];

function candles(shop) {
  const flames = [];
  for (const [x, y, z, r, tall] of FLAMES) {
    const c = shop.sub([x, y, z]);
    c.disc([0, 0.003, 0], r * 1.79, 0.006, 0x68422a, "metal");
    c.ring([0, 0.009, 0], r * 1.75, 0.0021, brass, "metal", [HALF], 18);
    for (let k = 0; k < 20; k++) {
      const a = k * PI / 10;
      c.box([r * 1.73 * Math.sin(a), 0.006, r * 1.73 * Math.cos(a)],
        [r * 0.55, 0.007, 0.002], k % 2 ? brass : bronze, "metal", 0, [0, a]);
    }
    wax(c, [0, 0.007, 0], r, tall, 0xf3ce90, "wax");
    const flame = candleFlame();
    const { place, kind } = flame.object.geometry.attributes;
    place.array.set([x + 0.001, y + tall + 0.008, z, 0.029]);
    kind.array[1] = 0.045;
    shop.add(flame.object);
    flames.push(flame);
  }
  return (t) => flames.map((f, i) => f.update(47 * (i + 1) + t));
}

function plaster(b, length, knots) {
  const r = b.rand;
  b.box([0, 0.273, -0.044], [length + 0.095, 0.61, 0.08], 0xdcbf9f, "earth", 0);
  for (let i = 0; i < 7; i++) {
    const y = 0.044 + 0.075 * i;
    const x = length * (r() * 0.6 + 0.2);
    for (const [start, d] of [[-length / 2, x], [x - length / 2, length - x]]) {
      b.box([start + d * 0.5, y, 0.001 + r() * 0.01], [d - 0.004, 0.068 + 0.005 * r(), 0.022],
        i % 3 === 1 ? 0xbaa081 : 0xb79d83, "bark", 0.005, [r() * 0.06, 0, (r() - 0.5) * 0.009]);
    }
  }
  for (const [i, x] of knots.entries()) {
    b.box([x, 0.265, 0.023], [0.061, 0.53, 0.081], i % 2 ? 0xc69c79 : 0xc8b694,
      "wood", 0.005, [0, 0, (r() - 0.5) * 0.053]);
    for (const y of [0.05, 0.407]) b.knob([x + (r() - 0.5) * 0.02, y, 0.065], [0.008, 0.006, 0.003], iron, "metal", [], 8);
    b.box([x + (i % 2 ? -0.063 : 0.063), 0.441, 0.043], [0.196, 0.038, 0.04], linen,
      "plank", 0.003, [0, 0, i % 2 ? -0.872 : 0.872]);
  }
  b.box([0, 0.034, 0.023], [length, 0.068, 0.043], 0x8d6953, "plank", 0.004);
  b.box([0, 0.471, 0.023], [length, 0.071, 0.093], 0xe1b88e, "wood", 0.004, [0, 0, -0.007]);
  // Roots have crept through the broken laths and packed the chinks.
  for (let i = 0; i < 7; i++) {
    const x = length * (r() - 0.5), drop = 0.07 + r() * 0.18;
    const path = [[x + 0.036, 0.53, 0.164], [x, 0.471, 0.086], [x - 0.016, 0.427, 0.027],
      [x - 0.017 + 0.06 * r(), 0.48 - drop, 0.018]];
    b.wire(path, 0.004 + 0.005 * r(), 0x956e4d, "bark", 10);
    const stem = path.at(-1);
    b.rod(stem, [stem[0] + r() * 0.048 - 0.024, stem[1] - r() * 0.083, 0.024], 0.003, 0x84664c, "bark", 0.00081);
  }
}

function carpet(b) {
  // The mat was a faded rosette. Laid flat, its stitched edge keeps curling up.
  const tones = [0x8b4d3a, 0xf4ca8e, 0x4a5962, 0xb2472b];
  const border = [0, 0.32, 0.356, 0.369, 0.418, 0.422, 0.465, 0.468, 0.493, 0.5];
  for (let i = 1; i < border.length; i++) {
    const shape = new T.RingGeometry(border[i - 1], border[i], 72, 3);
    const { position, uv } = shape.attributes;
    for (let j = 0; j < position.count; j++) {
      const x = position.getX(j), y = position.getY(j);
      const h = Math.sin(x * 112 + 0.3) * 0.001 + 0.0007 * Math.sin(y * 124 + x * 8);
      position.setXYZ(j, x, y * 0.63, h * Math.hypot(x, y) * 1.5);
      uv.setXY(j, x * 6.3, y * 4.1);
    }
    shape.computeVertexNormals();
    b.cast(shape, [0, 0.0025, 0], tones[(i + 1) % tones.length], "sack", [-HALF]);
  }
  for (let i = 0; i < 90; i++) {
    const a = TURN * i / 90;
    const point = (r, a, y = 0.004) => [r * Math.cos(a), y, 0.63 * r * Math.sin(a)];
    b.rod(point(0.491, a), point(0.517 + b.rand() * 0.012, a + b.rand() * 0.02, 0.001), 0.0021, linen, "sack", 0.0012, 4);
    if (i % 2) b.rod(point(0.377, a - 0.03), point(0.4, a), 0.0019, 0xd8ac78, "paint", 0.0017, 4);
    else b.rod(point(0.4, a - 0.0698), point(0.377, a - 0.035), 0.0017, 0xd8ac78, "paint", 0.0019, 4);
  }
}

function bed(shop) {
  const b = shop.sub([0.188, 0, 4.558], [0, 0.12]);
  b.box([0, 0.024, 0], [0.392, 0.047, 0.233], 0xe6c79b, "plank", 0.006);
  b.box([0, 0.024, -0.117], [0.308, 0.046, 0.006], 0x8e4536, "paint");
  b.panel([0, 0.024, -0.121], [0.293, 0.045], matchPaper(), [0, PI]);
  b.box([0, 0.048, 0], [0.41, 0.01, 0.24], 0xd5ad86);
  b.knob([0.008, 0.064, -0.003], [0.22, 0.04, 0.139], linen, "sack", [], 25);
  b.knob([-0.133, 0.111, 0], [0.064, 0.031, 0.112], 0xffdfaa, "sack", [0, 0.024, -0.147], 22);
  blanket(b);
  b.box([0.312, 0.048, 0.006], [0.112, 0.095, 0.113], 0xb68c68);
  for (const y of [0.025, 0.065]) {
    const open = y > 0.04 ? 0.018 : 0;
    b.box([0.312, y, -0.052 - open / 2], [0.105, 0.036, 0.011 + open], linen);
    b.knob([0.312, y, -0.062 - open], [0.008, 0.007, 0.006], brass);
  }
  b.wire([[0.306, 0.084, -0.064], [0.288, 0.082, -0.078], [0.283, 0.053, -0.085], [0.255, 0.025, -0.079]], 0.0016, cord);
  b.box([0.312, 0.094, 0], [0.13, 0.008, 0.125], linen, "wood");
}

function line(shop) {
  const b = shop.sub([-0.022, 0, 3.886], [0, HALF]);
  b.box([0, 0.055, 0], [0.407, 0.11, 0.16], 0xc3ad8a, "plank");
  b.box([0, 0.106, 0.022], [0.428, 0.014, 0.171], 0xe3c6a1);
  b.box([0, 0.17, -0.045], [0.185, 0.22, 0.025], 0xab734e, "wood", 0.01);
  // Two thimbles used as a speaking line. The taut red thread goes out
  // through a knot in the wood and is wound around a much older spool.
  for (const sign of [-1, 1]) {
    const cup = b.sub([0.047 * sign, 0.188, 0.028], [0.13, -0.19 * sign]);
    cup.disc([0, 0, 0], 0.026, 0.075, sign > 0 ? bronze : iron, "metal", [HALF], 24, 0.041);
    cup.disc([0, 0, 0.038], 0.036, 0.002, tar, "metal", [HALF], 24);
    cup.ring([0, 0, 0.039], 0.04, 0.0037, brass);
    for (const r of [0.011, 0.018, 0.025]) cup.ring([0, 0, 0.04], r, 0.00088, 0x815b42, "metal", [], 16);
  }
  b.wire([[-0.048, 0.188, 0.009], [-0.023, 0.305, 0.005], [0.12, 0.148, 0.089], [0.212, 0.326, 0.047], [0.29, 0.372, -0.06]], 0.0027, cord);
  b.wire([[0.048, 0.188, 0.009], [0.008, 0.132, 0.08], [-0.03, 0.112, 0.092], [-0.158, 0.144, 0.044]], 0.002, cord);
  spool(b, [-0.155, 0.113, 0.035], 0.032, 0.096, cord);
  button(b, [0.147, 0.114, 0.04], 0.0237, 0xb77748);
  const eye = new T.Mesh(new T.SphereGeometry(0.012, 14, 8), new T.MeshStandardMaterial({ color: brass, emissive: 0xbb4c16 }));
  b.add(eye, [0, 0.254, 0]);
  // A spare clapper on the copper wire. One knock as the second thimble
  // picks up, another as it lets go. The eye alone means the line is open.
  const hook = b.sub([0.123, 0.269, 0.007], [0, 0, -0.06]);
  hook.wire([[-0.047, -0.06, -0.026], [-0.027, 0.022, -0.028],
    [0, 0.032, 0.002], [0, 0.021, 0.006]], 0.0026, bronze);
  hook.ring([0, 0.018, 0.006], 0.007, 0.0017, brass);
  const bell = new T.Mesh(new T.LatheGeometry([[.003, .01], [.011, .004], [.012, -.011],
    [.019, -.02], [.019, -.024], [.015, -.023], [.011, -.015], [.01, -.003]].map((p) => new T.Vector2(...p)), 16),
    new T.MeshStandardMaterial({ color: 0xe3b466, emissive: 0x542300, metalness: .46, roughness: .39 }));
  const clapper = new T.Mesh(new T.SphereGeometry(.005, 9, 6), eye.material);
  clapper.position.y = -.025;
  bell.add(clapper);
  hook.add(bell, [0, 0.005, 0.006]);
  const port = b.sub([-0.258, 0.312, -0.004]);
  port.disc([0, 0, 0], 0.151, 0.025, 0x33261e, "metal", [HALF], 36);
  port.panel([0, 0, 0.014], [0.272, 0.272], slit());
  port.ring([0, 0, 0.02], 0.138, 0.009, bronze, "metal", [], 38);
  for (const a of [0.04, 0.04 + HALF]) port.box([0, 0, 0.021], [0.275, 0.008, 0.014], 0xbc9a76, "wood", 0.002, [0, 0, a]);
  windowSill(port);
  let before = false, start = -4;
  return (online, together, time) => {
    eye.material.color.setHex(online ? 0x99e4cd : brass);
    eye.material.emissive.setHex(online ? 0x328584 : 0x9c3a17);
    if (Boolean(together) !== before) {
      start = time;
      before = !!together;
    }
    const t = time - start;
    bell.rotation.z = Math.sin(28 * t) * 0.76 * Math.exp(-4.4 * t);
    bell.material.emissive.setHex(together ? 0x71501f : 0x311300);
    clapper.position.x = Math.cos(28 * t) * 0.009 * Math.exp(-4.3 * t);
    eye.material.emissiveIntensity = together ? 1 + 0.24 * Math.sin(time * 2.3) : 0.47;
  };
}

export function carpentry(shop) {
  const r = shop.rand;
  shop.box([0.79, -0.025, 3.986], [1.94, 0.019, 1.64], 0x382015, "earth", 0);
  for (let i = 0; i < 15; i++) {
    const x = 0.79 + (i - 7) * 0.121;
    shop.box([x, -0.008, 3.985], [1.59, 0.016, 0.12], i % 3 ? 0xd7b795 : 0xc5ad93,
      "wood", 0.002, [0, HALF, (r() - 0.5) * 0.001]);
    for (const z of [3.325, 4.234, 4.64]) {
      shop.knob([x + 0.033 * (r() - 0.5), 0.0002, z + r() * 0.007], [0.004, 0.00073, 0.004], iron, "metal", [], 7);
    }
  }
  shop.box([0.79, 0.553, 3.986], [1.92, 0.044, 1.63], 0xb7a080, "plank");
  for (let i = -3; i < 4; i++) shop.box([0.79 + i * 0.291, 0.504, 3.986], [0.068, 0.064, 1.64], 0xc3a588, "wood", 0.006, [0, 0.017 * Math.sin(i * 7)]);
  plaster(shop.sub([0.79, 0, 3.22]), 1.8, [-0.84, -0.445, 0.445, 0.84]);
  plaster(shop.sub([0.79, 0, 4.75], [0, PI]), 1.8, [-0.84, -0.243, 0.255, 0.84]);
  plaster(shop.sub([-0.11, 0, 3.985], [0, HALF]), 1.53, [-0.57, 0.347, 0.652]);
  plaster(shop.sub([1.69, 0, 3.985], [0, -HALF]), 1.53, [-0.658, -0.347, 0.35, 0.65]);
  carpet(shop.sub([0.79, 0, 3.995], [0, -0.025]));
  bed(shop);
  stitches(shop);
  salvage(shop);
  const signal = line(shop);
  // A line of mismatched buttons on the floor is their way to the latch.
  for (let i = 0; i < 11; i++) {
    const x = 0.116 + r() * 1.381, z = 3.377 + r() * 1.218;
    if (Math.hypot(x - 0.79, z - 3.985) < 0.48) continue;
    if (i % 3) button(shop, [x, 0.001, z], 0.009 + 0.012 * r(), i % 4 ? 0xac734b : 0x639688);
    else coin(shop, [x, 0.001, z], r());
  }
  const flames = candles(shop);
  return (clock, online, together) => { signal(online, together, clock); return flames(clock); };
}
