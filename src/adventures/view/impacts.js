// A tossed crumb on dark ash shows for an instant which side of a break
// heard the knock. Brine sends two thin rings out across the salt instead.
// All three effects begin at actual contacts, including a loose sack.
import * as T from "three";
import { clamp, random, RATE, smooth } from "../measure.js";
import { impressions, instances } from "./marks.js";

const ripple = `void main() {
    float age = how.x, felt = how.y, wet = how.z, quiet = how.w;
    vec4 pits_ = texture2D(pits, v * .39);
    float r = length(v) + (.5 - pits_.g) * mix(.133, .047, wet);
    float inward = .14 + .77 * sqrt(age) - r;
    float width = .031 + .018 * (1. - age);
    float leading = 1. - smoothstep(.002, width, abs(inward));
    float second = (1. - smoothstep(.002,width * .75,abs(inward - .189))) * smoothstep(.1,.27,age);
    float lip = .27 * smoothstep(.13,.81,pits_.b) + .64 * pits_.r;
    float grain = smoothstep(.48,.71,pits_.g) * (1. - smoothstep(.0,.11,abs(inward)));
    float a = (leading + second * .74 + grain * (1. - wet)) * (.54 + lip);
    vec3 ash = mix(vec3(.61,.55,.44), vec3(2.23,.61,.052), felt);
    vec3 light = mix(ash, vec3(.53,1.22,1.39), wet);
    gl_FragColor = vec4(light, clamp(a * (1. - age * age) * quiet, 0., 1.));
  }`;

export function impacts(k, root, g) {
  const ink = impressions(k, root, 9, ripple), roll = random(g.seed ^ 0xc743);
  const glow = k.sea ? k.bare(0x8cdced, 2.2) : k.mat.heat;
  const fragments = instances(k, root, new T.IcosahedronGeometry(1, 0), glow, 90);
  const cloud = Array.from({ length: 15 }, () => [roll() * 6.283, .31 + roll(), .17 + roll() * .83]);
  const points = [];
  let last = -1;
  return () => {
    if (last !== g.tick && g.mode === "play") {
      for (const e of g.events) {
        if (e.type !== "bounce" && e.type !== "roll" && e.type !== "sack") continue;
        if (Math.abs(g.space.ground(e.x, e.y + .002, e.z) - e.y) > .008) continue;
        const wet = e.surface === "brine";
        const felt = !k.sea && e.loud > .075 && !!g.threat.ways?.closest(e);
        const scale = e.type === "roll" ? .4 : .68 + .61 * clamp(e.loud);
        const y = e.y + .00183;
        const top = e.y + Math.min(.22, g.space.roof(e, .037) - .012);
        points.push({ x: e.x, y, z: e.z, top, scale, wet, felt, at: g.tick });
        if (points.length > 9) points.shift();
      }
      last = g.tick;
    }
    if (!points.length && !ink.cloud.visible) return;
    ink.start(); fragments.start();
    for (let j = points.length - 1; j >= 0; j--) {
      const p = points[j], t = (g.tick - p.at) / RATE;
      const age = t / (p.wet ? .768 : p.felt ? .623 : .39);
      if (age < 0 || age >= 1 || g.mode !== "play") { points.splice(j, 1); continue; }
      const w = p.scale * (p.wet || p.felt ? .31 : .189);
      ink.stamp(p.x, p.y, p.z, w, w, p.at, age, +p.felt, +p.wet, p.felt ? .98 : .63);
      if (!p.felt && !p.wet) continue;
      for (const [a, lift, size] of cloud) {
        const h = (.77 * p.scale * lift - 4.905 * t) * t;
        if (h <= 0 || p.y + h > p.top) continue;
        const d = t * (.19 + .33 * size), width = .00137 * size * (1 - smooth(.024, .25, t));
        fragments.add(p.x + Math.sin(a) * d, p.y + h, p.z + Math.cos(a) * d,
          width, width * (p.wet ? 1.2 : 2.13), width, a, lift * t * 16);
      }
    }
    ink.end(); fragments.end();
  };
}
