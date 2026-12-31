// Each blow rocks the loose scale on the cast plates. The disturbance
// travels in metres down the same lengths as the Hollow. A plate across
// a bright cut stays still even when it is closer to the point of impact.
import * as T from "three";
import { clamp, smooth, RATE } from "../measure.js";

function sheet(k,root,g,world,count) {
  const b = g.level.bounds, geo = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(count*12),3).setUsage(T.DynamicDrawUsage);
  const flow = new T.BufferAttribute(new Float32Array(count*16),4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position",points);
  geo.setAttribute("flow",flow);
  const ix = [];
  for (let i = 0; i < 4*count; i += 4) ix.push(i,i+1,i+2,i,i+2,i+3);
  geo.setIndex(ix);
  const m = k.own(new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { pits:{value:k.map}, site:{value:world}, span:{value:new T.Vector2(b.x,b.z)} },
    vertexShader: `attribute vec4 flow;
      varying vec4 v;
      varying vec2 at;
      void main() {
        at = position.xz;
        v = flow;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec4 v;
      varying vec2 at;
      uniform sampler2D pits,site;
      uniform vec2 span;
      void main() {
        vec4 dust = texture2D(pits,at*3.42);
        float grain = .52*dust.b + .48*texture2D(pits,at*13.7).g;
        float onPlate = texture2D(site,.5+.5*at/span).r;
        float hot = smoothstep(.49,.61,onPlate);
        float width = .78+.66*v.w;
        float wave = v.x/width + .062*v.y*v.y + .034*(grain-.5);
        float ground = 1.-smoothstep(.49,.99,abs(v.y));
        float ripple = cos(wave * 181. + 3.14*dust.r);
        float leading = 1.-smoothstep(.001,.012,abs(wave));
        float fall = 1.-smoothstep(.001,.081,abs(wave+.011));
        float filing = smoothstep(.46,.81,grain+.22*ripple);
        float scale = fall * (.098+.59*filing) + leading*(.094+.41*grain);
        vec3 copper = mix(vec3(.266,.476,.59),vec3(1.14,.41,.084),v.w);
        vec3 colour = copper * scale*(.27+1.16*grain);
        float shade = .58*(1.-smoothstep(.001,.017,abs(wave-.011)));
        gl_FragColor = vec4(colour,v.z*hot*ground*max(shade,clamp(scale*1.82,0.,1.)));
      }`,
  }));
  const mesh = k.mesh(root,geo,m,0,0,0,false);
  mesh.frustumCulled = false;
  return { mesh, points, flow };
}

export function tremor(k,root,g,world) {
  const t = g.threat, ways = t.ways, keep = 4;
  // The latest four impressions, one early shudder and one player noise.
  // A live edge can be reached from both ends at once.
  const { mesh,points,flow } = sheet(k,root,g,world,ways.list.length * 2 * (keep+2));
  let used,travel,weight,glow;
  function lane(e,from,to,delay) {
    // Clip the triangles to the ripple before asking the GPU to shade them.
    const span = Math.abs(to-from);
    const start = Math.max(0,travel - delay - .24), end = Math.min(span,travel - delay + .109);
    if (end <= start) return;
    const s = from < to ? 1 : -1, x = e.dx/e.length, z = e.dz/e.length;
    const side = s*e.width*.986;
    for (let i=0;i<4;i++) {
      const u = i < 2 ? start : end;
      const at = from + s*u, sign = i === 0 || i === 3 ? -1 : 1;
      points.setXYZ(used,e.x+x*at-sign*z*side,.00041,e.z+z*at+sign*x*side);
      flow.setXYZW(used,delay+u-travel,sign,weight,glow);
      used++;
    }
  }
  function crest(at,age,loud,colour,duration) {
    if (age < 0 || age > duration) return;
    travel = .056 + age*(colour > .7 ? 2.45 : 1.971);
    weight = loud * (1-smooth(.11,duration,age));
    glow = colour;
    ways.transmit(at,lane);
  }
  let pressure, ringing = -Infinity, active;
  let heard, struck = -Infinity, loud;
  return () => {
    if (t.active && active === false) {
      pressure = ways.closest(t.head);
      ringing = g.tick;
    }
    active = t.active;
    // The louder his sole, the further the filings turn along the lane.
    // A tossed morsel can make a second, cooler disturbance of its own.
    if (g.tick - struck > .136*RATE) for (const e of g.events) {
      if (!["step","land","bounce","sack","other","roll"].includes(e.type) || e.loud < .033) continue;
      const at = ways.closest(e);
      if (!at) continue;
      heard = at;
      struck = g.tick;
      loud = clamp(.18+1.23*e.loud);
      break;
    }
    used = 0;
    if (pressure) crest(pressure,(g.tick-ringing)/RATE,.83,1,.96);
    if (heard) crest(heard,(g.tick-struck)/RATE,loud,.06,.31+.41*loud);
    for (let i = t.dents.length-1; i >= Math.max(0,t.dents.length-keep); i--) {
      const d = t.dents[i], age = (g.tick-d.tick)/RATE;
      if (age > .81) break;
      crest(ways.closest(d),age,d.deep ? 1 : .49,d.deep ? .98 : .57,d.deep ? .81 : .416);
    }
    mesh.visible = used > 0;
    if (!used) return;
    mesh.geometry.setDrawRange(0,used/4*6);
    for (const attr of [points,flow]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,used*attr.itemSize);
      attr.needsUpdate = true;
    }
  };
}
