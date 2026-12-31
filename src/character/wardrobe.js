// Retain the skinned body and its named attachment points. All cutting is
// done once, in bind millimetres. The pattern numbers come from the islands
// in figure.glb and the measurements in art/character/coat.py.
import { SRGBColorSpace } from "three";
import { loadAll } from "../render/load.js";
import { ease } from "./pattern.js";
import { workshirt, closeArmholes } from "./workshirt.js";
import { keeper } from "./keeper.js";
import { band } from "./trimmings.js";
import albedo from "../../assets/character/coat-color.webp";
import relief from "../../assets/character/coat-shape.webp";

const { sin, cos, exp, abs, atan2, hypot, min, max, sign } = Math;
const gauss = (x, scale) => exp(-((x / scale) ** 2));
const within = (x, lo, hi) => max(lo, min(hi, x));
const atlas = (uv, i, x, y) => uv.setXY(i, x / 192, y / 160);

// The two legs share a mirrored cut. The independently stitched repairs
// and laces follow their own islands. Last comes the armhole gusset.
const tail = 9645, body = 13631, collar = 25692, rope = 27163, hooks = 37339;
const laces = 37955, repairs = 38987, neckCord = 42064, inset = 42334;
const darns = [[38987, 39491, 1.14, .71, .46],
  [39926, 40455, .45, .64, .72], [40995, 41524, .77, .63, .49]];

function leggings(x, y, z) {
  const side = sign(x), s = abs(x);
  const pivot = y < 49.23 ? .102 : .114;
  const knee = 49.23 - y;
  const dx = s - (17.47 + pivot * knee);
  const dz = z - 6.98 - (knee > 0 ? .085 : -.076) * knee;
  const angle = atan2(dx, -dz), back = .5 - .5 * cos(angle);
  const drape = sin(angle * 2 + .3 * side);
  const fold = knee + 1.26 * drape - .8 * cos(angle);
  const pinch = (.78 * gauss(fold - 3.3, 1.6) - .71 * gauss(fold, 1.25)
    + .63 * gauss(fold + 4.1, 2.1)) * (.21 + .79 * back);
  const ankle = 23.8 + .73 * drape;
  const puff = .95 * gauss(y - ankle - 1.5, 1.42) - .62 * gauss(y - ankle + .67, .93)
    + .35 * sin(2 * y + 1.86 * angle) * (1 - ease(y, 19, 25));
  const taper = -1.21 * (1 - ease(y, 21, 44)) - .38 * gauss(knee, 9.4);
  // Apply the same displacement to repairs and the little bar tacks on
  // their edges. A patch must never slip into the underlying trouser.
  const dist = max(3.4, hypot(dx, dz));
  const lift = (pinch + puff + taper) * (1 - ease(y, 64, 78));
  // The wrapped ankle tapers into the shoe. Both surfaces follow the
  // shin here. Leave the leather welt outside the woven stocking and
  // keep a single closed outline even when the toe is raised.
  const shoe = 1 - ease(y, 12.5, 21.5);
  const X = s + dx * lift / dist, Z = z + dz * lift / dist;
  const reach = .91 + .035 * sin(3 * angle + .17 * y);
  const endX = 21.14 + 4.58 * sin(angle) * reach, endZ = 10.1 - 5.52 * cos(angle) * reach;
  return [side * (X + (endX - X) * shoe), y, Z + (endZ - Z) * shoe, lift];
}

