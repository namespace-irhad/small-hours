import * as T from "three";
import { MEMORY_SECONDS } from "../wire.js";
import { random, TURN } from "./workshop.js";
import { shore } from "./prints.js";

export function aperture(left) {
  const elapsed = MEMORY_SECONDS - left;
  return T.MathUtils.smoothstep(elapsed, 0.09, 1.3) * T.MathUtils.smoothstep(left, 0, 1.68);
}

// Project between two actual openings. The near one is the pinhole in the
// watch, the far one is the rim of light falling on the drawing.
function frustum(uniforms) {
  const g = new T.PlaneGeometry(1, 1, 40, 1);
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const a = uv.getX(i) * TURN;
    if (uv.getY(i)) position.setXYZ(i, 0.008 * Math.cos(a), 0.148 + 0.006 * Math.sin(a), 0.23);
    else position.setXYZ(i, 0.206 * Math.cos(a), 0.299 + 0.104 * Math.sin(a), 0.069);
  }
  const fog = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 v;
      void main(){
        v = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v; uniform float open, left;
      void main(){
        float r = sin(87.9646*v.x + .1*left);
        float dust = .97+.08*r*r+.07*sin(194.779*v.x-.3*left);
        vec3 shade = mix(vec3(.46,.83,.98),vec3(1.,.64,.2),v.y);
        float fade = v.y * (2.-v.y) * smoothstep(.0,.21,1.-v.y);
        gl_FragColor = vec4(shade*dust*(.006+.015*fade)*open,1.);
      }`,
  });
  fog.forceSinglePass = true;
  const beam = new T.Mesh(g, fog);
  beam.renderOrder = 5;
  return beam;
}

export function project(wall, b) {
  const uniforms = { open: { value: 0 }, left: { value: 0 }, image: { value: shore(false) } };
  const lamp = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 v;
      void main(){
        v = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v; uniform sampler2D image; uniform float open, left;
      void main(){
        // A round shutter uncovers the water first. Flecks of sunlight
        // move across the waves, leaving the outlines of the coats still.
        vec3 c = texture2D(image,v).rgb;
        vec2 uv = 2.*v-1.;
        float r = length(uv * vec2(1.,.87));
        float iris = smoothstep(r-.12, r+.18, open*1.51);
        float water = step(.164,v.y)*(1.-step(.449,v.y))*step(.19,c.g);
        float spark = max(0.,sin(uv.x * 49.+2.*sin(uv.y*32.+.48*left)+left*2.));
        spark *= max(0.,sin(487.*uv.y - 4.1*left + sin(uv.x*14.)));
        c += vec3(.19,.143,.057)*spark*water;
        float flicker = 1.16+.043*sin(left*2.71)+.007*sin(left*19.);
        gl_FragColor=vec4(c*flicker, iris*smoothstep(.01,.48,open));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const image = wall.panel([0, 0, 0.004], [0.418, 0.212], lamp);
  image.renderOrder = 4;
  const beam = b.add(frustum(uniforms));
  return (left) => {
    const light = aperture(left);
    uniforms.left.value = left;
    uniforms.open.value = light;
    image.visible = beam.visible = light > .003;
    return light;
  };
}

// Only fibres in the light itself show. One small batch covers the window,
// the watch beam and all three candle draughts, with no per-frame allocations.
export function lint(shop, candles) {
  const count = 238, r = random(713);
  const seed = new Float32Array(3 * count).map(() => r());
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(seed, 3));
  const uniforms = { flame: { value: candles.map((at) => new T.Vector3(...at)) },
    clock: { value: 0 }, light: { value: 0 }, height: { value: 720 } };
  const o = new T.Points(g, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      uniform vec3 flame[3]; uniform float clock,light,height;
      varying vec3 tint;
      void main(){
        vec3 p = position;
        float a = 6.28318*p.x;
        float r = sqrt(p.z);
        float t = fract(p.y + (.4+r)*clock*.044);
        float fade = smoothstep(.01,.21,t)*smoothstep(.0,.25,1.-t);
        vec3 q;
        if(gl_VertexID < 100){
          q = vec3(.0,.312,4.144) + vec3(.76,-.323,-.387)*(1.-t);
          q.yz += r*.134*vec2(cos(a),sin(a));
          tint = vec3(.3,.65,1.)*.13;
        } else if(gl_VertexID < 154) {
          q = mix(vec3(.79,.148,4.52),vec3(.79,.30,4.681),t);
          q.xy += t*r*vec2(.187*cos(a),.082*sin(a));
          tint = vec3(1.,.74,.31)*.26*light;
        } else {
          q = flame[gl_VertexID%3] + vec3(cos(a)*r*.12,.22*t-.044,sin(a)*r*.12);
          tint = vec3(1.,.52,.18)*.146*(1.-r*.5);
        }
        q += .019*vec3(sin(1.+clock*.67+a),sin(clock*.42+r*8.),cos(clock*.64+p.y*10.));
        vec4 v = viewMatrix*vec4(q,1.);
        float d = -v.z;
        float size = .0013*(.7+p.z)*height/max(.083,d);
        gl_PointSize = clamp(size,1.63,6.3);
        tint *= fade*smoothstep(.06,.186,d)*min(1.,size*.35);
        gl_Position = projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main(){
        float g = max(0.,1.-2.*length(gl_PointCoord-.5));
        gl_FragColor=vec4(tint*g*g,1.);
      }`,
  }));
  o.frustumCulled = false;
  o.renderOrder = 6;
  o.name = "Lint in the light";
  shop.add(o);
  return (clock, light, height) => {
    uniforms.clock.value = clock;
    uniforms.light.value = light;
    uniforms.height.value = height;
  };
}
