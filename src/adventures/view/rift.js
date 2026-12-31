// The Trace opens vertically through the salt. Its inside looks back into
// the drowned town. It has no eye or facing, and does not turn for the camera.
// All positions come from the same sample ring as the physical disturbance.
import * as T from "three";
import { RATE, THIEF, random, smooth } from "../measure.js";
import { instances, impressions } from "./marks.js";
import { waterfront, windowLight } from "./tide.js";
import { spindrift } from "./spindrift.js";

// Two hollows outlined by a little ridge of displaced salt. The tread wears
// through first at the ball of the foot. Only a heavy sack fractures the bed.
const soles = `void main() {
    if (overEdge()) discard;
    vec2 p = v * vec2(1.45 * how.w, 1.);
    vec4 bits = texture2D(pits, v * .46);
    float sole = length((p - vec2(.017, .214)) * vec2(1.24,.89)) - .301;
    float heel = length((p - vec2(-.018,-.307)) * vec2(1.13, 1.)) - .214;
    float arch = length((p - vec2(.09,-.052)) * vec2(1.39,.59)) - .123;
    float cut = min(arch, min(sole, heel)) + .049 * (bits.g - .5) + .011 * (bits.b - .5);
    float ink = 1. - smoothstep(-.047,.015,cut);
    float salt = 1. - smoothstep(.004, .075, abs(cut - .045));
    float side = clamp(.61 - p.x * 1.6 + .16 * (bits.r - .5), .1, 1.);
    float ribs = smoothstep(.27,.72,sin((p.y + .32 * abs(p.x)) * 57.));
    float wear = smoothstep(.05,.24,abs(p.x - .04));
    vec3 black = vec3(.004,.016,.026) + vec3(.028,.047,.052) * ribs * wear;
    vec3 raised = vec3(.31,.69,.78) * (side + .56 * bits.g);
    float a = atan(v.x,v.y), r = length(v);
    float fault = abs(sin(4. * a + .49 * sin(r * 13. + a * 2.) + (bits.r - .5) * 1.8));
    float crack = (1. - smoothstep(.04,.27,fault * r)) * (1. - smoothstep(.49,.99,r));
    float chipped = how.z * crack * smoothstep(.002,.041,cut);
    vec3 colour = mix(black, raised, salt * (1. - .8 * chipped));
    colour += vec3(.178, .99, 1.51) * how.y * (salt + .21 * ink + .32 * chipped);
    float strength = max(.9 * salt, max(ink, chipped * .91));
    gl_FragColor = vec4(colour, strength * how.x);
  }`;

// The ribbon and its return through the wet band share one silhouette.
// h runs from the foot at zero to one, even beneath a low roof.
export const fissure = `
  float fold(float n){ return abs(2. * fract(n) - 1.) - .5; }
  vec4 profile(float h,float t) {
    float beat = t * .182 + .34 * h;
    float kink = fold(3.1 * h + .12 * sin(beat * 3. + h));
    float ripple = fold(h * 12.4 - .14 * t) + .46 * fold(h * 23. + .33 * t);
    vec2 axis = vec2(.019 * sin(8. * h - .76 * t) + kink * .042 + ripple * .022,
      .018 * cos(11. * h + beat * 3.) + .021 * fold(4.7 * h + .07 * t) + .008 * ripple);
    float shape = smoothstep(.0,.126,h) * (1. - smoothstep(.46,.996,h));
    float width = (.041 + .019 * sin(6. * h + .2) + .018 * ripple + .013 * kink) * shape;
    float turn = .9 * sin(beat * 4.) + h * 2.19 + .45 * fold(2.9 * h - .061 * t);
    return vec4(axis * smoothstep(0., .18, h),width,turn);
  }`;

export function extent(g, time) {
  const room = g.space.roof(g.threat.head, THIEF.radius - .002) - .004;
  return Math.max(.001,Math.min(.551 + .036 * Math.sin(time * 2.13), room));
}

