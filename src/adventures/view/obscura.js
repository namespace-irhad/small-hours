// The camera was still exposing a strip of film when the sea went up.
// The first frame, on the back of the camera, is upside down. He walks
// over the next three on his way out.
import * as T from "three";
import { print } from "./print.js";
import { dimensions } from "./fixtures.js";

function exposures() {
  return print(512,768,({ g,paper,line,circle,roll }) => {
    paper("#3f2319");
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(0,192*i);
      const indian = "#141622", gold = "#ffc968", lit = "#fff5b8";
      for (const x of [15,497]) {
        for (let j = 9; j < 192; j += 18) {
          g.fillStyle = "#080e13";
          g.fillRect(x-5,j-5,10,12);
          line([x-5,j+7,x+5,j+7],gold,1);
        }
      }
      g.beginPath();
      g.rect(29,6,454,180);
      g.clip();
      const sky = g.createLinearGradient(0,5,0,123);
      sky.addColorStop(0,"#123247");
      sky.addColorStop(.71,"#64bbb7");
      sky.addColorStop(1,"#ffcb81");
      g.fillStyle = sky;
      g.fillRect(25,3,460,188);
      for (let j = 0; j < 93; j++) circle(30+450*roll(),9+96*roll(),roll()*1.13,"#ffefbe");
      // A leaning beacon, the white rim round a low sun and a group of
      // windows. The same three objects give a measure of the change.
      circle(339,74,25,gold,1.75);
      circle(339,74,21,i < 2 ? lit : indian);
      line([98,131,115,43],indian,17);
      line([93,89,113,93],gold,9);
      line([95,66,119,71],gold,9);
      line([101,47,127,51],indian,6);
      line([105,31,116,20,126,35,105,31],indian,5);
      circle(115,41,6,lit);
      line([26,97,80,105,161,118,211,122],indian,19);
      for (let j=0;j<7;j++) {
        const x=398+j*12, y=94-5*j;
        line([x,y,x,137],indian,13);
        line([x-2,y+4,x-2,y+9],lit,3);
      }
      const high = [0,44,109,153][i], span = [242,205,163,99][i];
      const tide = (x) => {
        const t = Math.min(1, Math.max(0,(x-span)/(270-i*51)));
        return 121-high*t*t*(3-2*t)+2.5*Math.cos(.104*x)+1.2*Math.sin(.311*x+i);
      };
      const water = g.createLinearGradient(0,18,0,187);
      water.addColorStop(0,"#318891");
      water.addColorStop(.69,"#134b67");
      water.addColorStop(1,"#11202d");
      const rim = [];
      g.fillStyle = water;
      g.beginPath();
      for (let x=24; x<=488; x+=2) {
        rim.push(x,tide(x));
        g.lineTo(x,tide(x));
      }
      g.lineTo(488,190);
      g.lineTo(24,190);
      g.fill();
      line(rim,"#c0fdf0",2.9);
      for (let j=0;j<287;j++) {
        const x = 27+456*roll(), y = tide(x)+6+157*roll();
        line([x,y,x+3+roll()*14,y-1],j%5 ? "#6da8b895" : "#f8dfaae0",1.6);
      }
      for (let j=0; j<6; j++) {
        const x = 367+j*18, y = tide(x)+34+23*roll();
        if (y > 150) continue;
        line([x,y,x,y+9],lit,4.7);
        line([x+6,y,x+6,y+9],gold,3.1);
      }
      // Two moorings. The end of the thread stays above the water.
      line([25,187,187,160,237,193],indian,26);
      for (const [x,top] of [[156,123],[189,140]]) {
        line([x,177,x+1,top],indian,10.5);
        line([x-6,top,x+8,top],indian,4.8);
      }
      line([181,148,197,148,204,155,211,153],"#ed421d",4);
      g.restore();
      line([27,5+192*i,485,5+192*i,485,186+192*i,27,186+192*i,27,5+192*i],gold,1.2);
    }
  },4217,.96);
}

function slides(k,root,level) {
  const film = k.paper(exposures(),1.09);
  film.emissive.setScalar(.73);
  function frame(i,x,y,z,w,h) {
    const pane = new T.PlaneGeometry(w,h), uv = pane.attributes.uv;
    for (let j=0;j<uv.count;j++) uv.setY(j,(3-i+uv.getY(j))*.25);
    return k.mesh(root,pane,film,x,y,z);
  }
  const a = level.station;
  frame(0,-2.529,.226,a.z,.381,.139).rotation.set(0,Math.PI/2,Math.PI,"YXZ");
  for (const s of level.boxes) if (s.kind === "slide") {
    const { x,y,z,w,d,h,top } = dimensions(s), first = s.name === "slide-a";
    const high = top-.081;
    k.box(root,k.mat.oak,x,y,z,w,h,d,.004);
    frame(first ? 1 : 2,x,high,z-d/2-.00065,w-.033,.144).rotation.y = Math.PI;
    for (const sign of [-1,1]) {
      k.box(root,k.mat.copper,x+sign*(w/2-.008),y,z,.012,h+.001,d+.004,.001);
      for (let j=0;j<3;j++) {
        k.peg(root,k.mat.edge,x+sign*(w/2-.024),top-.001,z+.076*(j-1),.004,.004,8);
      }
    }
    if (first) {
      for (let j=-2;j<=2;j++) k.box(root,k.mat.brass,x,top+.0002,z+.038*j,w-.103,.0007,.004);
    } else {
      frame(3,x,top+.00073,z,w-.05,.141).rotation.set(-Math.PI/2,Math.PI,0,"YXZ");
      for (const side of [-1,1]) k.box(root,k.mat.wick,x,top,z+side*.116,w-.067,.001,.005);
    }
  }
}

