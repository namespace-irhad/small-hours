import * as T from "three";
import { random } from "../measure.js";

// The same moon is outside both places. An ice-blue limb above the sea,
// a glimpse through a roof behind the crucibles. This dome never writes
// depth. Geometry inside it still occludes the windows, rays and stars.
export function night(k, scene, g) {
  const time = { value: 0 }, day = { value: 0 };
  const sky = k.own(new T.ShaderMaterial({
    uniforms: { t: time, day, pits: { value: k.map } },
    side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 v;
      void main(){
        v = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `varying vec3 v;
      uniform sampler2D pits;
      uniform float t, day;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1743, .1276, .1389));
        q += dot(q.yzx, q.xyz + 19.17);
        return fract((q.x + q.y) * q.z);
      }
      void main(){
        vec3 d = normalize(v);
        float y = max(0., d.y);
        vec2 uv = vec2(atan(d.x, -d.z) / 6.283185 + .5, asin(d.y) / 3.1415926);
        vec3 toward = normalize(vec3(-.512, .545, -.83));
        float r = length(d - toward);
        float moon = 1. - smoothstep(.059, .061, r);
        float eaten = 1. - smoothstep(.057,.059, length(d - normalize(toward + vec3(.038, .012, -.014))));
        vec2 maria = d.xy * vec2(4.6, 5.7);
        float phases = texture2D(pits, maria).r * .65 + texture2D(pits, maria * 3.1).g * .35;
        float disc = moon * (1. - .989 * eaten) * (.37 + phases);
        vec2 stars = uv * vec2(658., 302.);
        float which = hash(floor(stars)), point = max(0., .5 - length(fract(stars) - .5));
        float spark = smoothstep(.984, 1., which) * point * point * 2.7;
        float blue = exp(-3.2 * y);
        vec3 c = mix(vec3(.0015,.004,.014), vec3(.032, .099, .153), blue);
        c += vec3(.15, .26, .46) * exp(-r * 6.) + vec3(3.4, 4.6, 5.6) * disc;
        c += vec3(.71, .85, 1.) * spark * smoothstep(.08,.33,y) * (1. - moon);
        vec2 q = uv * vec2(4., 3.5);
        q.x += t * .0015;
        float w = texture2D(pits, q).r * .7 + texture2D(pits, q * vec2(1., 2.) + .04).g * .3;
        c = mix(c, vec3(.028, .046, .073) * (.6 + .95 * blue + 4. * exp(-r * 4.)),
          smoothstep(.48, .83, w) * .83);
        c += day * mix(vec3(1., .39, .16), vec3(.08, .22, .31), smoothstep(0., .43, y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  const dome = k.mesh(scene, new T.SphereGeometry(30, 50, 25), sky, 0, 0, 0, false);
  // Once the opaque objects and the water wall have written depth, only
  // holes between them need stars or a moon. Dust still draws over both.
  dome.renderOrder = 10;
  return (camera) => {
    dome.position.copy(camera.position);
    time.value = g.night.clock;
    day.value = g.night.day;
  };
}

export function motes(k, root, g) {
  const n = k.sea ? 350 : 415, p = new Float32Array(n * 3), phase = new Float32Array(n);
  const roll = random(g.seed ^ 982817);
  for (let i = 0; i < n; i++) {
    p.set([roll() * 6 - 3, roll() * 2.61, roll() * 6 - 3], i * 3);
    phase[i] = 2 + roll() * 991;
  }
  const geometry = k.own(new T.BufferGeometry());
  geometry.setAttribute("position", new T.BufferAttribute(p, 3));
  geometry.setAttribute("phase", new T.BufferAttribute(phase, 1));
  const material = k.own(new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    uniforms: { t: { value: 0 }, salt: { value: +k.sea }, scale: { value: 1 } },
    vertexShader: `attribute float phase;
      uniform float t, salt, scale;
      varying float bright;
      void main(){
        vec3 p = position;
        p.y = mod(p.y + t * mix(.055, -.011, salt) * (1.1 + .53 * sin(phase)), 2.61);
        p.x += sin(phase + t * .28) * .12 + salt * .28 * cos(t * .34 + p.z);
        p.z += .1 * cos(phase * 3.1 + t * .94);
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        float d = -eye.z;
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp(scale * .003 / max(.09,d), 1., 5.);
        bright = (.51 + .36 * sin(phase + t * 1.3)) * smoothstep(.06, .32, d)
          * (1. - smoothstep(1.8, 4.5, d)) * smoothstep(.008, .2, p.y);
      }`,
    fragmentShader: `varying float bright;
      uniform float salt;
      void main(){
        float r = 1. - 2. * length(gl_PointCoord - .5);
        gl_FragColor = vec4(mix(vec3(1.9,.65,.18), vec3(.55,.74,.86), salt), bright * clamp(r, 0., 1.));
      }`,
  }));
  const fly = new T.Points(geometry, material);
  fly.frustumCulled = false;
  root.add(fly);
  return (height) => {
    material.uniforms.t.value = g.night.clock;
    material.uniforms.scale.value = height;
  };
}
