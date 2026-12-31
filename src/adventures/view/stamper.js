// There is a cheese under the west press. A whole house round barely
// fits underneath its brass collar. The teeth never touch the thief. The
// pressure travels through the ash to the mark, even on the far terrace.
import * as T from "three";
import { RATE, smooth } from "../measure.js";
import { tin } from "../places/foundry.js";
import { print } from "./print.js";

const flat = (o) => { o.rotation.x = Math.PI/2; return o; };
const tau = Math.PI*2;

function transfer(k,scenery,g) {
  const cheek = g.level.boxes.find(b => b.name === "west-cheek");
  const o = k.group(scenery,cheek.min[0]-.004,.261,.89);
  o.rotation.y = -Math.PI/2;
  const map = print(640,320,({g,line,circle,paper,roll}) => {
    const edge = "#dbb378", gold = "#f2d993", red = "#e95c3b", dark = "#2d1a21";
    paper(dark);
    g.strokeStyle = "#9c5336";
    g.lineWidth = 5;
    g.strokeRect(15,15,610,290);
    g.strokeStyle = edge; g.lineWidth = 3;
    g.strokeRect(21,21,598,278);
    for (let i=0;i<73;i++) {
      const x = 84+i*6.86;
      line([x,228,x-12,261],edge,4);
    }
    // The round being stamped at one end and the loose tin at the other.
    line([87,62,205,62],gold,12);
    for(const x of [119,143,167]) line([x,66,x,103],edge,12);
    line([76,111,217,111],edge,13);
    for (const y of [162,196]) {
      g.beginPath(); g.ellipse(145,y,60,17,0,0,tau);
      g.fillStyle = gold; g.fill();
    }
    g.fillRect(85,161,120,37);
    for (const x of [111,156,183])
      circle(x,178+(x%21),5,dark);
    line([96,162,120,169,164,169,197,162],dark,6);
    for(const sign of [-1,1]) {
      line([499,212,499+sign*24,206,499+sign*47,193,499+sign*60,169,499+sign*61,153],gold,10);
      for(let i=0;i<2;i++) {
        const x = 499+sign*(83+i*27);
        line([x,152,x+sign*5,174,x-sign*6,199],red,6);
      }
    }
    for(let i=0;i<10;i++){
      const u = i/9;
      circle(247+247*u,181-431*u*(1-u),i%3?4.1:8.3,red);
    }
    for(let i=0;i<4;i++){
      const x = 267+42*i;
      circle(x,244,13,dark);
      circle(x,244,13,red,6);
    }
    for(let i=0;i<86;i++){
      const x=roll()*640, y=roll()*320;
      line([x,y,x+31*roll(),y-13*roll()],"#fae1a438",.9+roll());
    }
  },417,1.1);
  k.box(o,k.mat.copper,0,0,0,.479,.245,.006,.004);
  k.mesh(o,new T.PlaneGeometry(.472,.236),k.paper(map),0,0,.0037,false);
  for(const x of [-.218,.218]) for(const y of [-.102,.102])
    flat(k.peg(o,k.mat.brass,x,y,.006,.0073,.005,6));
}

// Flush diaphragms. The travelling depression and its raised lip always
// read *over* these two inlays. Their tops are less than 1/4 mm above ash.
function diaphragm(k,root,base,y,radius,dish) {
  const m = k.own(new T.ShaderMaterial({
    uniforms:{ pits:{value:k.map}, time:{value:0}, pulse:{value:0}, dish:{value:+dish} },
    vertexShader:`varying vec2 at;
      void main(){
        at = uv*2.-1.;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D pits;
      uniform float time,pulse,dish;
      varying vec2 at;
      float rule(float d, float w){
        float soft = clamp(fwidth(d)*.5,.002,.06);
        return 1.-smoothstep(w-soft,w+soft,abs(d));
      }
      void main(){
        vec4 dust = texture2D(pits,at*.473);
        float angle = atan(at.y,at.x+.00001);
        float r = length(at)+.009*(dust.r-.5);
        float ribs = cos(8.*angle);
        float nick = rule(r-.91,.019)+rule(r-.984,.009)+rule(r-.762,.012);
        float shine = .75+.38*cos(angle*2.+.2)+.33*dust.b;
        float burn = .55+.44*dust.g+.29*dust.r;
        vec3 iron = vec3(.046,.042,.054);
        vec3 tin = vec3(.378,.263,.144);
        vec3 sun = vec3(1.74,.48,.09);
        float wave = cos(58.*r-17.*time);
        float grain = smoothstep(.51,.8,.6*dust.g+.4*dust.r);
        vec3 patina = mix(iron,tin,.39+.38*dish)*burn;
        patina *= (.83+.31*wave*pulse)*shine;
        float pock = length(vec2(length(at)-.546,.214*sin(4.*angle)));
        float scallop = rule(pock-.124,.026);
        float within = 1.-smoothstep(.04,.127,pock);
        float moon = rule(r-.36,.016)+rule(r-.298,.011);
        float collar = smoothstep(.77,.86,r)*(1.-smoothstep(.86,.93,r));
        float beaten = .61*nick+collar*(.321+.4*smoothstep(.49,.57,ribs));
        float dim = .5+.5*cos(46.*r);
        float middle = mix(1.-.85*within,.7+.28*dim,dish);
        vec3 colour = patina*middle + tin*(beaten+.33*moon)*shine;
        float peal = pulse*(.61+.39*wave);
        float echo = mix(.19*scallop,.19*moon+.31*collar,dish);
        colour += sun*burn*(echo+.14*grain*collar);
        colour += vec3(.73,1.81,2.32)*(peal*(.13+.78*moon+.32*beaten+.64*grain));
        gl_FragColor = vec4(colour,1.);
      }`,
  }));
  const plate = new T.CircleGeometry(radius,42).rotateX(-Math.PI/2);
  const o = k.mesh(root,plate,m,base.x,y,base.z,false);
  o.renderOrder = 5;
  return (time,pulse) => { m.uniforms.time.value = time; m.uniforms.pulse.value = pulse; };
}

