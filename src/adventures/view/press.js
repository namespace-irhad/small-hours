// The press has a standing shutter at first. Returning without the crumb of
// light shows the same row of louvers and the broken chain underfoot.
import * as T from "three";
import { dimensions } from "./fixtures.js";
import { print } from "./print.js";

const face = (mesh) => { mesh.rotation.x = Math.PI / 2; return mesh; };

function slats(k, o, w, h) {
  const m = k.mat;
  k.box(o, m.soot, 0, 0, .0004, w, h, .003);
  for (const s of [-1, 1]) {
    k.box(o, m.iron, 0, s * h / 2, .002, w + .023, .011, .008, .0016);
    k.box(o, m.brass, s * w / 2, 0, .003, .009, h, .007);
    for (const v of [-1, 1])
      face(k.peg(o, m.copper, v * (w / 2 - .009), s * h / 2, .006, .006, .005, 6));
  }
  const n = Math.max(3, Math.floor(h / .027));
  for (let i = 0; i < n; i++) {
    const y = h * ((i + .5) / n - .5);
    k.box(o, m.carbon, 0, y, .0034, w - .012, h / n * .47, .008).rotation.x = -.31;
    k.box(o, m.ember, 0, y - .26 * h / n, .002, w - .014, h / n * .16, .002);
  }
  return o;
}

function hand(k, parent, x, y, z, r) {
  const m = k.mat, o = k.group(parent, x, y, z);
  face(k.peg(o, m.iron, 0, 0, 0, r, .004, 40));
  k.ring(o, m.brass, 0, 0, .003, r * .96, .0041, 40, 6);
  k.ring(o, m.copper, 0, 0, .003, r * .72, .0026, 38, 6);
  for (let i = 0; i < 24; i++) {
    const a = Math.PI * i / 12;
    k.box(o, i % 6 ? m.edge : m.ember, Math.cos(a) * r * .842, Math.sin(a) * r * .842,
      .002, r * (i % 6 ? .081 : .168), i % 6 ? .002 : .006, .003).rotation.z = a;
  }
  face(k.peg(o, m.soot, 0, 0, .0024, r * .679, .002, 31));
  const pin = k.group(o);
  pin.rotation.z = -.73;
  k.box(pin, m.edge, .22 * r, 0, .004, .793 * r, r * .05, .002);
  k.box(pin, m.copper, -.048 * r, -.139 * r, .005, r * .049, r * .46, .003).rotation.z = -.39;
  face(k.peg(pin, m.brass, 0, 0, .006, r * .088, .003, 7));
}

// The only place to see into the underside of the chute is down low
// behind the stack. All the ridges and guards sit above its 138 mm sill.
export function flue(k, root, b) {
  const { x, z, w, h, d, base } = dimensions(b);
  const m = k.mat, o = k.group(root, x, base, z);
  k.box(o, m.soot, 0, h / 2, 0, w - .011, h - .012, d - .014, .017);
  for (const s of [-1, 1]) {
    const end = k.group(o, 0, 0, s * (d / 2 - .009));
    if (s < 0) end.rotation.y = Math.PI;
    k.box(end, m.iron, 0, .021, 0, w, .042, .018, .004);
    k.box(end, m.copper, 0, .014, .008, w - .013, .007, .003);
    slats(k, k.group(end, 0, h - .079, 0), w - .067, .104);
    face(k.peg(end, m.black, 0, .134, .001, .077, .007, 24));
    k.ring(end, m.brass, 0, .134, .003, .069, .005, 28);
    face(k.peg(end, m.ember, 0, .134, .004, .054, .003, 30));
    // Turn a tiny sun into a row of progressively shorter horizontal
    // crescents. From below, the bright gaps lead through to the other end.
    for (let j = -3; j <= 3; j++) {
      const y = j * .014, half = Math.sqrt(.061 ** 2 - y * y);
      k.box(end, m.iron, 0, .134 + y, .007, 2 * half, .009, .004);
    }
    for (const side of [-1, 1]) {
      const at = side * (w * .5 - .018);
      k.box(end, m.iron, at, h * .5, .001, .022, h - .007, .014, .002);
      for (const v of [.049, .13, .226, .32])
        face(k.peg(end, m.brass, at, v, .008, .006, .004, 6));
    }
  }
  k.box(o, m.black, 0, .015, 0, w - .006, .017, d - .015);
  for (let i = -4; i <= 4; i++) {
    const at = i * .08;
    k.box(o, m.copper, .026, .0043, at, w - .082, .0082, .031, .002);
    k.box(o, m.carbon, .036, .0039, at, w - .112, .0078, .021);
  }
  for (const x of [-.028,.024,.096]) {
    k.box(o, m.heat, x, .0081, 0, .006, .004, d - .037);
    k.box(o, m.copper, x - .008, .0073, 0, .006, .004, d - .037);
  }
  k.box(o, m.iron, 0, h - .014, 0, w, .028, d, .003);
}