// Use one continuous circumferential mesh. A jagged vertical cut opens and
// closes inside its real reach. Reflection and thin, double edges keep the
// seam visible in silhouette even when the sky behind it is nearly black.
function fracture(k, parent, g, world) {
  const b = g.level.bounds, visible = { value: new T.Vector4() };
  const m = k.own(new T.ShaderMaterial({
    uniforms: {
      houses: { value: waterfront(k) }, pits: { value: k.map },
      t: { value: 0 }, spread: { value: 1 }, ceiling: { value: .56 },
      site: { value:world }, span: { value:new T.Vector2(b.x,b.z) }, visible,
    },
    vertexShader: `uniform float t, spread, ceiling;
      varying vec3 v, upright;
      varying float high;
      #ifdef BENEATH
        varying vec2 brine;
      #endif
      ${fissure}
      void main(){
        float h = position.y;
        high = h;
        vec4 f = profile(h,t);
        float turn = f.w;
        mat2 R = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
        vec2 section = vec2(.513 + .1 * sin(13. * h - t), 1.);
        vec2 q = R * (section * position.xz);
        vec2 tangent = R * (position.xz / section);
        upright = vec3(tangent.x,0.,tangent.y);
        vec2 side = f.xy + spread * f.z * q;
        vec3 p = vec3(side.x, .0004 + ceiling * h, side.y);
        v = (modelMatrix * vec4(p, 1.)).xyz;
        #ifdef BENEATH
          // Reflect in the salt and project onto its surface. The actual
          // depth of the water lets the rail or a stair hide the image.
          float from = (cameraPosition.y-.00014)/max(.001,cameraPosition.y+v.y);
          brine = mix(cameraPosition.xz,v.xz,from);
          brine += sin(vec2(171.,118.)*v.y+t*2.)*.004*from;
          gl_Position = projectionMatrix * viewMatrix * vec4(brine.x,.00014,brine.y,1.);
        #else
          gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.);
        #endif
      }`,
    fragmentShader: `varying vec3 v, upright;
      varying float high;
      uniform sampler2D pits, houses;
      uniform float t;
      #ifdef BENEATH
        varying vec2 brine;
        uniform vec2 span;
        uniform vec4 visible;
        uniform sampler2D site;
      #endif
      ${windowLight}
      void main() {
        vec3 eye = cameraPosition;
        #ifdef BENEATH
          eye.y = -eye.y;
        #endif
        vec3 toEye = normalize(eye - v);
        vec3 N = normalize(upright);
        float face = dot(N, toEye);
        float h = high;
        float angle = N.z * toEye.x - N.x * toEye.z;
        vec4 flow = texture2D(pits, vec2(h * .76 - t * .23, angle * .24 + .044 * t));
        float within = abs(face) + .056 * (flow.g - .5) + .033 * (flow.r - .5);
        vec2 view = vec2(.5 + .064 * angle + .011 * (flow.r - .5), .41 + .54 * (.34 - h) + .017 * (flow.g - .5));
        vec3 windows = warmWindows(texture2D(houses, view).rgb);
        vec3 deep = vec3(.00065,.0018,.0067) * (1.2 + flow.r);
        vec3 cold = vec3(.17, .89, 1.59);
        float skin = (1. - smoothstep(.08, .52, within));
        float edge = 1. - smoothstep(.012, .078, abs(within - .256));
        float echo = 1. - smoothstep(.006, .037, abs(within - .448));
        float flux = (.37 + flow.r) * (.54 + .78 * flow.g);
        float silk = exp(-abs(within - .714 - .112 * sin(13. * h + 3. * flow.r)) * 33.);
        vec3 colour = deep + cold * ((1.71 * skin + 2.32 * edge + .47 * echo + .052 * silk) * flux);
        colour += windows * (.36 * smoothstep(.58,.87,within)) * (.47 + flow.g);
        colour += cold * (.42 * smoothstep(.68,.99,h) + .92 * (1. - smoothstep(.0,.146,h)));
        #ifdef BENEATH
          vec4 field = texture2D(site,.5+.5*brine/span);
          float wet = smoothstep(.49,.65,field.r);
          float crease = .59+.39*field.g;
          float ray = mix(visible.x,visible.y,smoothstep(.125,.375,h));
          ray = mix(ray,visible.z,smoothstep(.375,.625,h));
          ray = mix(ray,visible.w,smoothstep(.625,.875,h));
          float clear_ = .38+.37*flow.g+.39*flow.r;
          gl_FragColor = vec4(colour*vec3(.72,.86,.98),.88*wet*crease*min(1.,clear_)*ray);
        #else
          gl_FragColor = vec4(colour, 1.);
        #endif
      }`,
  }));
  const shell = new T.CylinderGeometry(1, 1, 1, 22, 44, true).translate(0, .5, 0);
  const tear = k.mesh(parent, shell, m, 0, 0, 0, false);
  const returnLight = k.own(new T.ShaderMaterial({
    uniforms:m.uniforms, vertexShader:m.vertexShader, fragmentShader:m.fragmentShader, defines:{BENEATH:1},
    side:T.BackSide, transparent:true, depthWrite:false,
  }));
  const reflection = k.mesh(parent,shell,returnLight,0,0,0,false);
  reflection.frustumCulled = false;
  reflection.renderOrder = -1;
  const point = new T.Vector3(), water = new T.Vector3();
  return (t, time, eye) => {
    tear.visible = t.active;
    reflection.visible = false;
    if (!tear.visible) return 0;
    const { x, y, z } = t.head;
    const h = extent(g,time);
    tear.position.set(x, y, z);
    m.uniforms.t.value = time;
    m.uniforms.spread.value = .31 + 5.1 * t.radius;
    m.uniforms.ceiling.value = h;
    // Probe the other half of the reflected ray at four heights. An
    // inverted slit should not shine through the hull of the wreck.
    reflection.position.copy(tear.position);
    if (eye.y > .001) for (let i=0;i<4;i++) {
      point.set(x,y+h*(i+.5)*.25,z);
      water.lerpVectors(eye,point,(eye.y-.00014)/(eye.y+point.y)).y = .00014;
      const clear = g.space.clear(water,point);
      visible.value.setComponent(i,+clear);
      if (clear) reflection.visible = true;
    }
    return h;
  };
}

