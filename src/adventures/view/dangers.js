// The Hollow has no body to see. It displaces the ash, lifts the filings
// and leaves a series of pressed, still-hot dents behind it. Only the game
// clock and the connected lengths of shadow can commit or land a blow.
import * as T from "three";
import { clamp, mix, random, smooth, RATE } from "../measure.js";
import { instances, impressions } from "./marks.js";
import { trace } from "./rift.js";
import { impression } from "./impression.js";
import { tremor } from "./tremor.js";
import { weight } from "./weight.js";

const dents = `void main(){
    float stain = how.x, deep = how.y, danger = how.z, waking = how.w;
    vec4 bits = texture2D(pits, v * .46);
    float length_ = length(v), angle = atan(v.y,v.x);
    float facet = .038 * cos(14. * angle) + .049 * sin(5. * angle - 1.3);
    float r = length_ * (1. + facet + .17 * (bits.g - .5));
    float pit = 1. - smoothstep(.42, .651, r);
    float bevel = 1. - smoothstep(.007, .162, abs(r - .594));
    float light = 1. - smoothstep(.02, .044, abs(r - .636));
    float seam = 1. - smoothstep(.01, .049, abs(r - .52));
    float die = smoothstep(.11,.24,cos(8.*angle)) * (1. - smoothstep(.054,.119,abs(r-.486)));
    float track = 1. - smoothstep(.008,.032,abs(r-.294));
    float dent = smoothstep(.06,.78,r) * (.32 + bits.g);
    float cracks = smoothstep(.927,.997, sin(angle * 11. + 1.4 * sin(r * 8. + bits.r)))
      * smoothstep(.39,.63,r);
    float iron = .58 + .41 * cos(angle - 1.044);
    vec3 heat = vec3(1.64,.29,.043);
    vec3 colour = vec3(.001, .001, .004) + vec3(.061,.074,.119) * dent * pit;
    colour += vec3(.17,.092,.041) * bevel * (iron + .13 * bits.b);
    colour *= 1. - max(seam*.84,die*.73);
    colour += heat * (track*.24+.159*die) * deep * (.14+.86*waking);
    colour += heat * (light + .56 * cracks + .43 * bevel) * (.37 + iron) *
      (.074 + .19 * waking + (.35 + 3.37 * danger) * deep);
    float edge = 1. - smoothstep(.76,1.,r);
    float ink = max(pit, max(bevel,cracks));
    gl_FragColor = vec4(max(vec3(0.),colour), ink * stain * edge);
  }`;

// A narrow ring of buckled filings above the impression. The pitch between
// creases is irregular, but their highest point is only 4 mm off the plate.
function ridge(k, root) {
  const shape = new T.RingGeometry(.63, 1, 42, 4).rotateX(-Math.PI / 2);
  const p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z,x);
    const buckle = Math.sin(9 * a) * .061 + .039 * Math.cos(4 * a);
    const h = Math.max(0, 1 - 5.3 * Math.abs(Math.hypot(x,z) - .82));
    p.setXYZ(i, x * (1 + buckle), h * (.63 + .3 * Math.sin(a * 11)), z * (1 + buckle));
  }
  shape.computeVertexNormals();
  return instances(k, root, shape, k.mat.iron, 26);
}

