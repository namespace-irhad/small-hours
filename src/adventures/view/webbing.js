// A roll of mended linen. The two lines travel away from the reel, up
// the face of the step, and seat in brass keepers above the far landing.
// The entire bearing surface is present as soon as the feet can use it.
import * as T from "three";
import { braid } from "../braid.js";
import { RATE, clamp } from "../measure.js";
import { print } from "./print.js";

function weave(k) {
  const ribbon = print(256, 384, ({ g, paper, line, circle, roll }) => {
    paper("#c69d68");
    for (let i = 0; i < 256; i += 2) {
      const pale = roll() > .46;
      line([i,0,i,384], pale ? "#fff0c140" : "#41190d4c", 1.6);
    }
    for (let y = 0; y < 384; y += 3)
      line([0,y,83,y + roll() * 1.5,170,y,256,y], y % 2 ? "#44211c49" : "#fff7ed31", 1.6);
    for (const side of [-1, 1]) {
      const edge = 128 + side * 95;
      for (const x of [edge,edge - side * 21]) line([x,0,x,384], "#81382b", 3);
      for (let i = 0; i < 24; i++) {
        const y = i * 16;
        line([edge,y,edge - side * 11,y + 8,edge - side * 21,y], "#ac3624", 4.5);
        line([edge,y + 6,edge - side * 11,y + 14,edge - side * 21,y + 6], "#ecbd83", 3.1);
        const hem = edge - side * 27;
        line([hem,y + 4,hem,y + 12], "#754431", 2.8);
      }
    }
    // A homeward mark, worked into each repeat of the weave.
    for (const s of [-1, 1]) {
      const x = 128 + s * 31;
      line([x,111,x,167], "#5f3422", 8);
      line([x + s * 9,108,x - s * 9,108], "#5f3422", 7);
      line([x + s * 6,119,x + s * 6,166], "#edcc92", 2.4);
    }
    circle(128,167,31,"#5f3422",8,0,Math.PI);
    circle(128,167,38,"#edcc92",3,0,Math.PI);
    circle(128,148,7,"#edcc92");
    line([76,215,128,249,180,215], "#9b3021", 10);
    line([76,215,76,203,88,196], "#9b3021", 6);
    line([180,215,180,203,168,196], "#9b3021", 6);
    for (let x = -4; x <= 4; x++) {
      const y = 264 - Math.abs(x) * 7;
      line([128 + x*11,y,128 + x*11,y + 5 + roll()*4], "#853e29", 2.7);
    }
    g.fillStyle = "#552e1f50";
    for (let j = 0; j < 45; j++) g.fillRect(roll()*256,roll()*384,2,3+roll()*16);
  }, 424, 1.22);
  ribbon.wrapT = T.RepeatWrapping;
  return k.paper(ribbon, .863);
}

function band(k, parent, tape, { min, max }) {
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  const o = k.group(parent, .5 * (min[0] + max[0]), max[1], min[2] + d / 2);
  const m = k.mat;
  k.box(o, m.linen, 0, -.009, 0, w, .016, d, .0024);
  const shape = new T.PlaneGeometry(w - .004, d);
  const uv = shape.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * Math.max(1, Math.round(d / (1.5 * w))));
  k.mesh(o, shape, tape).rotation.x = -Math.PI / 2;
  // Thick warp underneath, carried by transverse staves.
  for (const a of [-1, 1])
    k.rod(o, m.red, [a*.43*w, -.02, -d/2], [a*.43*w, -.02, d/2], .009, 7);
  const n = Math.ceil(d / .142);
  for (let i = 0; i < n; i++) {
    const z = (i + .5) * d / n - d / 2;
    k.box(o, m.pine, 0, .006 - h, z, w, .012, .019);
    for (const a of [-1, 1])
      k.peg(o, m.brass, a * .43 * w, -.012, z, .006, .028, 7);
  }
}

function brace(k, parent, b) {
  const { min, max } = b, m = k.mat;
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  const o = k.group(parent, .5 * (min[0] + max[0]), .5 * (min[1] + max[1]), min[2]);
  k.box(o, m.wood, 0, -.003, .5 * d, w, h - .006, d, .004);
  for (let j = -1; j <= 1; j++) {
    const y = j * .052;
    k.box(o, m.edge, 0, y, -.002, w * .84, .008, .005);
    for (const s of [-1,1]) {
      const x = s * w * .434;
      k.rod(o, m.red, [x,y - .015,-.006], [x*.54,y,-.006], .0024);
      k.rod(o, m.red, [x,y + .015,-.006], [x*.54,y,-.006], .0024);
    }
  }
}

function keeper(k, scenery, { strips, post }) {
  const m = k.mat, b = strips.at(-1), { min, max } = b;
  const centre = .5 * (min[0] + max[0]), w = max[0] - min[0];
  const o = k.group(scenery, centre, max[1], post.z);
  // A pocket inside the bar takes the empty roll when the tape pays out.
  k.peg(o, m.soot, 0, -.031, -.018, .019, w * .938, 14).rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    const x = side * .434 * w;
    k.peg(o, m.brass, x, -.031, -.018, .022, .011, 19).rotation.z = Math.PI / 2;
    k.box(o, m.brass, x, -.034, -.029, .01, .063, .011, .003);
    k.ring(o, m.edge, x, .004, 0, .009, .0023, 13, 6);
  }
  // A few red turns in the recess are visible from the landing below.
  for (let i = -4; i <= 4; i++)
    k.peg(o, m.red, i * .012, -.031, -.018, .0201, .0104, 12).rotation.z = Math.PI / 2;
}

function runner(k, root, edge) {
  const o = k.group(root);
  const collar = k.orb(o, k.mat.edge, 0, 0, 0, .0068, 10);
  collar.scale.z = 1.36;
  const amber = k.orb(o, k.mat.light, 0, .0017, -.007, .0054, 8);
  amber.scale.z = 2;
  amber.castShadow = amber.receiveShadow = false;
  return (age) => {
    edge.point(age / edge.duration, o.position);
    amber.visible = age < edge.duration + .121;
    amber.scale.z = .8 + 3.2 * clamp((edge.duration - age) * 5);
  };
}

export function webbing(k, scenery, root, g) {
  const line = g.level.shortcut, m = k.mat;
  const loom = braid(g.level);
  keeper(k, scenery, loom);
  const tied = k.group(root), cloth = k.group(tied);
  const tape = weave(k);
  for (const strip of loom.strips) band(k, cloth, tape, strip);
  for (const b of g.level.boxes) if (b.kind === "riser") brace(k, cloth, b);
  for (const edge of loom.edges) {
    const v = edge.stops;
    for (let i = 1; i < v.length; i++) {
      const points = [v[i-1],v[i]].map(({x,y,z}) => [x,y,z]);
      k.rod(cloth, m.red, points[0], points[1], .0032, 7);
    }
    const first = v[0];
    k.ring(cloth, m.brass, first.x, first.y, first.z, .006, .002, 12, 5);
  }
  k.batch(cloth);
  const snaps = loom.edges.map((edge) => runner(k, tied, edge));
  let before = null, begun = -Infinity;
  return () => {
    if (line.active && before === false) begun = g.tick;
    before = tied.visible = line.active;
    if (!line.active) return;
    const age = (g.tick - begun) / RATE;
    for (const move of snaps) move(age);
  };
}
