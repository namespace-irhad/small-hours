// A spring balance clipped to the lip of the sack. Its limit is the
// breaking load of the dry bank. The two fields repeat the same marks as
// the notice on the landing. No number needs to be read in the dark.
import * as T from "three";
import { HEAVY } from "../trace.js";
import { RATE, clamp } from "../measure.js";
import { print } from "./print.js";

function dial() {
  return print(224,224,({ g, circle, paper, line }) => {
    paper("#d9c7a5");
    for (const sign of [-1, 1]) {
      const at = -Math.PI/2, end = at + 1.31 * sign;
      circle(112,112,74,sign > 0 ? "#a4351f" : "#27545e",33,Math.min(at,end),Math.max(at,end));
    }
    for (let i = -6; i <= 6; i++) {
      const a = i * .209;
      const d = i % 3 ? 77 : 64;
      line([112 + d*Math.sin(a),112 - d*Math.cos(a),112 + 94*Math.sin(a),112 - 94*Math.cos(a)],"#f3eace",3);
    }
    line([112,13,112,63],"#3f281d",7);
    // Intact salt to the left, fractured to the right.
    line([37,142,87,142],"#315561",9);
    line([123,143,142,139,151,127,163,156,171,140,188,144],"#9e351b",9);
    for (const x of [58,165]) circle(x,103,6,"#f7d688");
    circle(112,112,102,"#5f4328",4);
    g.fillStyle = "#92612a";
    g.fillRect(76,173,72,21);
  },762,.9);
}

export function balance(k, rim, nest, g) {
  const m = k.mat;
  // The mouth stands up steeply at the corners. Give the back of the
  // case a millimetre of clearance, then loop both ends under the fold.
  const o = k.group(rim, -.038, .083, -.052);
  o.rotation.set(-.8,.67,-.2,"YXZ");
  const front = (a) => { a.rotation.x = Math.PI / 2; return a; };
  front(k.peg(o,m.copper,0,0,0,.0162,.0058,27));
  k.ring(o,m.edge,0,0,.0032,.0155,.0013,31,6);
  k.mesh(o,new T.CircleGeometry(.0149,32),k.paper(dial(),1.1),0,0,.00313,false);
  for (const s of [-1,1]) {
    const x = .01 * s, reach = s < 0 ? .012 : .0165;
    k.cord(o,m.red,[[x,-.007,-.002],[x,-.011,-.009],[x,-.016,-.012],
      [x,-.018,-reach],[x,-.02,-.008],[x,-.017,-.001],[x,-.011,.001]],.0011,14,5);
  }
  const witness = k.bare(0x67b5c1);
  k.box(o,witness,0,-.0093,.00342,.0084,.0021,.00039);
  const hand = k.group(o,0,0,.00387);
  k.box(hand,m.soot,0,.0047,0,.00152,.0165,.00084);
  front(k.peg(hand,m.iron,0,0,.00049,.00243,.0014,13));
  front(k.peg(hand,m.edge,0,0,.0012,.0011,.00055,8));
  k.batch(hand);
  nest.attach(hand);
  const neutral = hand.quaternion.clone(), axis = new T.Vector3(0,0,1);
  let previous, angle = 0;
  return () => {
    const load = g.player.load, heavy = load >= HEAVY;
    // A little detent makes the first overload legible, even with the
    // very small difference between the limit and the ring alone.
    const to = heavy ? -.25 - .979 * clamp((load-HEAVY) / .65) : .209 + 1.02 * (1 - load/HEAVY);
    const dt = previous == null ? 1 : clamp((g.tick - previous)/RATE);
    angle += (to - angle) * (1 - Math.exp(-dt * 19));
    hand.quaternion.copy(neutral);
    hand.rotateOnAxis(axis,angle);
    witness.color.setHex(heavy ? 0xff5320 : 0x65b2b2).multiplyScalar(heavy ? 1.96 : .69);
    previous = g.tick;
  };
}