function dies(k,scenery,root,level) {
  const m = k.mat, {x,z,guard} = level.mill;
  const valve = level.boxes.find(b => b.name === "main-valve");
  const fixed = k.group(scenery,x,0,z);
  const arm = k.group(fixed);
  arm.rotation.y = Math.atan2(valve.x-x,valve.z-z);
  const length = Math.hypot(valve.x-x,valve.z-z);
  for(const y of [1.224,1.37]) {
    k.box(arm,m.iron,0,y,length/2,.121,.041,length,.006);
    k.box(arm,m.brass,0,y+.023,length/2,.104,.009,length);
  }
  k.rod(arm,m.copper,[0,1.368,.12],[0,1.23,length-.181],.024);
  k.rod(arm,m.carbon,[0,1.34,length-.177],[0,1.21,.13],.019);
  k.turn(fixed,m.carbon,0,0,0,[
    [.101,.737],[.155,.753],[.155,.791],[.128,.817],[.128,.951],[.147,.968],
    [.147,1.307],[.138,1.32],[.157,1.364],[.157,1.422],[.109,1.457],[0,1.457],
  ],36);
  for(const y of [.764,.927,.974,1.246,1.367,1.42])
    flat(k.ring(fixed,m.copper,0,y,0,y === .927 ? .124 : .148,.008,39,6));
  // The face that marks the round. See the sockets for eight little suns
  // from directly below. A field of bars keeps the moving part up inside.
  const gate = k.group(fixed,0,guard,0);
  k.peg(gate,m.iron,0,.012,0,.158,.024,32);
  flat(k.ring(gate,m.edge,0,.001,0,.146,.003,32,6));
  for(let i=0;i<8;i++) {
    const a=i*tau/8, dx=Math.cos(a), dz=Math.sin(a);
    k.peg(gate,m.soot,.097*dx,0,.097*dz,.028,.001,18);
    flat(k.ring(gate,m.ember,.097*dx,-.0004,.097*dz,.025,.0024,19,5));
    k.peg(fixed,m.brass,.15*dx,(guard+.78)/2,.15*dz,.007,.78-guard,7);
    k.peg(fixed,m.iron,.14*dx,1.127,.14*dz,.017,.285,7);
  }
  // One rigid die sliding inside the guide. The top disappears into
  // the headstock. None of this travel enters the walking volume.
  const ram = k.group(root,x,guard+.043,z);
  const glass = k.bare(0xfb833a);
  k.peg(ram,m.black,0,0,0,.138,.029,33);
  flat(k.ring(ram,m.copper,0,.014,0,.134,.006,32,6));
  k.peg(ram,glass,0,.036,0,.119,.033,32);
  k.peg(ram,m.iron,0,.077,0,.132,.048,33,.112);
  k.peg(ram,m.brass,0,.261,0,.086,.338,24);
  for(let i=0;i<8;i++)
    flat(k.ring(ram,m.copper,0,.123+.021*i,0,.087,.004,19,5));
  k.batch(ram);
  return (lift,hot) => {
    ram.position.y = guard+.043+lift;
    glass.color.setRGB(1.,.334,.041).multiplyScalar(.311+3.91*hot);
  };
}

export function stamper(k,scenery,root,g) {
  const seat = g.level.mill;
  transfer(k,scenery,g);
  const moving = dies(k,scenery,root,g.level);
  const pad = diaphragm(k,root,seat,seat.seat,.134,false);
  const bell = diaphragm(k,root,tin,tin.height,tin.r,true);
  const h = g.threat;
  let sound = -Infinity, down = -Infinity, peak = 0, stroke;
  return () => {
    const t = g.tick/RATE;
    if (h.peal != null) sound = h.peal/RATE;
    else if (g.events.some(e => e.type === "tin")) sound = t;
    bell(t,1-smooth(.09,tin.seconds,t-sound));
    let lift = 0;
    if (h.strike) {
      const to = (h.strike.impact-g.tick)/RATE;
      // The final 196 mm are free fall. Hold the collar on the latch
      // until there is just enough time to descend to the actual blow.
      lift = .1962*smooth(0,.446,(g.tick-h.strike.tick)/RATE) - 4.905*Math.max(0,.2-to)**2;
      stroke = h.strike.impact;
      peak = lift;
    } else {
      if (stroke != null) {
        // At impact the metal is already down, even if a frame was late.
        // An interrupted draw returns on its brake instead.
        if (g.tick >= stroke) peak = 0;
        down = t; stroke = null;
      }
      const age = t-down;
      lift = peak*(1-smooth(0,.246,age));
    }
    const hot = smooth(.003,.126,lift);
    moving(lift,hot);
    pad(t,.52*hot);
  };
}
