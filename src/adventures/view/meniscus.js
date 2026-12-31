// A little bit of the upright sea is stretched across the larger band.
// The water sends back only two things. His own light at the door, and the
// split following him. Its low angle lets him see behind from the first salt
// step. The film breaks and runs into the gutter when the small ring goes.
import * as T from "three";
import { RATE, pt, random, smooth } from "../measure.js";
import { extent, fissure } from "./rift.js";
import { instances } from "./marks.js";
import { candle } from "./threshold.js";

// Optical slope added by the film. Trace both segments to the reflected
// site, in metres. Any intervening wood, stone or low roof hides that ray.
// The eye-to-band leg already has the real depth buffer in the picture.
const slope = .314;
export function glint(space,hoop,eye,at,height,sample) {
  const near = eye.z-hoop.z, far = at.z-hoop.z;
  if (near < .014 || far < .014) return false;
  const f = near / (near + far);
  const target = pt(at.x,at.y + height*sample,at.z);
  const x = eye.x + f*(at.x-eye.x);
  const y = eye.y + f*(target.y-eye.y + slope*far);
  const r = hoop.radius - .5*hoop.band;
  if ((x-hoop.x)**2 + (y-hoop.y)**2 > r*r) return false;
  return space.clear(pt(x,y,hoop.z),target,.0005);
}