// Crystals are columns with a sloping cleave and a little blue core. Faces
// carry the light rather than changing their colour with a screen filter.
function crystals(k, parent) {
  const colour = k.own(new T.ShaderMaterial({
    vertexShader: `varying vec3 p;
      varying float bright;
      void main(){
        p = position;
        vec3 n = normalize(mat3(instanceMatrix) * vec3(normal.x, .043 * normal.y, normal.z));
        bright = .49 + .47 * abs(dot(n, normalize(vec3(-.38,.573,-.79))));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 p;
      varying float bright;
      void main() {
        float y = p.y;
        vec3 root = vec3(.037,.18,.26), point = vec3(.62,1.63,2.12);
        float line = smoothstep(.74,.9,y) * .76;
        vec3 shard = mix(root, point, bright * (.16 + .74 * y));
        shard += point * (.28 + line) * bright * bright;
        gl_FragColor = vec4(shard, 1.);
      }`,
  }));
  const stem = new T.CylinderGeometry(.44, 1, 1, 5).translate(0, .5, 0);
  const p = stem.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > .5) p.setXYZ(i, p.getX(i) - .27, .887 + p.getZ(i) * .28, p.getZ(i) + .26);
  }
  return instances(k, parent, stem, colour, 226);
}

const pressure = `void main(){
    if (overEdge()) discard;
    float r = length(v), angle = atan(v.x, v.y);
    float drift = .16 * texture2D(pits, v * .38).g + .034 * sin(13. * angle + how.y);
    float edge = 1. - smoothstep(.007,.049,abs(r + drift - .765));
    float dark = 1. - smoothstep(.116, .76, r + drift);
    float lines = 1. - smoothstep(.027,.19,abs(sin(7. * angle + drift * 3.)));
    float burst = lines * (1. - smoothstep(.58,.95,r));
    vec3 c = vec3(.001,.005,.014) + vec3(.14,.72,1.3) * (.79 * edge + .58 * burst);
    gl_FragColor = vec4(c, max(max(edge * .91, burst), dark * .97) * how.x);
  }`;

