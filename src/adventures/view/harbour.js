// Outside the cut in the salt. The houses kept their lights when the sea
// went up. The harbour kept the keels, their old waterline and the beacon.
import * as T from "three";
import { mix, random, smooth } from "../measure.js";

const tau = 2 * Math.PI;

// Every span ends on a real terminal. Crossing leads are higher than the
// highest part of the gantry, even at the centre of their sag.
function lead(k, parent, material, a, b, r, sag) {
  const points = [a];
  for (const t of [.25, .5, .75]) points.push([mix(a[0], b[0], t),
    mix(a[1], b[1], t) - 4 * t * (1 - t) * sag, mix(a[2], b[2], t)]);
  points.push(b);
  k.cord(parent, material, points, r, 18, 5);
}

function telegraph(k, o, level, roll) {
  const m = k.mat, lines = [];
  for (const side of [-1, 1]) {
    const row = [];
    for (let i = 0; i < 7; i++) {
      const x = side * (3.48 + i * .362 + .34 * roll()), z = 4 - 2.09 * i;
      const h = 2.44 + .73 * roll() + .28 * Math.cos(i), lean = side * (.16 + .22 * roll());
      k.rod(o, m.oak, [x + lean, -.32, z], [x, h, z], .072, 10);
      k.box(o, m.wood, x, h - .18, z, .87, .067, .081);
      const pins = [];
      for (const s of [-1, 1]) {
        const dx = -s * side * .365;
        k.peg(o, m.pearls, x + dx, h - .112, z, .066, .072, 12, .037);
        k.peg(o, m.iron, x + dx, h - .065, z, .02, .075, 10);
        const here = [x + dx, h - .062, z];
        if (i) lead(k, o, m.soot, row[i - 1][pins.length], here, .009, .36);
        pins.push(here);
      }
      row.push(pins);
    }
    lines.push(row);
  }
  for (let i = 2; i <= 4; i++)
    lead(k, o, m.iron, lines[0][i][1], lines[1][i][1], .007, i === 3 ? .93 : .61);
  for (const [name, pin] of [["west-mast", lines[0][2][1]], ["east-mast", lines[1][2][1]],
    ["west-stump", lines[0][3][1]]]) {
    const b = level.boxes.find((b) => b.name === name);
    lead(k, o, m.copper, [b.x, b.max[1] - .012, b.z], pin, .012, .211);
  }
}

function flats(k, parent, roll) {
  const terrain = new T.PlaneGeometry(36, 31, 62, 52);
  terrain.rotateX(-Math.PI / 2).translate(0, 0, 3.15);
  const p = terrain.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.max(Math.abs(x), Math.abs(z));
    const ripple = Math.cos(.44 * x + .86 * z) + .44 * Math.cos(1.7 * x - .9 * z);
    const bank = smooth(3.72, 11, r) * (1.1 + .47 * ripple + .3 * roll());
    // The harbour falls away toward the standing wall. Leave the little
    // door at the foot of the wave visible through the ring.
    p.setY(i, -.073 + smooth(-7, .34, z) * (bank + .31 * roll() * smooth(3.36, 9.9, r)));
  }
  terrain.computeVertexNormals();
  k.mesh(parent, terrain, k.mat.stone);
  for (let i = 0; i < 31; i++) {
    const angle = (i - 15) * .133;
    const r = 9.6 + 6.1 * roll();
    const h = .66 + 2.09 * roll() ** 2;
    const it = k.peg(parent, i % 3 ? k.mat.stone : k.mat.salt, Math.sin(angle) * r,
      h * .41, Math.cos(angle) * r, .81 + 1.98 * roll(), h + .5, 6, .49 + .31 * roll());
    it.rotation.z = .7 * (roll() - .5);
  }
}

function beacon(k, parent) {
  const m = k.mat, o = k.group(parent, -.41, 0, 10.2);
  o.rotation.z = .095;
  k.peg(o, m.soot, 0, .6, 0, 1.05, 2, 12, .79);
  k.peg(o, m.pearls, 0, 2.47, 0, .761, 2.3, 16, .38);
  k.peg(o, m.red, 0, 2.36, 0, .66, .53, 16, .57);
  for (const y of [1.67, 2.94, 3.3]) {
    const z = -.758 + (y - 1.3) * .164;
    k.box(o, m.soot, 0, y, z, .16, .25, .04);
    k.box(o, m.light, -.01, y, z - .026, .084, .2, .04);
  }
  k.peg(o, m.iron, 0, 3.5, 0, .38, .21, 16, .62);
  k.peg(o, m.soot, 0, 3.62, 0, .709, .094, 16);
  k.peg(o, m.light, 0, 4, 0, .36, .68, 12);
  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10;
    const x = Math.cos(a), z = Math.sin(a);
    k.peg(o, m.iron, .402 * x, 4, .402 * z, .03, .79, 6);
    k.peg(o, m.soot, .66 * x, 3.794, .66 * z, .014, .292, 5);
  }
  for (const y of [3.818, 3.933])
    k.ring(o, m.soot, 0, y, 0, .66, .013, 20, 4).rotation.x = Math.PI / 2;
  k.peg(o, m.soot, 0, 4.526, 0, .69, .422, 12, .081);
  k.peg(o, m.copper, 0, 4.842, 0, .021, .38, 6);
  k.orb(o, m.iron, 0, 5.05, 0, .063, 8);
}

