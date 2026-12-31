// A negative in the salt, a positive cast into the ladle. There are no
// extra objectives here. The owner of the room determines which impression
// is already empty, and whether the other side recalls the way home.
import * as T from "three";
import { RATE, smooth } from "../measure.js";
import { device, print } from "./print.js";
import { impression } from "./negative.js";

const tau = Math.PI * 2;
const flat = (o) => { o.rotation.x = -Math.PI / 2; return o; };

function dial(sea, other, worn) {
  return print(512, 512, (ink) => {
    const { g, circle, line, roll, paper } = ink;
    const gold = "#e8bf78", ice = "#86c4bf", dark = "#291d17";
    const seaBlue = "#0c2a34", iron = "#2e1816";
    const ground = sea ? seaBlue : iron, tint = sea ? ice : "#e4803c";
    paper(dark);
    circle(256, 256, 251, "#82471e");
    circle(256, 256, 246, gold, 4);
    circle(256, 256, 241, ground);
    circle(256, 256, 202, "#080e11", 6);
    circle(256, 256, 199, tint, 2);
    circle(256, 256, 193, "#ad7844", 2);
    for (let i = 0; i < 96; i++) {
      const a = (i + .11) * tau / 96, s = Math.sin(a), c = Math.cos(a);
      const r = i % 12 === 0 ? 208 : i % 4 === 0 ? 215 : 224;
      line([256 + s * r, 256 + c * r, 256 + s * 234, 256 + c * 234], i % 3 ? tint : gold, i % 4 ? 2 : 4);
    }

    // A lead from one die to the other. The two little lamps on the way
    // back only meet once there is a corresponding piece in the burrow.
    g.save();
    g.translate(256, 256);
    if (other) {
      circle(0, -119, 39, gold, 8, Math.PI, tau);
      for (const x of [-39, 39]) line([x, -119, x, -72], gold, 8);
      line([-65, -70, 65, -70], gold, 4);
      for (const s of [-1, 1]) {
        circle(s * 14, -109, 7, s < 0 ? "#82bfd1" : "#ffa957");
        line([s * 14, -95, s * 14, -82], gold, 5);
      }
    } else {
      g.translate(0, -119);
      g.scale(.79, .79);
      g.translate(-192, -135);
      device(ink, !sea, gold);
    }
    g.restore();
    for (const s of [-1, 1]) {
      for (let row = -4; row <= 3; row++) {
        const y = row * 16 + 246 + roll() * 4;
        const w = Math.sqrt(177 ** 2 - (y - 256) ** 2);
        const from = 72 + 24 * roll();
        const pts = [];
        for (let j = 0; j < w - from; j += 4)
          pts.push(256 + s * (from + j), y + 2.9 * Math.sin(j / 7 + row) + roll() * 2.3);
        line(pts, row % 3 ? tint : gold, 1.8 + roll());
      }
    }
    // The second pair ends one pace early.
    for (const s of [-1, 1]) {
      const colour = s < 0 ? "#e8c688" : "#c56938";
      for (let j = 0; j < (s < 0 ? 4 : 3); j++) {
        const x = 256 + s * (31 + 6 * j) + (j % 2 ? 8 : -8), y = 341 + 22 * j;
        g.save();
        g.translate(x, y);
        g.rotate(-s * .27);
        line([0, -2, 1, -8], colour, j > 1 ? 10 : 8);
        circle(-1, 7, 3, colour);
        g.restore();
      }
    }
    circle(256, 256, 66, "#83562e", 4);
    circle(256, 256, 60, "#07171d");
    circle(256, 256, 57, worn ? tint : dark, 4);
    circle(256, 256, 39, worn ? "#93653d" : "#203638", 3);
    for (const s of [-1, 1]) {
      const x = 256 + s * 13;
      circle(x, 256, 7, worn ? gold : "#37545a", 4);
    }
    for (let i = 0; i < (worn ? 119 : 36); i++) {
      const a = roll() * tau, r = 48 + roll() * 34;
      const x = 256 + r * Math.sin(a), y = 256 + r * Math.cos(a);
      line([x, y, x + roll() * 6 - 3, y - 3 + roll() * 6], i % 3 ? "#2d160d62" : "#fed99399", 1.6);
    }
    for (let i = 0; i < 37; i++) {
      const x = 56 + roll() * 390, y = 76 + roll() * 378;
      line([x - 6, y - 11, x + 3, y + 4, x + 19, y + 14], "#ffedc226", roll() * 1.7);
    }
  }, sea ? 97 : 51, 1.24);
}

// One scar in each setting matches the two studs on the little ring.
export function setting(k, parent, root, game) {
  const { sea, mat: m } = k;
  const at = game.level.pickups[0];
  const mine = game.progression.clues.includes(at.cargo);
  const other = game.progression.clues.includes(sea ? "sun_crumb" : "tide_ring");
  const reveal = impression(k, root, game, mine, other);
  const r = sea ? .077 : .072;
  const o = k.group(parent, at.x, at.y, at.z);
  if (!sea) o.rotation.y = -Math.PI / 2;
  const map = k.own(dial(sea, other, mine));
  const metal = k.own(new T.MeshStandardMaterial({
    map, bumpMap: map, bumpScale: .00018, roughness: .52, metalness: .14,
    emissive: 0xfff2db, emissiveMap: map, emissiveIntensity: .11,
  }));
  flat(k.mesh(o, new T.CircleGeometry(r, 72), metal, 0, .00029, 0));
  flat(k.ring(o, m.brass, 0, -.00028, 0, r + .0009, .00194, 68, 7));
  if (sea) flat(k.ring(o, m.edge, 0, -.00053, 0, r + .0147, .00147, 68, 6));
  for (let i = 0; i < 8; i++) {
    const a = tau * (i + .5) / 8, x = (r + .008) * Math.cos(a), z = (r + .008) * Math.sin(a);
    const y = sea ? .0004 : .0023;
    k.peg(o, m.copper, x, y, z, .003, .0011, 10);
    k.box(o, m.edge, x, y + .00065, z, .004, .0006, .00072).rotation.y = i * 2.41;
  }
  // Quiet after a previous recovery. A fresh theft starts a short glow
  // on the same tick as the other player's change of light and sound.
  return () => {
    const elapsed = (game.tick - game.changedAt) / RATE;
    const read = !mine && game.changed ? smooth(.03, .73, elapsed) : 0;
    const fade = game.changed ? 1 - smooth(1.92, 6.5, elapsed) : 0;
    metal.emissiveIntensity = (mine ? .43 : .095) + read * (.38 + .81 * fade);
    reveal();
  };
}
