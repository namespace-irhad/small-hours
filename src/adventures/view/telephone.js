// A tube small enough to put an ear to. One palm has been etched into
// the silvering. Condensation shows the other, on the far side of the
// glass. The smaller print is on the opposite side at the other end.
import * as T from "three";
import { answerAt, listening } from "../places/station.js";
import { smooth } from "../measure.js";
import { print } from "./print.js";

function marks(sea) {
  return print(384,384,({ g, paper, line, roll }) => {
    paper("#000");
    function palm(x,y,s,side,colour) {
      g.save();
      g.translate(x,y);
      g.scale(s*side,s);
      g.rotate(.116);
      function pad(x,y,w,h,a = 0) {
        g.beginPath();
        g.ellipse(x,y,w,h,a,0,2*Math.PI);
        g.fillStyle = colour;
        g.fill();
      }
      // Heel, thumb and a little of each joint where it met the pane.
      pad(0,0,28,30);
      pad(-16,8,13,21,-.57);
      pad(13,13,11,17,.38);
      pad(-32,-1,6.1,14,-1.02);
      pad(-43,-9,6,9.4,-.86);
      for (const [x,y,w,a] of [[-20,-62,6,.17],[-5,-71,6.4,.018],[12,-64,5.7,-.078],[29,-49,5.1,-.19]]) {
        const high = y + 17, middle = (high-21)/2;
        pad(x+18*a,middle,w,(-21-high)/2+.32,a);
        pad(x,high-7,w*.96,6.34,a);
        pad(x-13*a,y-5,w,7.81,a);
      }
      line([-16,24,-8,8,-11,-5,-21,-11],"#0009",2.2);
      line([-12,-6,6,-9,24,-16],"#0008",2.6);
      line([-9,15,2,6,22,-5],"#0009",1.4);
      for (let i = 0; i < 430; i++) {
        const x = 94*roll()-53, y = -88+119*roll();
        line([x,y,x+.3+3*roll(),y+.8],"#000a",.22+1.66*roll());
      }
      g.restore();
    }
    palm(127,214,1.64,1,sea ? "#f00" : "#0f0");
    palm(259,238,1.12,-1,sea ? "#0f0" : "#f00");
  },19641,0);
}