// Two lofted sides, port and starboard, behind the eastern walkway. Leave
// the rigging taut through the list. Only the halyard hangs straight down.
function aground(k, parent) {
  const m = k.mat, o = k.group(parent, 5.1, .94, 6.75);
  o.rotation.set(-.43, -.27, .11);
  const rows = [[0, -.86], [.769, -.39], [1.093, -.071], [1.16, .011]];
  for (const side of [-1, 1]) {
    const hull = new T.PlaneGeometry(1, 1, 14, rows.length - 1);
    const p = hull.attributes.position;
    for (let j = 0; j < rows.length; j++) for (let i = 0; i <= 14; i++) {
      const [width, y] = rows[j], u = i * 2 / 14 - 1;
      p.setXYZ(j * 15 + i, -side * u * (3.343 + y * .951), y + .69 * u ** 4, side * width * (1 - u ** 4));
    }
    hull.computeVertexNormals();
    k.mesh(o, hull, m.oak);
    const sheer = (u) => [u * 3.354, .034 + .69 * u ** 4, side * 1.16 * (1 - u ** 4)];
    const edge = Array.from({ length: 15 }, (_, i) => sheer(i / 7 - 1));
    k.cord(o, m.copper, edge, .074, 21);
    k.cord(o, m.wood, edge.map(([x, y, z]) => [x * .934, y - .22, z * .91]), .104, 23);
    for (let j = 0; j < 8; j++) {
      const a = sheer(j * .24 - .82);
      k.peg(o, m.wood, a[0], a[1] + .086, a[2], .029, .34, 6);
    }
    lead(k, o, m.soot, [-.44, 3.74, 0], sheer(-.32), .016, .109);
    lead(k, o, m.soot, [-.44, 3.74, 0], sheer(.29), .016, .116);
  }
  // Run the deck right out to both stems and follow the sheer.
  const boards = new T.PlaneGeometry(1, 1, 14, 4);
  for (let j = 0; j <= 4; j++) for (let i = 0; i <= 14; i++) {
    const u = i / 7 - 1, v = j / 2 - 1;
    boards.attributes.position.setXYZ(j * 15 + i, 3.35 * u,
      .69 * u ** 4 + .018 * (1 - v * v) - .014, 1.149 * v * (1 - u ** 4));
  }
  boards.computeVertexNormals();
  k.mesh(o, boards, m.wood);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = -.75 + .47 * i;
      k.orb(o, m.soot, x, -.185, s * (1.011 + i * .001), .085, 7);
    }
    k.box(o, m.iron, -1.765, .141, .46 * s, .458, .25, .21);
  }
  k.box(o, m.oak, -1.761, .123, 0, .571, .23, .835);
  for (let i = 0; i < 6; i++)
    k.box(o, m.wood, -1.761, .24, (i - 2.5) * .126, .496, .024, .087);
  k.peg(o, m.oak, -.44, 1.83, 0, .087, 3.93, 9, .051);
  k.box(o, m.wood, -.39, 2.62, 0, 2.65, .079, .072).rotation.z = .13;
  k.box(o, m.soot, 1.388, .412, 0, 1.02, .947, .983);
  k.box(o, m.iron, 1.385, .885, 0, 1.19, .104, 1.103);
  k.box(o, m.wood, .882, .382, 0, .044, .707, .386);
  k.orb(o, m.brass, .852, .416, .127, .051, 8);
  k.peg(o, m.soot, 1.62, 1.109, .24, .156, .413, 9);
  for (const x of [1.1, 1.352, 1.604]) {
    k.box(o, m.wood, x, .626, -.495, .175, .252, .023);
    k.box(o, m.glass, x, .626, -.511, .136, .216, .014);
  }
  for (const x of [-3.3, 3.3]) lead(k, o, m.soot, [-.44, 3.74, 0], [x, .64, 0], .019, .17);
  const at = new T.Vector3(-1.614, 2.46, 0).applyEuler(o.rotation).add(o.position);
  k.peg(parent, m.soot, at.x, at.y - .662, at.z, .017, 1.34, 5);
  k.ring(parent, m.iron, at.x, at.y - 1.432, at.z, .14, .032, 14, 5);
}

function oldPier(k, parent, roll) {
  const m = k.mat;
  for (let i = 0; i < 12; i++) {
    const x = -.994 - .798 * i;
    const z = 8.79 - i * .344;
    const h = 1.51 - i * .054 + .167 * (roll() - .5);
    for (const s of [-1, 1]) {
      const offset = z + s * .54;
      const end = h + .168 + .38 * roll();
      k.peg(parent, m.oak, x, end * .5 - .158, offset, .089, end + .36, 8);
      k.peg(parent, m.pearls, x, h * .773, offset, .097, .152, 8);
      if (i > 0 && i !== 5 && i !== 8) {
        k.rod(parent, m.oak, [x + .798, h, offset + .345], [x, h, offset], .131, 5);
        k.rod(parent, m.wood, [x + .798, h * .475, offset + .345], [x, h, offset], .034, 5);
      }
    }
    if (i === 5 || i === 8) continue;
    k.box(parent, m.wood, x, h, z, .743, .137, 1.46).rotation.y = -.406;
  }
}

export function harbour(k, parent, g) {
  const far = k.group(parent), roll = random(g.seed ^ 2865);
  telegraph(k, far, g.level, roll);
  flats(k, far, roll);
  beacon(k, far);
  aground(k, far);
  oldPier(k, far, roll);
  k.batch(far, k.fixed.keep);
  for (const mesh of far.children) mesh.castShadow = mesh.receiveShadow = false;
}