function tailor(mesh) {
  const g = mesh.geometry;
  closeArmholes(g);
  const { position: p, uv, color: c } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000, y = p.getY(i) * 1000, z = p.getZ(i) * 1000;
    const u = uv.getX(i) * 30;
    const tone = (c.getX(i) + c.getY(i) + c.getZ(i)) / 3;
    let r = 1, green = 1, b = 1, shade;
    if (i < tail || (i >= repairs && i < neckCord)) {
      const [X, Y, Z, relief] = leggings(x, y, z);
      p.setXYZ(i, X * .001, Y * .001, Z * .001);
      if (i < tail) {
        shade = tone / .157 * (1 + .088 * relief);
        atlas(uv, i, 154 + u * sign(x), y - 5);
      } else {
        const patch = darns.find(([a, b]) => a <= i && i < b);
        if (patch) {
          [, , r, green, b] = patch;
          shade = tone / (patch === darns[0] ? .218 : patch === darns[1] ? .16 : .3);
        } else {
          r = 1.25; green = 1.07; b = .84;
          shade = tone / .315;
        }
        atlas(uv, i, 165 + .64 * (abs(x) - 15), 121 + (y - 51) * .49);
      }
    } else if (i < body) {
      // Fold back the pale underlayer. Lift it more on the working side
      // and take it in between the thigh hinges and the belt.
      const hem = 1 - ease(y, 79, 99);
      const t = atan2(x, 6 - z);
      const fold = .76 * sin(11 * t + .17 * y) + .41 * sin(7 * t);
      const turned = (4.14 + 3.44 * gauss(x + 13.2, 7.15) + .48 * fold) * hem;
      const take = 1 - .079 * hem + .017 * fold;
      p.setXYZ(i, .001 * x * take, .001 * (y + turned), .001 * (6 + (z - 6) * (1 + .013 * fold)));
      shade = tone / .581 * (1 + .08 * fold);
      atlas(uv, i, 58 + u, y - 11);
    } else if (i < collar) {
      const a = abs(u), t = atan2(x, 7 - z);
      const flank = ease(a, 9, 23);
      const gather = gauss(y - 108, 4.46) * (.59 + .41 * sin(13 * t + .41 * y));
      const bias = .43 * sin(.62 * (y - 117) - .44 * a) * gauss(y - 116, 8) * flank;
      const yoke = gauss(y - 137, 7.2) * flank * ease(abs(x), 12, 21);
      const swell = gather + bias;
      p.setXYZ(i, .001 * (x + sin(t) * swell), .001 * (y + .61 * yoke), .001 * (z - cos(t) * swell));
      shade = tone / .213 * (1 + .073 * bias);
      atlas(uv, i, 58 + u, y - 92);
    } else if (i < rope) {
      shade = tone / .283;
      p.setXYZ(i, x * .00098, .001 * (y - 2.75 * ease(y, 147, 161)), .001 * z);
      atlas(uv, i, 58 + u, y - 16);
    } else if (i < laces || (i >= neckCord && i < inset)) {
      // Rope, knot, hanging ends and belt loops. Darken handled sections.
      const loop = i >= hooks;
      shade = tone / (loop ? .284 : .216);
      r = loop ? .94 : 1.15;
      green = loop ? .64 : 1.04;
      b = loop ? .51 : .91;
      atlas(uv, i, 130 + .54 * x, 123 + (y - 103) * .54);
    } else if (i < repairs) {
      shade = tone / .094;
      r = 1.12; green = .75; b = .52;
      atlas(uv, i, 129 + x, 123 + (y - 134));
    } else {
      // The reinforced facing, inside each armpit.
      shade = tone / .123;
      atlas(uv, i, 132 + .62 * z, 150 + (y - 129) * .44);
    }
    const light = within(.5 * shade, .045, .98);
    c.setXYZ(i, min(.998, light * r), min(.998, light * green), min(.998, light * b));
  }
  band(mesh, atlas);
  g.computeVertexNormals();
}

function neckerchief(g) {
  const { position: p, color: c, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000, y = p.getY(i) * 1000, z = p.getZ(i) * 1000;
    if (y >= 170) {
      // The cap lies in the shadow of the combed locks.
      c.setXYZ(i, .29, .29, .29);
      p.setXYZ(i, x * .000976, .174 + (y - 174) * .00097, .008 + (z - 8) * .000977);
      atlas(uv, i, 181 + .46 * x, 155 + (y - 179) * .33);
      continue;
    }
    const t = atan2(x, 9 - z);
    const front = max(0, cos(t)), sag = 4 * front * (1 - ease(y, 150, 159)) * (1 + .37 * sin(3 * t + .4));
    const roll = y - 157 + 2.15 * sin(1.7 * t - .4) + .52 * sin(5 * t);
    const ripple = .43 * cos(.96 * roll) + .71 * gauss(roll + 1, 1.53) - .62 * gauss(roll - 1.6, .94);
    const across = .854 + .077 * ripple;
    // Keep enough vertical slack for the neck bend over the covered pie.
    p.setXYZ(i, x * .001 * across, .001 * (153.75 + .90 * (y - 158) + x * .146 - sag),
      .001 * (9 + (z - 9) * across - .61 * sag));
    const value = within((c.getX(i) / .397) * (1 + .19 * ripple), .066, .98);
    c.setXYZ(i, value, value, value);
    atlas(uv, i, 58 + uv.getX(i) * 30, y - 50);
  }
  g.computeVertexNormals();
}

let maps;
export async function wardrobe(object) {
  const [color, normal] = await (maps ??= loadAll([albedo, relief], false));
  color.colorSpace = SRGBColorSpace;
  color.anisotropy = normal.anisotropy = 6;
  const cloth = workshirt(color, normal, true);
  cloth.vertexColors = true;
  cloth.color.setScalar(2);
  tailor(object.getObjectByName("cloth"));
  const scarf = object.getObjectByName("headcloth");
  neckerchief(scarf.geometry);
  keeper(scarf, atlas);
  return cloth;
}