function diaphragm(k, o) {
  const uniforms = {
    prints: { value: k.own(marks(k.sea)) }, pits: { value: k.map }, time: { value: 0 },
    breath: { value: 0 }, tap: { value: 0 }, sea: { value: +k.sea },
  };
  const material = k.own(new T.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 st;
      void main() {
        st = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 st;
      uniform sampler2D prints,pits;
      uniform float time, breath, tap, sea;
      void main() {
        vec2 q = st*2.-1.;
        float r = length(q);
        vec4 grain = texture2D(pits,st*.58);
        vec2 print_ = texture2D(prints,st+.007*(grain.gb-.5)).rg;
        float vapour = clamp(1.08*breath - .46*r*r + .28*(grain.g-.5),0.,1.);
        float sheen = exp(-abs(q.x+.61*q.y+.4)*4.);
        float groove = sin(91.*r + grain.g - .38);
        float ripple = tap * (.5+.5*sin(34.*r - time*37.));
        vec3 cold = vec3(.31,.85,1.2), warm = vec3(1.7,.713,.222);
        vec3 wire = mix(warm,cold,sea), echo = mix(cold,warm,sea);
        vec3 face = wire * (.032+.04*sheen+.008*groove+.053*grain.b);
        face += wire * (print_.r*(.46+.39*grain.g+.21*sheen) + .57*ripple);
        face += wire * (.22+tap*.47)*exp(-abs(r-.85)*167.);
        // The oil on the nearer print keeps the damp off that patch.
        // Leave it legible when the palm behind the glass appears.
        vec3 mist = echo * (.094+.21*grain.b+.12*sheen);
        face = mix(face,mist,.91*vapour*(1.-.98*print_.r));
        face += print_.g * vapour * echo * (1.04 + .41*grain.r + .43*ripple);
        face *= 1.-.69*smoothstep(.73,1.,r);
        gl_FragColor = vec4(face,1.);
      }`,
  }));
  k.mesh(o,new T.CircleGeometry(.041,48),material,0,.084,-.009,false);
  return uniforms;
}

function casework(k,o) {
  const m = k.mat;
  k.box(o,m.oak,0,.009,-.074,.116,.018,.148,.004);
  k.box(o,m.copper,0,.017,-.074,.11,.004,.14,.0014);
  k.box(o,m.iron,0,.057,-.097,.046,.079,.067,.006);
  k.box(o,m.wood,0,.079,-.114,.089,.111,.067,.006);
  for (const x of [-.043,.043]) {
    k.peg(o,m.brass,x,.064,-.063,.0053,.086,11);
    k.peg(o,m.edge,x,.021,-.048,.009,.012,11);
    k.rod(o,m.copper,[x,.018,-.048],[x,.072,-.073],.0037);
    k.box(o,m.red,x,.079,-.095,.005,.103,.012,.001);
  }
  // The woolly red wire goes through the back and under the sole plate.
  k.cord(o,m.red,[[.022,.021,-.126],[.048,.023,-.107],[.051,.032,-.103],
    [.048,.051,-.073],[.042,.057,-.073],[.036,.062,-.088]],.0026,17,6);
  const axial = (m) => { m.rotation.x = Math.PI / 2; return m; };
  axial(k.peg(o,m.brass,0,.084,-.076,.032,.037,28,.021));
  axial(k.turn(o,m.copper,0,.084,0,[
    [.018,-.074],[.023,-.057],[.029,-.04],[.044,-.024],[.052,-.009],
    [.052,-.005],[.045,-.003],[.039,-.008],[.038,-.018],[.012,-.056],
  ],36));
  k.ring(o,m.edge,0,.084,-.004,.048,.0039,42,7);
  k.ring(o,m.black,0,.084,-.007,.041,.002,36,6);
  k.ring(o,m.edge,0,.084,-.008,.039,.00098,45,5);
  for (let i = 0; i < 12; i++) {
    const a = i*Math.PI/6;
    axial(k.peg(o,m.iron,.047*Math.cos(a),.084+.047*Math.sin(a),-.001,.00119,.0017,7));
  }
  // Two burnished dots make even the far end visible in the dark.
  const glow = k.bare(0xff7831);
  for (const x of [-.036,.036]) {
    axial(k.peg(o,m.brass,x,.029,-.008,.008,.013,12));
    axial(k.peg(o,glow,x,.029,-.002,.005,.002,13));
  }
  return glow;
}

export function telephone(k, setting, scene, g) {
  const port = g.level.station;
  if (!port) return () => {};
  const at = (parent) => {
    const o = k.group(parent,port.x,port.y,port.z);
    o.rotation.y = port.face * Math.PI / 2;
    return o;
  };
  const glow = casework(k,at(setting)), glass = diaphragm(k,at(scene));
  let before = 0;
  return () => {
    const t = g.night.clock, u = listening(g) - answerAt;
    const fade = Math.exp(-Math.max(0,t-before)*.43);
    glass.time.value = t;
    glass.breath.value = Math.max(glass.breath.value*fade,smooth(.38,1.39,u));
    const pulse = (t) => t < 0 ? 0 : Math.exp(-10.7*t);
    const call = (t-4.87)%13.71;
    const distant = pulse(call)+pulse(call-.286);
    const tap = pulse(u)+pulse(u-.251);
    glass.tap.value = tap + .28*distant;
    glow.color.setHex(k.sea ? 0xff883d : 0x4ed6ef).multiplyScalar(1.1+3.5*(distant+tap));
    before = t;
  };
}
