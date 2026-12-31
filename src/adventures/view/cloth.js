// Two places on one piece of linen. In one yard it has taken salt. In
// the other the opposite corner has begun to char. There is only one
// spoon in either place, and it fits the other impression exactly.
import * as T from "three";
import { print } from "./print.js";

const width = 768, height = 448, pitch = .0005;
const left = [338,151,-.187], right = [430,274,.4];

function linen(sea) {
  return print(width,height,({g, paper, line, circle, roll}) => {
    paper("#d6b67d");
    // Check woven through the cloth and a double line of backstitch.
    for (let side = 0; side < 2; side++) {
      g.save();
      if (side) g.rotate(Math.PI / 2);
      for (let i = 0; i < (side ? height : width); i += 2) {
        const v = i % 64, hem = Math.min(i,(side ? height : width) - i);
        g.fillStyle = v < 18 || v > 62 || v === 22 ? "#7730235e" : roll() < .5 ? "#1b353819" : "#ffeeaa34";
        if (hem > 21 && hem < 29) g.fillStyle = "#5421187e";
        g.fillRect(i,0,2,side ? -width : height);
      }
      g.restore();
    }
    for (let i = 0; i < width + height; i += 12) {
      for (const s of [11,-11]) {
        const x = s > 0 ? s : width + s, y = s > 0 ? s : height + s;
        if (i < width) line([i,y,i+6,y + roll()*2],"#f1dcaa",3);
        else line([x,i-width,x + roll()*2,i-width+6],"#f1dcaa",3);
      }
    }
    // Pale pressure marks in the nap. No duplicate handles above them.
    for (const [x,y,angle] of [left,right]) {
      g.save();
      g.translate(x,y);
      g.rotate(angle);
      g.shadowBlur = 7;
      g.shadowColor = "#462b26";
      g.fillStyle = "#ede5c198";
      g.beginPath();
      g.ellipse(-82,0,35,24,0,0,Math.PI*2);
      g.fill();
      line([-49,.2,57,-.8,91,0],"#e4cea8b4",12);
      g.beginPath();
      g.ellipse(90,0,26,11,0,0,Math.PI*2);
      g.fill();
      g.restore();
    }
    // Two old saucer rings. Above one is a high post, on the other a
    // shorter one and the same scrap of red as the knot on the shore.
    for (let i = 0; i < 2; i++) {
      const x = i ? 644 : 125, y = i ? 269 : 163, r = i ? 74 : 88;
      for (let j = 0; j < 40; j++) {
        const turn = roll() * 2 * Math.PI;
        circle(x,y,r + roll()*9,"#452a1623",1.8 + roll()*5,turn,turn+.1+roll()*.58);
      }
      circle(x,y,r*.81,"#3e25172a",4);
      const high = i ? 24 : 44;
      line([x,y+21,x,y-high],"#56362b",6);
      circle(x,y-high,7,"#573329");
      line([x-27,y+23,x+27,y+23],"#503124",4);
      if (i) line([x+16,y-22,x-8,y-17,x-17,y-6,x+7,y,x+8,y+9],"#a02b13",6);
    }
    // A line of stitches comes undone.
    for (let i = 0; i < 22; i++) {
      const x = 61 + i*10;
      line([x,346+7*Math.cos(.41*i),x+7,347+7*Math.cos(.41*i)],"#9b3019",4);
    }
    for (let j = 0; j < 740; j++) {
      const x = width * roll(), y = height * roll();
      const d = Math.hypot(sea ? x : width - x, sea ? height - y : y);
      if (d < 131 + 54 * roll()) circle(x,y,21 + 24 * roll(),sea ? "#d8e9de62" : "#221b17c1");
      else circle(x,y,.42 + roll()*2,roll() < .46 ? "#4020125b" : "#feecc65a");
    }
  },801,1.55);
}

function hem(k, setting, spot) {
  const m = k.mat;
  const [u,v] = k.sea ? right : left;
  const centre = k.group(setting, spot.x + pitch * (width / 2 - u), spot.y, spot.z + pitch * (height / 2 - v));
  const shape = new T.PlaneGeometry(width*pitch,height*pitch,32,20).rotateX(-Math.PI / 2);
  const p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setXYZ(i,x + .00082 * Math.cos(z*52 + x*14),.00056 + .00023 * Math.sin(131*x + z * 44),
      z + .00049 * Math.sin(x*174) + .00029 * Math.cos(52*x + z*9));
  }
  shape.computeVertexNormals();
  k.mesh(centre, shape, k.paper(linen(k.sea),.84));
  for (let i = 0; i < 15; i++) {
    const x = -.182 + i * .0053;
    const length = .004 + .003 * Math.cos(i*2.87) + .002 * Math.sin(i*3.41);
    k.rod(centre, i % 3 ? m.linen : m.red, [x,.0004,.111], [x+length*.31,.00041,.112+length],.00058,5);
  }
}

export function places(k, setting, g) {
  const spot = g.level.pickups.find((it) => it.cargo === "silver_spoon");
  hem(k,setting,spot);
  const m = k.mat;
  if (!k.sea) {
    // In the hot yard the loose thread ends at a blackened knot.
    k.cord(setting,m.red,[[-1.057,.3279,-1.747],[-1.048,.3279,-1.718],[-1.079,.3279,-1.712],
      [-1.083,.3279,-1.694],[-1.057,.3279,-1.701],[-1.072,.329,-1.715]],.0016,15);
    k.cord(setting,m.soot,[[-1.072,.329,-1.715],[-1.1,.328,-1.73],[-1.123,.328,-1.707]],.0017,9);
    return;
  }
  // Follow the thread, through the standing band, to the overturned
  // boat. Go round the west edge of the runnel to keep it above water.
  const knots = [[-1.814,.1316,-2.154],[-1.838,.1316,-2.136],[-1.834,.1316,-2.074],
    [-1.847,.1314,-2.04],[-1.848,.129,-2.029],[-1.847,.113,-2.028],
    [-1.853,.046,-2.028],[-1.84,.008,-2.021],[-1.839,.002,-2.01],[-1.872,.002,-1.933]];
  k.cord(setting,m.red,knots,.00197,43,6);
  const line = [[-1.872,.002,-1.933],[-1.893,.002,-1.831],[-1.821,.002,-1.741],
    [-1.867,.002,-1.678],[-1.81,.002,-1.531],[-1.733,.002,-1.489],[-1.724,.002,-1.34],
    [-1.815,.002,-1.258],[-1.73,.002,-1.212],[-1.747,.002,-1.068],[-1.711,.002,-1.01],
    [-1.754,.002,-.957],[-1.629,.002,-.862],[-1.638,.002,-.806],[-1.611,.002,-.722]];
  k.cord(setting,m.red,line,.00226,85,6);
  k.cord(setting,m.red,[line.at(-1),[-1.609,.003,-.713],[-1.61,.011,-.698],[-1.635,.069,-.69],
    [-1.62,.109,-.692],[-1.621,.144,-.692]],.00221,22,6);
  for (const i of [2,6,10,13]) {
    const [x,,z] = line[i];
    k.rod(setting,m.copper,[x-.006,.002,z],[x+.006,.002,z],.00177,5);
  }
}