function hollow(k, root, g, world) {
  const ink = impressions(k, root, 48, dents), rim = ridge(k, root), t = g.threat;
  const shudder = tremor(k,root,g,world), die = weight(k,root,g,world);
  const pieces = instances(k, root, new T.IcosahedronGeometry(1, 0), k.mat.black, 174);
  const dust = instances(k, root, new T.IcosahedronGeometry(1, 0), k.mat.heat, 204);
  const stampAt = impression(k, root, g, pieces, dust);
  const foot = { x: 0, y: 0, z: 0 };
  function roof(x, z, width) {
    foot.x = x; foot.z = z;
    return g.space.roof(foot, width * 1.8) - 1.8 * width;
  }
  const roll = random(g.seed ^ 81);
  const burst = Array.from({ length: 96 }, () => ({
    a: 2 * Math.PI * roll(), s: .73 + .56 * roll(), v: roll(),
    w: .0011 + .006 * roll(), turn: roll() - .5, high: roll(),
  }));
  function disturb(x, z, r, fade, depth, danger, hot, turn) {
    ink.stamp(x, .00092, z, r * 3.26, r * 3.13, turn, fade, depth, danger, hot);
    if (fade > .08) rim.add(x, -.00031, z, r * 1.13, .004 * fade, r * 1.08, turn);
  }
  return (eye) => {
    ink.start(); pieces.start(eye.position); dust.start(eye.position); rim.start();
    const time = g.tick / RATE;
    shudder();
    stampAt();
    for (const d of t.dents) {
      const age = (g.tick - d.tick) / RATE, r = d.deep ? .16 : .071;
      const cold = !t.ways.closest(d);
      const heat = cold ? 0 : 1 - smooth(.03, .68, age);
      disturb(d.x, d.z, r, 1 - smooth(.28, 3.4, age), cold ? .12 : d.deep ? .94 : .35, 0, heat, d.tick);
      if (d.deep && age < .41 && !cold) {
        // Short jets of hot filings fling themselves away from the dent
        // on contact. Gravity returns each one to the floor before it fades.
        for (let i = 0; i < 32; i++) {
          const b = burst[i], v = .33 + 1.612 * b.high;
          const h = age * (v - 4.905 * age);
          if (h <= 0) continue;
          const distance = .072 + age * (.34 + .741 * b.s);
          const x = d.x + Math.cos(b.a) * distance, z = d.z + Math.sin(b.a) * distance;
          const w = b.w * heat;
          if (h <= roof(x,z,w)) dust.add(x, h, z, w * .68, w * 1.71, w * .83, b.a, age * 8.3);
        }
      }
    }
    if (t.wake > .01 || g.pinned) {
      const locked = !!g.pinned, aim = t.strike;
      const lift = aim ? clamp((g.tick - aim.tick) / (aim.impact - aim.tick)) : 0;
      const target = aim ?? (locked ? g.player : t.head);
      const reach = locked ? 1 : smooth(.02, .69, lift);
      const x = mix(t.head.x, target.x, reach), z = mix(t.head.z, target.z, reach);
      const wake = locked ? 1 : t.wake;
      const stamp = locked ? 1 : smooth(0,.8,lift);
      const r = .107 + .023 * Math.cos(time * 11) * (1 - stamp) + .051 * stamp;
      disturb(x, z, r, wake, .77, t.warning ? .14 : stamp, 1, .34);
      die(x,z,1.034*r,wake,Math.max(stamp,t.warning ? .31 : 0));
      for (const b of burst) {
        const u = (time * b.s * 1.79 + b.v) % 1, swing = Math.sin(u * Math.PI);
        const free = (.073 + .084 * (1 - u)) * b.s;
        const a = b.a + swing * .5 * b.turn + lift * b.turn * .47;
        const d = mix(free, (.015 + .089 * b.s), stamp);
        const kx = x + Math.sin(a) * d, kz = z + Math.cos(a) * d;
        const heave = (.044 + .061 * b.high) * (t.warning ? 1.31 : 1);
        const airborne = (.025 + .173 * b.high) * smooth(.013, .67, lift);
        const width = b.w * (.21 + .79 * swing) * wake;
        const y = wake * ((locked ? .051 : heave) * swing + airborne) * (1 - smooth(.84,1,lift));
        if (y > roof(kx,kz,width) || (aim && y > .128 && d < .074)) continue;
        pieces.add(kx, y, kz, width * 1.67, width * .41, width, a, 3 * u, a + 6 * b.turn);
        const ember = width * (.13 + .49 * b.v + .38 * stamp);
        dust.add(kx, y * .84, kz, ember, ember * (.74 + 1.26 * stamp), ember, a);
      }
    } else die(t.head.x,t.head.z,.098,t.active ? 0 : .47,0);
    ink.end(); pieces.end(); dust.end(); rim.end();
  };
}

export function danger(k, root, g, world) {
  return k.sea ? trace(k, root, g, world) : hollow(k, root, g, world);
}
