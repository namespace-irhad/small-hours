// The inlay takes the cold out of a cut trail. Its reflection runs both
// ways along the very piece of iron that bore the thief. It stops at that
// piece's ends, even when there is another length across a broken joint.
import * as T from "three";
import { RATE } from "../measure.js";

export function inlay(k,g) {
  const mat = k.mat.rail, finish = mat.onBeforeCompile;
  const foot = { value: new T.Vector3(0,0,10) }, ends = { value: new T.Vector4() };
  mat.customProgramCacheKey = () => "iron-inlay-v1";
  mat.onBeforeCompile = (s) => {
    finish(s);
    Object.assign(s.uniforms,{ foot,ends });
    s.vertexShader = s.vertexShader
      .replace("#include <common>",`#include <common>
        varying vec2 cut;`)
      .replace("#include <begin_vertex>",`#include <begin_vertex>
        cut = uv;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 cut;
        uniform vec3 foot;
        uniform vec4 ends;`)
      .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        float lane = abs(cut.x);
        float nick = 1. - smoothstep(.013,.037,abs(lane - .504));
        float tick = abs(fract(cut.y * 19.8 + .5) - .5);
        float groove = (1. - smoothstep(.021,.058,tick)) * smoothstep(.387,.54,lane);
        float beaten = 1. - .73 * (groove + .43 * nick);
        float ridge = smoothstep(.46,.71,lane) * (1. - smoothstep(.73,.91,lane));
        float face = smoothstep(.7,.91,vSide.y);
        totalEmissiveRadiance += vec3(.074,.142,.171) * (nick + .39 * groove) * face;
        if (foot.z < 1.18 && all(greaterThanEqual(vAt.xz,ends.xy)) && all(lessThanEqual(vAt.xz,ends.zw))) {
          float gap = distance(foot.xy,vAt.xz);
          float pulse = gap - foot.z * 2.16 + .031 * (small.g - .5);
          float r = 1. - smoothstep(.008,.101,abs(pulse));
          float afterglow = 1. - smoothstep(.016,.61,abs(pulse + .37));
          float light = r + afterglow * (.41 + .22 * sin(51. * pulse + lane + mark.r));
          float fade = (1. - smoothstep(.73,1.18,foot.z)) * face;
          totalEmissiveRadiance += vec3(.41,1.62,1.91) * fade * light * (.22 + 1.36 * ridge + nick + .37 * small.g) * beaten;
        }`);
  };
  let hadTrail = false, sounded = -Infinity;
  return () => {
    const p = g.player, trail = g.threat.marks.length > 0;
    if (!trail && (hadTrail || g.events.some((e) => e.type === "sever")) && g.tick !== sounded &&
        p.grounded && !p.climbing && !g.open("sluice") && g.space.surface(p) === "rail") {
      const b = g.space.support(p.x,p.y+.003,p.z,.045);
      if (b) {
        sounded = g.tick;
        foot.value.set(p.x,p.z,0);
        ends.value.set(b.min[0],b.min[2],b.max[0],b.max[2]);
      }
    }
    foot.value.z = Math.min(10,(g.tick - sounded)/RATE);
    hadTrail = trail;
  };
}