// A clamped, double-sided die. Most of the stamping is on the underside
// where a 20 cm thief can actually see it when using a low passage.
export function block(k, root, b) {
  const m = k.mat, { x, z, w, h, d, base } = dimensions(b);
  if (b.name === "tang") return;
  const o = k.group(root, x, base, z), anvil = b.kind === "anvil", high = h > .24;
  const lip = Math.min(h * .23, .026);
  k.box(o, m.black, 0, h * .5, 0, w - .005, h - .01, d - .005, .009);
  k.box(o, anvil ? m.iron : m.carbon, 0, h - lip / 2, 0, w, lip, d, .004);
  k.box(o, m.iron, 0, .5 * lip, 0, w, lip, d, .003);
  k.box(o, high ? m.copper : m.brass, 0, h - lip - .004, 0, w, .005, d, .0013);
  for (const s of [-1, 1]) {
    if (high) for (const a of [-1, 1]) {
      const near = (d / 2 - .014) * a;
      k.box(o, m.iron, (w / 2 - .036) * s, h / 2, near, .031, h - lip * 2, .034, .003);
      k.box(o, m.brass, (w / 2 - .038) * s, h / 2, near + .017 * a, .005, h - lip * 2, .004);
    }
    if (d > .1 && w > .1) for (const a of [-1, 1])
      k.peg(o, m.brass, (w / 2 - .029) * s, h, (d / 2 - .029) * a, .008, .0028, 6);
  }
  if (b.kind === "die" && w >= .19) {
    for (let x = -w / 2 + .058; x < w / 2 - .04; x += .045)
      k.box(o, m.iron, x, h, d / 2 - .032, .021, .0017, .006);
    // A battered measuring edge runs right round the north stairs.
    if (b.name.endsWith("-tread")) {
      k.box(o, m.brass, 0, h - .029, d / 2, w - .072, .006, .005);
      for (let j = -2; j <= 2; j++) {
        if (b.name === "first-tread" && Math.abs(j) < 2) continue;
        const a = k.group(o, (b.name === "first-tread" ? .113 : .083) * j, h - .088, d / 2);
        for (const s of [-1, 1]) k.box(a, m.copper, .009 * s, 0, 0, .004, .029, .003).rotation.z = .68 * s;
      }
    }
    if (b.name.startsWith("weight-")) {
      for (const s of [-1, 1]) {
        k.box(o, m.brass, s * (w / 2 - .065), h / 2, d / 2, .009, h, .006);
        k.box(o, m.brass, s * (w / 2 - .065), h, 0, .009, .0016, d);
      }
      k.ring(o, m.iron, 0, h - .078, d / 2, .044, .0036, 29, 6);
      k.box(o, m.ember, 0, h - .078, d / 2, .051, .004, .003).rotation.z = .4;
    }
    return;
  }
  if (b.kind === "oven") {
    const door = k.group(o, -w / 2, h / 2, 0);
    door.rotation.y = -Math.PI / 2;
    slats(k, door, d * .85, .412);
    hand(k, o, 0, .44, d / 2, .127);
    // A second hot door faces the fruit on the far side of the fork.
    const back = k.group(o, 0, .159, -d / 2);
    back.rotation.y = Math.PI;
    slats(k, back, .397, .122);
    for (const side of [-1, 1]) {
      face(k.peg(back, m.iron, side * .248, -.01, .003, .021, .013, 8));
      k.ring(back, m.edge, side * .248, -.01, .011, .018, .0024, 12, 4);
    }
  } else if (anvil) {
    for (const s of [-1, 1]) {
      const pipe = k.group(o, .503 * s, .209, d / 2);
      slats(k, pipe, .203, .266);
      for (const z of [-.375, .348]) {
        k.box(o, m.brass, .503 * s, h, z, .186, .001, .003);
        k.box(o, m.iron, .503 * s, h, z + .006, .186, .0009, .003);
      }
    }
    k.ring(o, m.brass, 0, h, 0, .267, .0015, 60, 5).rotation.x = Math.PI / 2;
  } else if (b.name === "west-cheek") {
    // A black slot for the jaws of the shutter. They move separately.
    face(k.peg(o, m.soot, .072, .311, d / 2 - .002, .198, .007, 48));
    for (const [metal, r, t] of [[m.iron,.218,.011],[m.copper,.202,.004],[m.brass,.169,.0036]])
      k.ring(o, metal, .072, .311, d / 2, r, t, 56);
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10;
      face(k.peg(o, m.brass, .072 + .216 * Math.cos(a), .311 + .216 * Math.sin(a),
        d / 2 + .009, .009, .006, 6));
    }
    for (const side of [-1, 1])
      slats(k, k.group(o, side * .309 + .072, .31, d / 2), .083, .383);
    const panel = k.group(o, w / 2, .43, .044);
    panel.rotation.y = Math.PI / 2;
    hand(k, panel, 0, 0, 0, .139);
    slats(k, k.group(panel, 0, -.242, 0), .39, .116);
    for (const j of [-1, 1])
      slats(k, k.group(o, .238 * j, .375, -d / 2), .341, .165).rotation.y = Math.PI;
  } else if (b.name === "east-cheek") {
    slats(k, k.group(o, -.041, .12, d / 2), .519, .113);
    slats(k, k.group(o, 0, .121, -d / 2), .59, .116).rotation.y = Math.PI;
    // The low headroom continues through both mouths of the press.
    for (let i = -4; i <= 4; i++) {
      k.box(o, i % 4 ? m.black : m.ember, .064 * i, .001, 0, .004, .003, d - .011);
      k.box(o, m.copper, i * .065, .029, d / 2, .007, .014, .004);
    }
    k.cord(o, m.red, [[-.311, .016, d / 2], [-.298, -.031, d / 2 - .012],
      [-.309, -.073, .253], [-.294, -.121, .198], [-.218, -.125, .136], [-.162, -.125, .074]], .0021);
  } else if (b.name === "press-west") {
    for (const s of [-1, 1])
      slats(k, k.group(o, .159 * s, .253, d / 2), .262, .305);
    for (let j = -2; j <= 2; j++) k.box(o, m.iron, j * .13, .321, -d / 2, .031, .399, .006);
  } else if (b.name === "press-east") {
    const dial = k.group(o, 0, .198, -d / 2);
    dial.rotation.y = Math.PI;
    hand(k, dial, 0, 0, 0, .13);
    const vents = k.group(o, -w / 2, .197, 0);
    vents.rotation.y = -Math.PI / 2;
    slats(k, vents, .36, .214);
  }
}