const shell = `
  varying vec2 at;
  varying vec3 world;
  uniform vec4 tear, lead;
  uniform vec3 lamp;
  uniform vec4 arch;
  uniform float time, low, span, spring, burst, lit;
  uniform sampler2D pits;
  ${fissure}

  float line(float v, float width) {
    float aa = clamp(.66*fwidth(v),.00073,.0031);
    return 1. - smoothstep(width-aa, width+aa, abs(v));
  }

  // Find the support of the same turning ellipse as the real fissure.
  // Away from the perpendicular, depth also contributes to its outline.
  vec4 echo(vec2 ray, float warp) {
    vec2 p = world.xy-tear.xy + (tear.z-world.z)*ray;
    float high = p.y/max(.001,tear.w), h = clamp(high,0.,1.);
    vec4 f = profile(h,time);
    vec2 a = vec2(cos(f.w),sin(f.w)), b = vec2(-a.y,a.x);
    vec2 side = vec2(1.,ray.x);
    float minor = .513 + .1*sin(13.*h-time);
    float radius = f.z * span * length(vec2(dot(side,a)*minor,dot(side,b)));
    float x = p.x-dot(f.xy,side)+warp*.02;
    float d = abs(x);
    float seam = d-radius;
    float aa = clamp(.47*fwidth(d),.002,.013);
    float edge = 1.-smoothstep(.002,.006+aa,abs(seam));
    float air = 1.-smoothstep(-aa,aa,seam);
    float bright = line(seam-.016,.0016);
    float cold = smoothstep(low-.061,low+.042,high) * (1.-smoothstep(.91,1.03,high));
    float glow = .338*exp(-d*11.) * (1.-smoothstep(.8,1.,h)) * (1.-air);
    float jag = cos(81.*h+warp)*.12;
    float glint = smoothstep(.11,.47,cos(f.w*3.+.7))*smoothstep(-.001,.009,x);
    vec3 rim = mix(vec3(.19,1.41,2.1),vec3(2.49,.87,.18),glint);
    vec3 colour = vec3(.0012,.005,.013)+rim*(edge*(1.87+jag)+.36*bright+glow);
    return vec4(colour,cold * clamp(edge+air+.69*bright+glow,0.,1.));
  }

  void main() {
    float z = cameraPosition.z-world.z;
    vec2 ray = (world.xy-cameraPosition.xy)/max(.01,z)-vec2(0.,spring);
    vec4 veil = texture2D(pits,world.xy*vec2(.68,1.71)-time*vec2(.002,.029));
    vec4 ice = texture2D(pits,world.xy*vec2(7.4,1.7)+.096*veil.rg);
    float warp = veil.r+.38*ice.g-.69;
    float d = length(at);
    float side = 1.-d;
    vec2 pinch = at-vec2(0.,-.252);
    float gap = length(pinch*vec2(1.06,.93)) - burst + .071*warp;
    if (gap < -.022) discard;
    float rim = line(gap,.023);
    float clear = smoothstep(-.024,.006,gap);
    float fold_ = side+.013*warp;
    float film = 1.-smoothstep(.004,.126,fold_);
    float border = line(fold_-.041,.004) + .34*line(fold_-.146,.003);
    float frost = smoothstep(.38,.72,ice.g+.34*(veil.r-.5));
    float wash = (1.-smoothstep(.14,.95,side)) * (.26+.47*veil.r);
    float pearl = clamp(1.36*warp+.25*d,0.,1.);
    vec3 silver = vec3(.297,.68,.819);
    vec3 deep = vec3(.017,.064,.092);
    vec3 glass = mix(deep,silver,.15+.26*pearl);
    glass += silver*(.87*film+.79*border)*(.16+frost);
    // Pinpricks of air are rising toward the highest point of the band.
    vec2 drop = world.xy*vec2(26.,5.2);
    float column = floor(drop.x);
    float chance = fract(sin(column*73.17)*4721.);
    drop.y += chance*14.3-time*(.17+.42*chance);
    drop.x += .09*sin(drop.y*3.+chance*7.);
    vec2 cell = (fract(drop)-.5)*vec2(.03846,.19231);
    float size = (.0014+.003*chance)*(.48+film+wash);
    float bubble = line(length(cell)-size,.00079)*smoothstep(.29,.7,chance);
    glass += silver*1.78*bubble;
    float alpha = .092+.34*wash+.44*film+.17*border+.49*bubble;

    // The little glimmer from the arch behind him. Light in the band is
    // the colour of his own candle. The slit and its early crystals are blue.
    vec2 lampAt = world.xy-lamp.xy+(lamp.z-world.z)*ray;
    lampAt.x += .008*warp;
    vec2 door = world.xy-arch.xy+(arch.z-world.z)*ray;
    door.y += .047*warp;
    float aperture = length(vec2(door.x,max(door.y-.16,0.)));
    float frame = max(aperture-arch.w,-door.y);
    float jamb = lit*line(frame,.012);
    float wood = lit*(1.-smoothstep(.016,.039,frame));
    glass = mix(glass,vec3(.092,.041,.024),.89*wood);
    glass += vec3(.71,.34,.18)*jamb;
    alpha += .49*wood;
    float ember = exp(-14.*length(lampAt))*lit;
    float gold = (1.-smoothstep(.006,.034,length(lampAt*vec2(1.6,.78))))*lit;
    glass += vec3(3.39,.96,.102)*(.69*ember+.78*gold);
    alpha += .59*ember;

    vec2 point = world.xy-lead.xy+(lead.z-world.z)*ray;
    float spine = abs(point.x) + .17*point.y + .018*warp;
    float growth = (1.-smoothstep(.031,.066,spine))*smoothstep(-.021,.011,point.y)
      * (1.-smoothstep(.041,.137,point.y+.036*sin(208.*point.x))) * lead.w;
    glass += silver*3.5*growth;
    alpha += .76*growth;

    vec4 slit = echo(ray,warp);
    glass = mix(glass,slit.rgb,slit.a);
    alpha = max(alpha,slit.a);
    vec3 water = mix(glass,silver*(1.36+1.51*frost),rim);
    alpha = clamp(alpha+.87*rim,0.,.99) * clear * smoothstep(.017,.112,z);
    gl_FragColor = vec4(water,alpha);
  }`;

const opening = (age) => age < 0 ? -.237 : -.064 + .576*age + .521*age*age;

