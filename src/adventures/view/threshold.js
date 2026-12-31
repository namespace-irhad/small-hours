// A way into the crawlspace under the burrow. The landing still ends at the
// solid rim. E draws the sack across the brass sill. Behind it, the boards
// and the two candle stubs sit deep enough for real parallax as he comes in.
import * as T from "three";
import { DAWN, RATE, smooth } from "../measure.js";

const tau = Math.PI * 2;
const radius = (door) => .33 * door.width;
const half = (door) => radius(door) + .048;
const spring = .16;
const wicksAt = [new T.Vector3(-.037, .088, -.219), new T.Vector3(.041, .071, -.248)];
const depth = (level, e) => (Math.abs(Math.sin(e.yaw)) > .5 ? level.bounds.x - e.x : level.bounds.z - e.z) - .009;

export function candle(level, e, out) {
  const s = Math.sin(e.yaw), c = Math.cos(e.yaw), at = wicksAt[0], z = at.z - depth(level, e);
  return out.set(e.x + z * s + at.x * c, e.y + at.y, e.z + z * c - at.x * s);
}

// Cut the long faces at each jamb. This affects only the facing of the wall.
// All the travel and hand tests still meet the shared rim at the sill.
export function wallPieces(wall, exits) {
  const east = wall.name === "rim-east", south = wall.name === "rim-south";
  if (!east && !south) return [wall];
  const axis = east ? 2 : 0;
  const pieces = [], start = wall.min.slice();
  const until = (x) => {
    if (x <= start[axis]) return;
    const max = wall.max.slice();
    max[axis] = x;
    pieces.push({ ...wall, min: start.slice(), max });
  };
  const cuts = exits.filter((e) => east === (Math.sin(e.yaw) < -.5))
    .map((e) => ({ centre: east ? e.z : e.x, r: half(e) }))
    .sort((a, b) => a.centre - b.centre);
  for (const { centre, r } of cuts) {
    until(centre - r);
    start[axis] = centre + r;
  }
  until(wall.max[axis]);
  return pieces;
}

function lintel(k, o, e, studs) {
  const m = k.mat, w = half(e), r = radius(e), h = spring;
  const face = new T.Shape();
  face.moveTo(-w, -.06);
  face.lineTo(-r, -.06);
  face.lineTo(-r, h);
  face.absarc(0, h, r, Math.PI, 0, true);
  face.lineTo(r, -.06);
  face.lineTo(w, -.06);
  face.lineTo(w, .45 - e.y);
  face.lineTo(-w, .45 - e.y);
  face.closePath();
  const geo = new T.ExtrudeGeometry(face, { depth: .208, bevelEnabled: false, curveSegments: 20 });
  k.mesh(o, geo, m.oak, 0, 0, -.208);
  for (const a of [-1, 1]) {
    k.box(o, m.wood, a * (w - .011), .199 - e.y, .002, .028, .472, .029, .0021);
    for (const y of [.079, .391]) k.orb(o, m.iron, a * (w - .011), y, .0164, .0047, 9);
  }
  k.box(o, m.wood, 0, .446 - e.y, -.089, 2 * w + .035, .023, .248, .004);
  k.box(o, m.brass, 0, .433 - e.y, .022, 2 * w + .018, .007, .009);
  const path = [[-r, 0, 0]];
  for (let q = 0; q <= 18; q++) {
    const a = q / 18 * Math.PI;
    path.push([-Math.cos(a) * r, h + Math.sin(a) * r, 0]);
  }
  path.push([r, 0, 0]);
  for (const [material, tube, depth] of [[m.wood, .021, .006], [m.brass, .007, .026], [m.red, .0036, .032]])
    k.cord(o, material, path, tube, 46, 8).position.z = depth;
  for (const a of [-1, 1]) {
    k.box(o, m.iron, r * a, .03, .005, .059, .06, .05, .005);
    k.orb(o, m.light, r * a, .146, .037, .0134, 12);
    k.peg(o, m.brass, r * a, .124, .036, .019, .021, 18, .012);
    k.peg(o, m.brass, r * a, .164, .036, .019, .009, 18, .008);
    for (const side of [-1, 1])
      k.peg(o, m.oak, r * a + side * .011, .145, .044, .0017, .033, 6);
  }
  k.box(o, m.pine, 0, .005, .023, 2 * r + .068, .01, .061, .003);
  k.box(o, m.brass, 0, .0103, .017, 2 * r + .028, .0018, .011);
  // The same two settings as those on the die and in the burrow. A borrowed
  // light goes out again when the sack is left on the other side of the room.
  for (const a of [-1, 1]) {
    const x = a * (r + .001);
    k.peg(o, m.brass, x, .229, .031, .016, .01, 19).rotation.x = Math.PI / 2;
    k.orb(o, studs[a > 0 ? 1 : 0], x, .229, .036, .011, 14).scale.z = .62;
    k.ring(o, m.edge, x, .229, .037, .0122, .0019, 22, 5);
  }
}