function stamp() {
  return print(128, 160, ({ line, paper, circle }) => {
    paper("#392019");
    const gold = "#f3c15b";
    circle(64, 64, 33, "#db6130");
    circle(64, 64, 41, gold, 3);
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * .25 * i;
      line([64 + 22 * Math.cos(a), 64 + 22 * Math.sin(a), 64 + 50 * Math.cos(a), 64 + 50 * Math.sin(a)], gold, 3);
    }
    for (const h of [122, 131, 140]) line([25, h, 103, h], gold, 2);
  }, 31);
}

export function blade(k, root, b) {
  const { x, y, z, w, h, d } = dimensions(b), width = w, length = Math.max(d, h);
  const m = k.mat, o = k.group(root, x, y, z);
  const ready = h < d;
  if (!ready) o.rotation.x = Math.PI / 2;
  k.box(o, m.black, 0, 0, 0, width - .003, .044, length, .003);
  for (const s of [-1, 1]) {
    k.box(o, m.copper, s * (width / 2 - .014), 0, 0, .024, .052, length, .002);
    for (let i = -3; i <= 3; i++)
      k.peg(o, m.brass, s * (width / 2 - .014), .026, i * .09, .006, .002, 6);
  }
  for (let i = -7; i <= 7; i++) {
    const r = k.box(o, i % 3 ? m.carbon : m.iron, 0, .019, i * .041, width - .055, .013, .031, .002);
    r.rotation.x = -.061;
  }
  const mark = k.mesh(o, new T.PlaneGeometry(.079,.096), k.paper(stamp()), 0, .027, -.19);
  mark.rotation.x = -Math.PI * .5;
  if (ready) {
    // A little pause for breakfast above a very long drop.
    const cup = k.group(root, -.687, .57, -.166);
    for (const [r, mat] of [[.045,m.brass],[.051,m.copper]])
      k.ring(cup, mat, 0, .0003, 0, r, .0019, 39, 6).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      k.peg(cup, m.edge, .031 * s, .001, .041, .004, .0016, 8);
      k.box(cup, m.copper, s * .096, .0003, 0, .07, .0017, .003);
    }
  }
}
