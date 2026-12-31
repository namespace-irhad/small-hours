// Before anything walks in a heel mark the salt gives way. A light step
// sends a pair of capillary ripples over the brine. A loaded heel splits a
// tile of the dry bank and leaves the sharp edges in place until it washes.
import * as T from "three";
import { RATE, flat, pt, random, smooth } from "../measure.js";
import { instances, impressions } from "./marks.js";

const salt = `void main(){
    if (overEdge()) discard;
    float age = how.x, load = how.y;
    vec4 bits = texture2D(pits,v * .325 + how.w);
    float r = length(v * vec2(1.09, .973));
    float angle = atan(v.x,v.y);
    float grain = .42*bits.r + .35*bits.g + .23*bits.b;
    float fade = 1. - smoothstep(.69,.99,r);
    if (how.z < .5) {
      float front = .12 + .906 * sqrt(age);
      float wave = r - front + .041 * (bits.r - .5);
      float behind = abs(wave + .17) + .04 * grain;
      float first = 1. - smoothstep(.0,.054,abs(wave));
      float other = 1. - smoothstep(.007,.065,behind);
      float shade = 1. - smoothstep(.019,.12,abs(wave + .071));
      float glint = .5 + .48 * sin(angle * 2. + 1.1 * bits.r);
      vec3 colour = vec3(.381, .839, .95) * (first + .68*other) * (.21 + glint);
      float opacity = max(first, max(.68 * other, .53 * shade));
      opacity *= smoothstep(0.,.074,age) * (1. - smoothstep(.44,1.07,age));
      gl_FragColor = vec4(colour, opacity * fade * (.38 + .57*load) * (.21 + grain));
    } else {
      float seam = max(.09,r) * abs(sin(4. * angle + 1.31 * bits.r + how.w));
      float edge = .41 + .09 * cos(6. * angle) + .074 * (bits.b-.5) + .06 * load;
      float distance_ = min(seam,abs(r - edge));
      float split = 1. - smoothstep(.009,.038,distance_);
      float ridges = 1. - smoothstep(.01,.064,abs(distance_ - .059));
      float fault = (.45 + .55 * grain) * smoothstep(.067,.161,r);
      float open = 1. - smoothstep(.18 + age * 4., .37 + age * 4., r);
      float exposed = .51 + .36 * sin(angle + bits.g);
      vec3 colour = mix(vec3(.009,.058,.088),vec3(.53,.84,.93),ridges * exposed);
      gl_FragColor = vec4(colour, fade * max(split,.74 * ridges) * fault * open * (1. - smoothstep(6.4,7.5,age)));
    }
  }`;

export function spindrift(k, root, g) {
  const rim = impressions(k,root,48,salt,g.space);
  const chips = instances(k,root,new T.OctahedronGeometry(1),k.mat.pearls,94);
  const roll = random(g.seed ^ 80173), probe = pt(0,0,0);
  const splashes = Array.from({ length: 16 }, (_,i) => ({
    width: .00076 + .0022 * roll(), a: (i + roll() * .8) * Math.PI / 8,
    v: .37 + .77 * roll(), speed: .083 + .238 * roll(), turn: 13 * (roll() - .5),
  }));
  // Draw all ejected grains from the timestamp of the step. Waiting for
  // an old print to deepen in one place should not make another splash.
  return (eye) => {
    chips.start(eye.position);
    rim.start();
    let last;
    for (const m of g.threat.marks) {
      const fresh = !last || m.heavy !== last.heavy || flat(last,m) > .019;
      last = m;
      const age = (g.tick - m.tick) / RATE;
      if (!fresh || age < 0 || (!m.heavy && age > 1.07)) continue;
      const w = m.strength, size = (m.heavy ? .119 : .157) * (.84 + .83 * w);
      rim.stamp(m.x,m.y+.00037,m.z,size,size,m.yaw,age,w,+m.heavy,m.tick % 37 * .061);
      if (age > .247) continue;
      for (const b of splashes) {
        const lift = b.v * (.57 + .43 * w);
        const above = age * (lift - 4.905 * age);
        if (above < .0005) continue;
        const a = b.a + m.yaw + m.tick * .078;
        const apart = .014 + age * b.speed * (.71 + .67 * w);
        probe.x = m.x + apart * Math.sin(a);
        probe.z = m.z + apart * Math.cos(a);
        probe.y = m.y;
        if (above + .006 > g.space.roof(probe,.004)) continue;
        const r = b.width * (.62 + .84 * w) * smooth(0,.011,above);
        const h = m.heavy ? .61 : 1.2 + Math.abs(lift - 9.81 * age);
        chips.add(probe.x,m.y + above,probe.z,r,h*r,r*.78,a,b.turn*age);
      }
    }
    chips.end();
    rim.end();
  };
}
