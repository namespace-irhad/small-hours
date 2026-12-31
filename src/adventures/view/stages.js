// The west wire has let down its folding stair. At each joint, the web
// folds against the porcelain above, like a leaf on a row of hinges.
import * as T from "three";
import { dimensions } from "./fixtures.js";
import { print } from "./print.js";

function evaporated() {
  return print(320,320,({ roll, line, paper }) => {
    paper("#d1d9d1");
    // Broken cell walls. Carry them to the very edge of the salt.
    const rows = [];
    for (let j = 0; j <= 6; j++) {
      const row = [];
      for (let i = 0; i <= 5; i++) {
        const p = [78*i-34 + 26*roll() + (j%2 ? 24 : 0),62*j - 27 + roll()*32];
        const join = (q) => {
          const a = [p[0],p[1], (p[0]+q[0])*.5+roll()*12-6,(p[1]+q[1])*.5+roll()*12-6,...q];
          line(a,"#feffeded",7);
          line(a,"#374a456f",3);
          line(a,"#1429318a",1.1);
        };
        if (j) join(rows[j-1][i]);
        if (i) join(row[i-1]);
        row.push(p);
      }
      rows.push(row);
    }
    for (let i = 0; i < 870; i++) {
      const x = 320*roll(), y = 320*roll();
      line([x,y,x+roll()*7,y-1.1],i%2 ? "#5a777823" : "#fffffc94",.7+2.54*roll());
    }
  },7975,1.64);
}

function face(k,o,w,h,d) {
  const m = k.mat;
  k.box(o,m.oak,0,h*.5,0,w-.008,h,d-.004,.002);
  for (const side of [-1,1]) {
    const x = side*(w*.5-.0176);
    k.box(o,m.copper,x,h*.5,-d*.39,.024,h,.006,.001);
    k.box(o,m.red,x,h*.58,-d*.52,.0093,h*.84,.0024);
    for (const y of [.009,h-.009])
      k.peg(o,m.edge,x,y,-d*.54,.0049,.0064,7).rotation.x = Math.PI/2;
  }
  // Bright double-stroke on each face. The same marks at the top
  // continue down to actual iron, visible beside the edge.
  for (const sign of [-1,1]) {
    k.box(o,m.brass,0,h*.54,d*.46*sign,w*.65,.017,.006,.002);
    for (const x of [-.018,.018])
      k.box(o,m.wick,x,h*.54,d*.552*sign,.0056,.024,.002).rotation.z = -.27;
  }
}

function step(k,scenery,b,snow) {
  const { w,h,d,x,z,base } = dimensions(b), m = k.mat;
  const o = k.group(scenery,x,base,z);
  if (b.kind === "web") { face(k,o,w,h,d); return; }
  if (b.kind === "brace") {
    k.box(o,m.glass,0,h*.5,0,w,h,d,.005);
    k.box(o,m.brass,0,h*.35,0,w+.003,.013,d+.002,.003);
    return;
  }
  const salt = b.surface === "crust", wet = b.surface === "brine";
  const lining = wet ? m.glass : salt ? m.salt : b.surface === "stone" ? m.pearls : m.pine;
  k.box(o,m.iron,0,.012,0,w,.024,d,.003);
  const boards = b.surface === "board" ? Math.ceil(w/.124) : 1;
  for (let i = 0; i < boards; i++)
    k.box(o, i%2 ? m.wood : lining, ((i+.5)/boards-.5)*w, h-.009, 0, w/boards-.0014, .018, d, .0016);
  if (salt)
    k.mesh(o,new T.PlaneGeometry(w-.005,d-.004).rotateX(-Math.PI/2),snow,0,h+.000071,0);
  for (const sign of [-1,1]) {
    const x = sign * (w*.5-.015);
    k.box(o,m.copper,0,h*.46,sign*(d*.5-.0015),w,.011,.006,.002);
    k.box(o,m.red,x,h*.46,0,.012,h+.00023,d,.0018);
    for (const z of [-.404,.404]) {
      k.peg(o,m.brass,x,h-.00034,z*d,.007,.003,8);
      k.box(o,m.black,x,h+.00123,z*d,.006,.00045,.0015).rotation.y = z;
    }
    if (wet) {
      const y = h+.00063;
      for (let j = 0; j < 3; j++) {
        const r = .034+.006*j, a = k.ring(o,m.trim,x*.57,y,sign*.062,r,.00065,28,4);
        a.scale.y = .55;
        a.rotation.x = Math.PI/2;
      }
    }
  }
  if (b.name === "store") {
    for (const side of [-1,1]) {
      const at = .093 * side;
      k.box(o,m.rail,-w*.5+.044,h+.00063,at,.089,.0016,.023,.0003);
      for (let j=0;j<4;j++)
        k.box(o,j ? m.brass : m.trim,-w*.5+.012+j*.018,h+.00153,at,.004,.001,.037);
    }
  }
}

export function rigging(k,scenery,level) {
  const snow = k.paper(evaporated(),1.13), m = k.mat;
  for (const b of level.boxes) {
    if (["stage","brace","web"].includes(b.kind)) step(k,scenery,b,snow);
  }
  // Iron straps around the actual insulator. Beads of porcelain above
  // and below each make it possible to read both turns from the ground.
  const pole = level.boxes.find((b) => b.name === "west-mast");
  const o = k.group(scenery,pole.x,0,pole.z);
  for (const b of level.boxes) if (b.kind === "brace") {
    const { h,y } = dimensions(b);
    k.peg(o,m.brass,0,y,0,pole.radius-.007,h*.64,36);
    for (const sign of [-1,1]) {
      const at = y+h*.28*sign;
      k.ring(o,m.copper,0,at,0,pole.radius-.006,.006,38,6).rotation.x = Math.PI/2;
    }
    for (let i = 0; i < 16; i++) {
      const a = i*Math.PI/8, r = pole.radius-.007;
      k.peg(o,i%4 ? m.pearls : m.trim,Math.sin(a)*r,y,Math.cos(a)*r,.008,.014,7)
        .rotation.set(Math.PI/2,a,0,"YXZ");
    }
  }
  // A wire through a cleat at his elbow, disappearing into the binding.
  k.cord(scenery,m.red,[[-.861,1.375,1.801],[-.89,1.359,1.779],[-.99,1.356,1.702],
    [-1.26,1.356,1.665],[-1.401,1.356,1.65],[-1.476,1.356,1.573],[-1.47,1.322,1.533]],.0022,30);
}
