// The ash lifts along the edge of the Hollow's next impression. Work out
// that edge once, when the weight settles on a place. A sliver of light,
// the foot of a press or a shutter opening can shear through the circle.
import * as T from "three";
import { clamp, pt, random, smooth } from "../measure.js";

export function reach(g, aim, dx, dz) {
  const start = pt(aim.x,.07,aim.z), end = pt(aim.x + dx,.07,aim.z + dz);
  let upper = g.threat.ways.reach(aim,end);
  function clear(k) {
    end.x = aim.x + k * dx;
    end.z = aim.z + k * dz;
    return g.space.clear(start, end);
  }
  if (clear(upper)) return upper;
  let lower = 0;
  // One part in 256 of a 194 mm blow, less than a millimetre.
  for (let step = 0; step < 8; step++) {
    const mid = (lower + upper) / 2;
    if (clear(mid)) lower = mid;
    else upper = mid;
  }
  return lower;
}

function burnt(k, root, count) {
  const lift = { value: 0 };
  const metal = k.own(new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { lift, pits: { value: k.map } },
    vertexShader: `varying vec2 v, place;
      void main() {
        v = uv * 2. - 1.;
        place = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `uniform sampler2D pits;
      uniform float lift;
      varying vec2 v, place;
      void main() {
        float r = length(v), a = atan(v.y, v.x);
        vec4 ash = texture2D(pits, place * 3.13);
        float grain = .43 * ash.r + .39 * ash.g + .18 * ash.b;
        float scale = r + .071 * (grain - .5);
        float first = .885 + .055 * sin(7. * a + ash.r);
        float pressure = smoothstep(.025,.14,lift) * (1. - smoothstep(.86,1.,lift));
        float crease = 1. - smoothstep(.006,.043,abs(scale - first));
        float pucker = cos(23. * a + scale * 12. + 3.7 * ash.g);
        float teeth = smoothstep(.29,.91,pucker) * smoothstep(.47,.91,scale);
        float flange = smoothstep(.42,.916,scale) * (1. - smoothstep(.94,1.,r));
        float stress = (.27 + pressure * .81) * flange;
        float band = clamp(crease * (.63 + .88 * grain) + .37 * teeth,0.,1.);
        vec3 iron = vec3(.003,.004,.011) + vec3(.039,.048,.086) * grain * (1. + pucker);
        vec3 fire = mix(vec3(1.13,.12,.013),vec3(2.84,.52,.077),lift);
        vec3 colour = iron + fire * (.13 * flange + band) * (.76 + stress);
        float show = smoothstep(.047,.111,length(place));
        gl_FragColor = vec4(colour,show * flange * (.55 + .41 * band));
      }`,
  }));
  const sheet = new T.CircleGeometry(1, count).rotateX(-Math.PI / 2);
  const stamp = k.mesh(root, sheet, metal, 0, 0, 0, false);
  stamp.renderOrder = 2;
  stamp.frustumCulled = false;
  return { stamp, lift, position: sheet.attributes.position.setUsage(T.DynamicDrawUsage) };
}

// A row of short heavy teeth tears up from the edge. They stop, suspended,
// just before the blow. The gaps in this row are where light gets through.
export function impression(k, root, g, pieces, dust) {
  const count = 72, roll = random(g.seed ^ 1473);
  const { stamp, lift, position } = burnt(k,root,count);
  const flecks = Array.from({ length: count }, (_, i) => {
    const a = 2 * Math.PI * i / count;
    return { a, x: Math.cos(a), z: -Math.sin(a), size: .003 + .006 * roll(),
      tilt: (roll() - .5) * .75, height: .036 + .094 * roll(), phase: roll() * .2 };
  });
  const point = pt(0,0,0);
  let last, open;
  function outline(aim) {
    const radius = g.threat.radius;
    for (let i = 0; i < count; i++) {
      const b = flecks[i];
      const d = radius * reach(g, aim, b.x * radius, b.z * radius);
      position.setXYZ(i + 1,b.x * d,0,b.z * d);
      b.at = Math.max(0,d - .012);
      point.x = aim.x + b.x * b.at;
      point.z = aim.z + b.z * b.at;
      b.cap = Math.min(.21, g.space.roof(point, .011));
    }
    position.setXYZ(count + 1, position.getX(1), 0, position.getZ(1));
    position.needsUpdate = true;
    stamp.position.set(aim.x,.00172,aim.z);
  }
  return () => {
    const aim = g.threat.strike;
    stamp.visible = !!aim;
    if (!aim) return;
    const pattern = +g.changed + 2 * g.open("iris") + 4 * g.open("wick");
    if (aim.tick !== last || open !== pattern) {
      outline(aim);
      last = aim.tick;
      open = pattern;
    }
    const age = lift.value = clamp((g.tick - aim.tick) / (aim.impact - aim.tick));
    for (const b of flecks) {
      if (b.at < .054 || b.cap < .028) continue;
      const hold = smooth(.02 + b.phase,.65 + b.phase,age) * (1 - smooth(.85,1,age));
      const h = b.size * (1 + .62 * hold);
      const radius = b.at - b.size * (1 - hold);
      const x = aim.x + b.x * radius, z = aim.z + b.z * radius;
      const rise = Math.min(b.cap - 1.65*h, b.height * hold + .0016);
      const y = rise * (.91 + .09 * Math.sin(age * 21 + b.tilt * 8));
      pieces.add(x,y,z,b.size*.86,h,b.size*.68,b.a,b.tilt * 1.73, .37*(1-hold));
      dust.add(x,Math.max(.001,y-h*.85),z,b.size*.72,b.size*.26,b.size*.75,b.a,b.tilt * 1.73);
    }
  };
}