function watch(k, o, moving, e, marks, index) {
  const m = k.mat, y = spring + radius(e) + .055;
  const f = k.group(o, 0, y, .023);
  k.peg(f, m.brass, 0, 0, -.005, .056, .033, 35).rotation.x = Math.PI / 2;
  k.peg(f, m.soot, 0, 0, .011, .049, .003, 35).rotation.x = Math.PI / 2;
  k.ring(f, m.edge, 0, 0, .014, .0495, .0037);
  for (let i = 0; i < 10; i++) {
    const a = tau * i / 10;
    const mark = k.group(f);
    mark.rotation.z = -a;
    const position = k.group(mark, 0, .039, .013);
    position.updateWorldMatrix(true, false);
    marks.setMatrixAt(index * 10 + i, position.matrixWorld);
    k.peg(mark, m.edge, 0, .026, .013, .0019, .003, 7).rotation.x = Math.PI / 2;
  }
  k.orb(f, m.edge, 0, 0, .02, .0071, 12).scale.z = .66;
  const hand = k.group(moving, 0, y, .041);
  k.box(hand, m.light, 0, .013, 0, .0034, .05, .0021);
  return hand;
}

// Light a very small recess independently of the outdoor key light. The
// local coordinates work at either angle. Shade both candle cups and the
// timbers together in one draw, without two more shadow-casting lights.
function lining(k, wicks, at) {
  return k.own(new T.ShaderMaterial({
    uniforms: { wicks, pits: { value: k.map }, first: { value: at[0] }, last: { value: at[1] } },
    vertexShader: `attribute vec3 dye;
      varying vec3 vHere, vNormal, vDye;
      void main(){
        vHere = position;
        vNormal = normal;
        vDye = dye;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `uniform sampler2D pits;
      uniform vec3 first, last;
      uniform vec2 wicks;
      varying vec3 vHere, vNormal, vDye;
      float flame(vec3 wick, vec3 n) {
        vec3 to = wick - vHere;
        float d = .001 + dot(to,to);
        return (.23 + .77 * max(0.,dot(n, to) * inversesqrt(d))) * .022 / d;
      }
      void main(){
        vec3 n = normalize(vNormal);
        vec2 at = abs(n.y) > .7 ? vHere.zx : vec2(vHere.z + vHere.x, vHere.y);
        vec4 dust = texture2D(pits, at * 2.47);
        float oak = .25 + dust.a * .76 + dust.g * .39 + .2 * dust.b;
        vec3 light = vec3(.082,.029,.017) + vec3(1.13,.58,.18) * wicks.x * flame(first,n);
        light += vec3(.95,.68,.31) * wicks.y * flame(last,n);
        light += vec3(.069,.063,.051) * smoothstep(-.23,.015,vHere.z);
        gl_FragColor = vec4(vDye * oak * light, 1.);
      }`,
  }));
}

function tunnel(k, o, material, at, r) {
  const colour = new T.Color();
  const paint = (part, tone) => {
    const geom = part.geometry, count = geom.attributes.position.count;
    const attr = new T.BufferAttribute(new Float32Array(3 * count), 3);
    colour.setHex(tone);
    for (let i = 0; i < count; i++) attr.setXYZ(i, colour.r, colour.g, colour.b);
    geom.setAttribute("dye", attr);
    return part;
  };
  const timber = k.group(o);
  const plank = (tone, ...dims) => paint(k.box(timber, material, ...dims), tone);
  const wall = 0x643225, light = 0xbb7742, medium = 0x955332, dark = 0x48251c;
  const width = .315;
  plank(dark, 0, -.019, -.214, width, .019, .44);
  plank(wall, 0, .17, -.437, width, .34, .02);
  for (let i = 0; i < 7; i++) {
    plank(i % 3 ? medium : light, width * (i - 3) / 7, -.0069, -.214,
      width / 7 - .001, .015, .434, .0016);
    plank(i % 2 ? medium : wall, 0, .024 + .048 * i, -.424, width, .046, .016, .0014);
  }
  for (const a of [-1, 1]) {
    plank(dark, a * (r + .007), .153, -.217, .019, .343, .446);
    for (let i = 0; i < 6; i++)
      plank(i % 3 ? wall : medium, a * (r - .002), .028 + .052 * i, -.214, .009, .05, .43, .0016);
    for (const z of [-.37, -.151])
      plank(medium, a * (r - .019), .16, z, .023, .32, .026, .002);
  }
  plank(dark, 0, .305, -.216, width, .019, .44);
  for (const z of [-.37, -.151])
    plank(medium, 0, .253, z, width - .05, .027, .032, .002).rotation.z = -.047;
  // A single strand passes through both little saucers and out the other
  // side. It still goes somewhere when only the first candle is burning.
  paint(k.cord(timber, material, [[.03, .0032, 0], [-.012, .004, -.077],
    [-.058, .003, -.162], [-.025, .003, -.202], [.045, .003, -.213], [.059, .003, -.252],
    [.082, .023, -.317], [.09, .098, -.346], [.077, .21, -.372], [.055, .25, -.373]],
  .002, 34), 0xc92814);
  for (const p of at) {
    const { x, y, z } = p;
    paint(k.peg(timber, material, x, .006, z, .031, .009, 20, .036), 0xcb8744);
    paint(k.peg(timber, material, x, .011, z, .03, .002, 20), 0x825239);
    paint(k.peg(timber, material, x, (y - .012) / 2, z, .019, y - .032, 18, .016), 0xffdd92);
    for (let j = 0; j < 3; j++)
      paint(k.orb(timber, material, x + .009 * (j - 1), y - .03 - j * .004,
        z + .014, .0041, 8), 0xffdf94).scale.y = 2 + j * .32;
    paint(k.peg(timber, material, x, y - .018, z, .0012, .023, 7), 0x1d1010);
  }
  k.batch(timber);
  for (const part of timber.children) part.castShadow = part.receiveShadow = false;
  return at.map(({ x, y, z }) => {
    const tip = k.turn(o, k.mat.light, x, y - .013, z,
      [[.0001, 0], [.0065, .004], [.006, .011], [.003, .019], [.0001, .029]], 10);
    tip.castShadow = tip.receiveShadow = false;
    return tip;
  });
}

export function thresholds(k, scenery, root, g) {
  const banked = g.progression.clues;
  const live = (id) => banked.includes(id) || (g.body.hasSack && g.player.bag.some((i) => i.cargo === id));
  const wicks = { value: new T.Vector2(1, 0) };
  const boards = lining(k, wicks, wicksAt);
  const studs = [k.bare(0x30474c), k.bare(0x4c301f)];
  const marks = k.own(new T.InstancedMesh(k.own(new T.BoxGeometry(.0038, .011, .002)),
    k.bare(0xffffff), g.level.exits.length * 10));
  root.add(marks);
  const pigment = new T.Color();
  const arches = g.level.exits.map((e, index) => {
    const gap = depth(g.level, e);
    const x = e.x - gap * Math.sin(e.yaw), z = e.z - gap * Math.cos(e.yaw);
    const o = k.group(scenery, x, e.y, z), moving = k.group(root, x, e.y, z);
    o.rotation.y = moving.rotation.y = e.yaw;
    lintel(k, o, e, studs);
    const hand = watch(k, o, moving, e, marks, index);
    const flames = tunnel(k, moving, boards, wicksAt, radius(e));
    return { hand, flames };
  });
  let secondLight = 0, last = -1, then = -1;
  return () => {
    const t = g.night.clock + (g.mode === "play" ? 0 : g.since);
    const elapsed = g.night.clock * RATE / DAWN;
    const a = live("tide_ring"), b = live("sun_crumb");
    const glow = a && b ? 1 : 0;
    secondLight += (glow - secondLight) * (1 - Math.exp(-Math.abs(t - then) * 10));
    then = t;
    const home = g.mode === "home" && g.body.hasSack && g.player.bag.length;
    const rise = home ? 1.26 * smooth(.01, .39, g.since) : 0;
    const first = 1 + .081 * Math.sin(t * 13.4) + .051 * Math.cos(t * 23.39) + rise;
    const second = secondLight * (.85 + .073 * Math.cos(t * 11.97) + rise);
    wicks.value.set(first, second);
    studs[0].color.setHex(a ? 0x88ecfb : 0x30474c).multiplyScalar(a ? 2.9 : 1);
    studs[1].color.setHex(b ? 0xffae32 : 0x4c301f).multiplyScalar(b ? 3.3 : 1);
    const minute = Math.floor(10 * elapsed);
    if (minute !== last || g.night.day > 0) {
      for (let i = 0; i < marks.count; i++) {
        pigment.setHex(i % 10 < minute ? 0x805333 : 0xffd690);
        if (g.night.day > 0 && i % 10 === 9 && minute === 9)
          pigment.setHex(0xff8833).multiplyScalar(1.92 + .83 * Math.cos(t * tau));
        marks.setColorAt(i, pigment);
      }
      marks.instanceColor.needsUpdate = true;
      last = minute;
    }
    for (const { hand, flames } of arches) {
      hand.rotation.z = -tau * elapsed;
      flames[0].scale.y = first;
      flames[0].rotation.z = .087 * Math.sin(11.98 * t);
      flames[1].visible = second > .03;
      flames[1].scale.y = second;
      flames[1].rotation.z = -.09 * Math.cos(13 * t);
    }
  };
}
