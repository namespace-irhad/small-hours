// Two disturbances of the environment. A break in the air above actual
// delayed samples and a moving depression in ash along a connected route.
// No new character skeleton. Visual time never determines contact.
import * as T from "three";
import { clamp, random, smooth, RATE } from "../measure.js";

import { instances, impressions } from "./marks.js";
import { trace } from "./rift.js";

const dents = `void main(){
    float stain = how.x, deep = how.y, danger = how.z, waking = how.w;
    float bits = texture2D(pits, v * .46).g;
    float length_ = length(v), angle = atan(v.y,v.x);
    float r = length_ * (1. + .068 * sin(10. * angle) + .102 * (bits - .5));
    float dent = 1. - smoothstep(.45, .78, r);
    float bevel = 1. - smoothstep(.01, .142, abs(r - .593));
    float heat = pow(max(0., 1. - abs(r - .61) * 17.), 2.);
    float split = smoothstep(.946,.997, sin(angle * 11. + 1.4 * sin(r * 8. + bits))) * smoothstep(.13, .57, r);
    float iron = .37 + .58 * cos(angle - 1.044);
    vec3 colour = vec3(.002, .001, .005) + vec3(.162,.096,.034) * bevel * iron;
    colour += vec3(1.,.29,.043) * (.15 * waking + .71 * deep + 3.6 * danger) * (heat + split * .48);
    float edge = 1. - smoothstep(.75,1.,r);
    gl_FragColor = vec4(max(vec3(0.), colour), max(dent, max(bevel, split)) * stain * edge);
  }`;

function hollow(k, root, g) {
  const ink = impressions(k, root, 48, dents), t = g.threat;
  const pieces = instances(k, root, new T.BoxGeometry(1, 1, 1), k.mat.iron, 80);
  const dust = instances(k, root, new T.IcosahedronGeometry(1, 0), k.mat.heat, 80);
  const roll = random(81);
  const burst = Array.from({ length: 67 }, () => ({
    a: 2 * Math.PI * roll(), s: .7 + .61 * roll(), v: roll(), w: .002 + .008 * roll(),
  }));
  return () => {
    ink.start(); pieces.start(); dust.start();
    for (const d of t.dents) {
      const age = (g.tick - d.tick) / RATE, r = d.deep ? .425 : .246;
      ink.stamp(d.x, .00063, d.z, r, r * .83, d.tick,
        1 - smooth(.28, 3.4, age), d.deep ? 1 : .36, 0, 1 - smooth(.03, .74, age));
    }
    if (t.wake > .01 || g.pinned) {
      const mark = t.strike ?? (g.pinned ? g.player : t.head);
      const progress = t.strike ? clamp((g.tick - mark.tick) / (mark.impact - mark.tick)) : 0;
      const r = .227 + .05 * progress;
      ink.stamp(mark.x, .0013, mark.z, r * 2, r * 2, .64, t.wake, 1, progress + (g.pinned ? 1 : 0), 1);
      for (const { a, v, s, w } of burst) {
        const h = (g.tick / RATE * s + v) % 1, u = .178 * (.21 + .79 * h) * s;
        const x = mark.x + Math.sin(a) * u, z = mark.z + Math.cos(a) * u;
        const y = Math.sin(h * Math.PI) * (.067 + .21 * progress) * t.wake;
        pieces.add(x, y, z, w * 1.7, .003, w, a, 3 * h, a);
        const seed = w * .28;
        dust.add(x, y * .78, z, seed, seed, seed, a);
      }
    }
    ink.end(); pieces.end(); dust.end();
  };
}

export function danger(k, root, g) {
  return k.sea ? trace(k, root, g) : hollow(k, root, g);
}
