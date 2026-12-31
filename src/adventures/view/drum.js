// At the far end of the iron is the cable drum that fed the old telegraph.
// Its two blind ends carry the same pair of studs as the ring. When it is
// hollow the glass inside catches on the far side of a stripe of wet salt.
import * as T from "three";
import { RATE, smooth } from "../measure.js";
import { print } from "./print.js";

function stamp() {
  return print(512, 256, ({ paper, line, circle, roll }) => {
    const red = "#922b1c", pale = "#dbbd7d", ink = "#1b3337";
    paper(ink);
    for (const [size, colour] of [[9, red], [3, pale]]) {
      circle(256, 256, 242, colour, size, Math.PI, 2 * Math.PI);
      line([12, 245, 500, 245], colour, size);
    }
    circle(256, 117, 46, pale, 11);
    circle(256, 117, 33, "#64aaa9", 4);
    for (const x of [246, 266]) {
      circle(x, 158, 11, red);
      circle(x, 158, 6, "#ffe4a7");
    }
    for (let i = 0; i < 39; i++) {
      const a = Math.PI * (i + 1) / 40;
      const r = i % 4 ? 219 : 200;
      line([256 + r * Math.cos(a), 256 - r * Math.sin(a), 256 + 231 * Math.cos(a), 256 - 231 * Math.sin(a)], pale, 4);
    }
    for (let j = 0; j < 4; j++) {
      const pts = [];
      for (let i = 0; i < 89; i++) pts.push(86 + i * 3.87, 185 + j * 11 + Math.sin(i * .28 - j * .7) * 4);
      line(pts, j % 2 ? "#60979a" : pale, 3);
    }
    for (let i = 0; i < 43; i++) {
      const x = 36 + roll() * 438, y = roll() * 254;
      line([x - 7, y - 14, x, y, x + 6 * roll(), y + roll() * 17], "#ffcc672b", 2.17);
    }
  }, 375, 1.32);
}

export function relay(k, parent, g) {
  const m = k.mat, { x, y, z, radius: r, bore, half, open } = g.level.drum;
  const o = k.group(parent, x, y, z);
  // Only the upper half is above the bed.
  function shell(material, section) {
    const shape = new T.LatheGeometry(section.map(([u, v]) => new T.Vector2(u, v)), 42, Math.PI / 2, Math.PI);
    k.mesh(o, shape, material).rotation.x = Math.PI / 2;
  }
  function hoop(at, finish, width, tube, radius) {
    return k.mesh(at, new T.TorusGeometry(radius, tube, 6, 42, Math.PI), finish, 0, 0, width);
  }
  shell(m.iron, [[bore, half - .004], [bore, -half + .004]]);
  for (let i = -4; i <= 4; i++) {
    hoop(o, i % 2 ? m.black : m.copper, i * .083, .0023, bore + .0006);
    if (open) {
      const glow = i % 3 ? m.trim : m.light;
      for (const s of [-1, 1]) {
        k.box(o, glow, s * .158, .102, i * .083, .006, .008, .003).rotation.z = -s;
      }
    }
  }
  const pitch = (2 * half - .092) / 32;
  const copper = [];
  for (let i = 0; i < 32; i++) {
    const u = .046 - half + i * pitch;
    copper.push([r - .015, u], [r - .0049, u + pitch * .241], [r - .003, u + pitch * .56],
      [r - .0067, u + pitch * .86]);
  }
  copper.push([r - .015, half - .046]);
  shell(m.copper, copper);
  for (const u of [-.285, 0, .285]) hoop(o, m.iron, u, .006, r - .004);

  const plate = open ? null : k.paper(stamp(), 1.29);
  const lamp = k.bare(0x9ce7df, .49);
  for (const s of [-1, 1]) {
    const face = k.group(o);
    if (s < 0) face.rotation.y = Math.PI;
    const profile = [
      [r - .015, half - .049], [r - .002, half - .044], [r, half - .012],
      [r - .012, half], [bore + .006, half], [bore, half - .006],
    ];
    shell(m.glass, s > 0 ? profile : profile.reverse().map(([u, z]) => [u, -z]));
    hoop(face, m.edge, half + .0002, .004, r - .031);
    hoop(face, m.brass, half + .001, .006, bore + .016);
    for (let i = 0; i <= 18; i++) {
      const a = Math.PI * i / 18, u = (r - .067) * Math.cos(a), v = (r - .067) * Math.sin(a);
      if (v + y < -.01) continue;
      const bolt = k.group(face, u, v, half + .001);
      bolt.rotation.z = a;
      if (i === 9) {
        for (const sign of [-1, 1]) {
          k.peg(bolt, m.brass, 0, .013 * sign, .002, .014, .004, 13).rotation.x = Math.PI / 2;
          k.orb(bolt, sign < 0 ? m.light : lamp, 0, .013 * sign, .005, .0097, 11).scale.z = .42;
        }
      } else if (i % 2) {
        k.peg(bolt, m.copper, 0, 0, 0, .014, .008, 6).rotation.x = Math.PI / 2;
        k.peg(bolt, m.iron, 0, 0, .004, .0084, .006, 8).rotation.x = Math.PI / 2;
      } else {
        for (const h of [-.006, 0, .006]) k.box(bolt, m.brass, 0, h, 0, h === 0 ? .046 : .024, .0024, .002);
      }
    }
    if (!open) {
      const disc = new T.CircleGeometry(bore, 52, 0, Math.PI);
      const uv = disc.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - .5) * 2);
      k.mesh(face, disc, plate, 0, 0, half - .004);
    }
  }
  return () => {
    const shifted = g.changed ? smooth(0, 2.2, (g.tick - g.changedAt) / RATE) : 0;
    const pulse = 1 + .24 * Math.cos(g.night.clock * 3.2);
    lamp.color.setRGB(.39, .93, .87).multiplyScalar(open ? 1.97 : .083 + 1.42 * pulse * shifted);
    if (plate) plate.emissive.setScalar(.11 + .32 * shifted * pulse);
  };
}