function lens(k,root,z) {
  const m = k.mat, o = k.group(root,-1.983,.342,z);
  o.rotation.y = Math.PI/2;
  const axial = (part) => { part.rotation.x = Math.PI/2; return part; };
  axial(k.peg(o,m.brass,0,0,0,.201,.004,36));
  axial(k.peg(o,m.black,0,0,.003,.164,.003,36));
  k.ring(o,m.edge,0,0,.003,.193,.003,48,6);
  k.ring(o,m.copper,0,0,.006,.163,.005,46,6);
  for (let j=0;j<32;j++) {
    const a = j*Math.PI/16, u = Math.cos(a), v = Math.sin(a);
    k.box(o,j%4 ? m.carbon : m.edge,.178*u,.178*v,.003,j%4 ? .012 : .022,.003,.002).rotation.z = a;
  }
  // A blue iris looks into the gold. One bright arc low over the
  // inspection slot is the same width as the way through it.
  const iris = print(320,320,({g,circle,line})=>{
    const shade = g.createRadialGradient(144,112,12,160,160,178);
    shade.addColorStop(0,"#152333");
    shade.addColorStop(.59,"#235960");
    shade.addColorStop(.83,"#55989e");
    shade.addColorStop(1,"#1c222c");
    g.fillStyle = shade;
    g.fillRect(0,0,320,320);
    for (let i=0;i<11;i++) {
      const a=i/11*2*Math.PI, b=a+.63;
      line([160+182*Math.cos(a),160+182*Math.sin(a),160+50*Math.cos(b),160+50*Math.sin(b)],"#152130",4.2);
    }
    circle(160,160,69,"#091323");
    circle(160,160,55,"#a75923",2.7);
    circle(160,160,21,"#ffd269");
    circle(149,141,118,"#fbf4c7b8",12,3.43,4.59);
    circle(149,141,131,"#e2eeeebd",4,3.57,4.35);
    circle(160,168,121,"#a2edf6ae",4,.18,1.93);
  },45712,.74);
  const glass = k.paper(iris);
  glass.emissive.setScalar(.46);
  k.mesh(o,new T.CircleGeometry(.145,44),glass,0,0,.0065);
  k.box(o,m.brass,0,-.202,.002,.297,.012,.009,.002);
  for (const x of [-.126,-.104,.104,.126])
    k.box(o,m.light,x,-.202,.006,.012,.006,.004);
}

export function camera(k,root,level) {
  const m = k.mat;
  for (const b of level.boxes) if (b.kind === "camera") {
    const { x,y,z,w,h,d } = dimensions(b);
    k.box(root,m.oak,x,y,z,w,h,d,.0031);
    if (b.name === "lens") lens(k,root,z);
    if (b.name === "jamb-a" || b.name === "jamb-b") {
      const u = x+w/2;
      for (let i=0;i<10;i++) {
        const at = z + d*((i+.5)/10-.5);
        k.box(root,i%2 ? m.soot : m.red,u,y,at,.014,h-.015,d*.097,.003);
      }
      for (const v of [-1,1]) {
        const at = z+v*(d*.5-.008);
        k.box(root,m.copper,u+.004,y,at,.012,h,.017,.002);
        for (let j=1; j<5; j++) k.peg(root,m.brass,u+.01,j*.123,at,.005,.004,6).rotation.z = Math.PI/2;
      }
    }
  }
  // The cloth hood folds back over the far end. At his own height the
  // pleats give way to the opening of the old dark slide.
  for (const sign of [-1,1]) {
    const x = -2.3175+sign*.2715;
    for (let i=0; i<12; i++)
      k.box(root,i%2 ? m.red : m.soot,x,.033+.047*i,1.607,.111,.046,.017,.004);
    for (const u of [-1,1]) k.box(root,m.brass,x+u*.052,.3,1.611,.008,.59,.011,.001);
  }
  k.box(root,m.iron,-2.3175,.575,1.608,.645,.047,.014,.003);
  for (let j=0;j<19;j++)
    k.box(root,j%4 ? m.edge : m.light,-2.318+.032*(j-9),.577,1.616,.016,.012,.002);
  // One helical lead crosses the floor, passes under the lens and winds
  // out to the lane. It always stops short of the heated shadow edge.
  k.cord(root,m.red,[[-2.493,.012,1.049],[-2.444,.003,1.014],[-2.333,.002,1.016],
    [-2.196,.003,1.175],[-2.15,.003,1.172],[-2.14,.004,1.145],[-2.163,.003,1.114],
    [-2.19,.003,1.129],[-2.174,.003,1.16],[-2.092,.003,1.17],[-1.987,.003,1.185]],.0024,37);
  slides(k,root,level);
}