// Let a bead go exactly when its patch of water breaks. Carry on in
// the direction of the receding lip, then fall onto the salt or the cut
// stone beneath. Everything is measured from the original theft tick.
function beads(k,root,g,h) {
  const o = instances(k,root,new T.SphereGeometry(1,7,4),k.mat.trim,80);
  const roll = random(g.seed ^ 833), drops = [], r = h.radius - .5*h.band;
  for (let i=0;i<80;i++) {
    const time = .172 + .974*roll();
    const angle = -.014 + 3.16*roll(), dx = Math.cos(angle)/1.06, dy = Math.sin(angle)/.93;
    const a = dx*opening(time), b = dy*opening(time)-.252;
    if (a*a+b*b > .947 || b < -.172) continue;
    const x = h.x + a*r, y = h.y + b*r, z = h.z+.002;
    const velocity = .29+.59*roll();
    const vx = dx*velocity, vy = dy*velocity, vz = .41*(roll()-.346);
    const radius = .00133+.0037*roll();
    drops.push({x,y,z,time,vx,vy,vz,radius});
  }
  o.cloud.visible = false;
  return (age,eye) => {
    if (age < .15 || age > 1.8) { o.cloud.visible = false; return; }
    o.start(eye);
    for (const d of drops) {
      const t = age-d.time;
      if (t < 0 || t > .61) continue;
      const x = d.x+d.vx*t, y = d.y+t*(d.vy-4.905*t), z = d.z+d.vz*t;
      if (y < .001) continue;
      const gap = y-g.space.ground(x,d.y,z);
      if (gap < .001 || g.space.hit(x,y,z,.004,.004)) continue;
      const size = d.radius*smooth(0,.021,t)*smooth(.001,.024,gap);
      const falling = 9.81*t-d.vy, along = .94+Math.abs(falling)*.29;
      o.add(x,y,z,size,along*size,size,0,0,Math.atan2(d.vx,falling));
    }
    o.end();
  };
}

export function meniscus(k,root,g) {
  if (g.level.drum.open) return () => {};
  const h = g.level.hoops[0], t = g.threat;
  const door = g.level.exits[0], wick = candle(g.level,door,new T.Vector3());
  wick.z = g.level.bounds.z-.012;
  const u = {
    lamp:{value:wick}, lit:{value:0}, tear:{value:new T.Vector4()}, lead:{value:new T.Vector4()},
    arch:{value:new T.Vector4(door.x,door.y,wick.z,.33*door.width)},
    pits:{value:k.map}, time:{value:0}, spring:{value:slope}, low:{value:2},
    span:{value:1}, burst:{value:-1},
  };
  const glaze = k.own(new T.ShaderMaterial({
    uniforms:u, transparent:true, depthWrite:false,
    vertexShader:`varying vec2 at;
      varying vec3 world;
      void main(){
        at = uv*2.-1.;
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader:shell,
  }));
  const disc = new T.CircleGeometry(h.radius-.5*h.band+.001,84);
  const membrane = k.mesh(root,disc,glaze,h.x,h.y,h.z,false);
  const fall = beads(k,root,g,h);
  return (camera) => {
    const eye = camera.position;
    const age = g.changed ? (g.tick-g.changedAt)/RATE : -1;
    fall(age,eye);
    membrane.visible = age < 1.24 && eye.z-h.z > .017;
    if (!membrane.visible) return;
    const time = g.tick/RATE;
    u.time.value = time;
    u.burst.value = opening(age);
    u.lit.value = +glint(g.space,h,eye,wick,0,0);
    const { head:a, next:b } = t;
    const height = t.active ? extent(g,time) : .1;
    u.tear.value.set(a.x,a.y,a.z,height);
    u.low.value = 2;
    if (t.active) for (let i=0;i<6;i++) {
      if (glint(g.space,h,eye,a,height,(i+.5)/6)) {
        u.low.value = i/6;
        break;
      }
    }
    u.span.value = .31 + 5.1*t.radius;
    const bright = t.warning && glint(g.space,h,eye,b,.097,.7);
    u.lead.value.set(b.x,b.y,b.z,+bright);
  };
}