export function trace(k, root, g, world) {
  const ink = impressions(k, root, 96, soles,g.space), roll = random(g.seed ^ 587),
    base = impressions(k, root, 2, pressure,g.space), cut = fracture(k, root, g,world), up = crystals(k, root);
  const spray = spindrift(k, root, g);
  const peel = Array.from({ length: 34 }, () => ({
    angle: 2 * Math.PI * roll(), rate: .47 + roll() * .37, seed: roll(),
    width: .00091 + .0019 * roll(), length: .013 + .026 * roll(), reach: .78 + .26 * roll(),
  }));
  const foot = { x: 0, y: 0, z: 0 };
  function grow(x,y,z,width,tall,a,tilt,lean = 0) {
    if (y > .003 && g.space.ground(x, y+.002, z) < y-.002) return;
    foot.x = x; foot.y = y; foot.z = z;
    const h = Math.min(tall,g.space.roof(foot,width) - .003);
    if (h > .0005) up.add(x,y+.0004,z,width,h,width,a,tilt,lean);
  }
  return (eye) => {
    const t = g.threat, time = g.tick / RATE;
    ink.start(); up.start(eye.position); base.start();
    spray(eye);
    const height = cut(t, time, eye.position);
    for (const m of t.marks) {
      const age = g.tick - m.tick, wait = t.delay - age;
      const rising = smooth(t.lead + 1, 11, wait) * smooth(-RATE, 0, wait);
      const remain = 1 - smooth(t.delay, t.delay + RATE, age);
      const size = .073 + .018 * m.strength;
      ink.stamp(m.x, m.y + .00067, m.z, size, size * 1.03, m.yaw, remain, rising, +m.heavy, m.side || 1);
      if (!rising) continue;
      for (let i = 0; i < 5; i++) {
        const a = m.yaw + i * 2.39 + m.tick * .07, side = i % 2 ? 1 : -1;
        const tall = rising * (.046 + m.strength * .051 + .019 * Math.sin(i * 1.7 + m.tick));
        const width = .0038 + .0023 * (i % 3);
        grow(m.x + Math.cos(a) * .018, m.y, m.z + Math.sin(a) * .018,
          width, tall, a, .17 * side, .37 * side);
      }
    }
    if (t.warning) {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI * .25;
        grow(t.next.x + .031 * Math.sin(a), t.next.y, t.next.z + .031 * Math.cos(a),
          .004, .026 + .012 * Math.sin(a + time * 8.), a, .54);
      }
    }
    if (t.active) {
      const { x, y, z } = t.head, diameter = t.radius * 2.96;
      base.stamp(x, y + .001, z, diameter, diameter, .03, 1, time * 7, 0, 0);
      for (const p of peel) {
        const u = (p.rate * time + p.seed) % 1, a = p.angle + .91 * u;
        const side = Math.sin(u * Math.PI), r = (.054 + t.radius * .46 * side) * p.reach;
        const h = height * (.018 + .911 * u), width = (.24 + .76 * side) * p.width;
        const length = Math.min(p.length * (.12 + side), Math.max(.0001, height - h));
        up.add(x + r * Math.sin(a), y + h, z + r * Math.cos(a),
          width, length, width, a, .42 - .76 * u, .12 + .23 * Math.cos(a));
      }
    }
    ink.end(); up.end(); base.end();
  };
}
