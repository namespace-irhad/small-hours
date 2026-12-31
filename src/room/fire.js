import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import { CANDLE } from "../layout.js";

const noise = /* glsl */`
  float hash(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.07 + 3.1) * .28 + noise(p * 4.3 + 9.) * .17; }`;
// Sheets that stand upright and turn to the eye.
const stand = /* glsl */`
  attribute vec4 place; attribute vec3 kind; uniform float uTime, uFire; varying vec2 vAt; varying vec3 vKind;
  void main() {
    vAt = uv; vKind = kind;
    vec2 away = normalize(cameraPosition.xz - place.xz); vec3 side = vec3(away.y, 0., -away.x);
    float tall = kind.y * (.55 + .5 * uFire);
    vec3 p = place.xyz + side * (position.x * place.w) + vec3(0., (position.y + .5) * tall, 0.);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;

// where, how wide; phase, how high, how strong
// The low fire of a big hearth: it runs along the great log, stands highest where the
// two smaller ones lean on it, and licks out of the gap of the log that burnt through.
const FLAMES = [
  [-0.02, 0.13, -2.22, 0.38, 3.1, 0.28, 0.4], [0.34, 0.15, -2.23, 0.52, 7.7, 0.38, 0.46], [0.68, 0.13, -2.21, 0.36, 21.4, 0.25, 0.38],
  // Single tongues (phase from 100 on), each at its own depth: they pass before and behind one another and behind the logs as one moves.
  [0.33, 0.14, -2.17, 0.25, 103.7, 0.4, 0.8], [0.2, 0.12, -2.25, 0.22, 111.3, 0.36, 0.65], [0.45, 0.13, -2.24, 0.23, 119.1, 0.33, 0.65], [0.38, 0.1, -2.07, 0.15, 127.9, 0.22, 0.65],
  [0.06, 0.12, -2.14, 0.19, 133.3, 0.26, 0.6], [0.6, 0.12, -2.15, 0.19, 141.7, 0.25, 0.6], [0.23, 0.09, -2.08, 0.15, 152.1, 0.19, 0.6], [-0.1, 0.13, -2.21, 0.16, 163.9, 0.2, 0.55], [0.73, 0.12, -2.22, 0.16, 171.3, 0.2, 0.55],
];
const SPARKS = 10, POINTS = 7, PAST = 24;

export function loadFire() {
  const uniforms = { uTime: { value: 0 }, uFire: { value: 1 } };
  const sheet = new PlaneGeometry(1, 1), geometry = new InstancedBufferGeometry();
  geometry.index = sheet.index;
  geometry.setAttribute("position", sheet.attributes.position);
  geometry.setAttribute("uv", sheet.attributes.uv);
  geometry.setAttribute("place", new InstancedBufferAttribute(new Float32Array(FLAMES.flatMap((f) => f.slice(0, 4))), 4));
  geometry.setAttribute("kind", new InstancedBufferAttribute(new Float32Array(FLAMES.flatMap((f) => f.slice(4))), 3));
  const flames = new Mesh(geometry, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: stand,
    fragmentShader: /* glsl */`
      uniform float uTime, uFire; varying vec2 vAt; varying vec3 vKind; ${noise}
      void main() {
        float t = uTime * 1.1 + vKind.x * 5., x = (vAt.x - .5) * 2., y = vAt.y;
        if (vKind.x > 100.) {
          // One tongue of burning gas: round, so thick in the middle and thin at its rim; it leans, pinches off, comes again.
          float p = vKind.x, high = .55 + .45 * smoothstep(.15, .8, noise(vec2(t * .8, p)));
          float lean = (noise(vec2(y * 1.7 - t * 1.5, p)) - .5) * (.1 + 1.25 * y) + (noise(vec2(y * 4.5 - t * 2.8, p + 9.)) - .5) * .4 * y;
          float k = y / high, wide = .64 * smoothstep(-.06, .26, k) * pow(max(0., 1. - k), .8) * (.5 + .9 * noise(vec2(y * 3.6 - t * 2.4, p + 4.)));
          float r = (x - lean) / max(wide, .001), thick = sqrt(max(0., 1. - r * r)) * smoothstep(0., .1, wide);
          float veil = noise(vec2(r * 1.6 + p, y * 2.6 - t * 2.3)) * .6 + noise(vec2(r * 4.5 + p, y * 5. - t * 3.6)) * .4;
          float d = thick * mix(.35 + .9 * smoothstep(.25, .75, veil), 1., .35 * (1. - k)) * smoothstep(0., .1, y) * smoothstep(1., .85, abs(x)) * smoothstep(1., .8, y);
          float hot = smoothstep(.35, 1., d) * smoothstep(1.1, .15, k);
          gl_FragColor = vec4(mix(vec3(1., .14, .009), vec3(1., .37, .05), hot) * d * (.16 + .62 * hot) * vKind.z * uFire, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }
        // One bed of fire as wide as the logs. The hot gas is pulled up: the higher, the more it wanders.
        float sway = (noise(vec2(t * .5, vKind.x)) - .5) * .45 * y;
        float bend = (fbm(vec2(x * 1.5 + vKind.x, y * 1.5 - t * 1.3)) - .5) * (.12 + .75 * y);
        float px = x - sway + bend;
        // Broad tongues that rise out of it, join and part; highest in the middle.
        float tongue = noise(vec2(px * 2.1 + vKind.x * 1.9, t * .55)) * .7 + noise(vec2(px * 4.6 - t * .2, t * .9 + vKind.x)) * .3;
        float hill = 1. - pow(min(1., abs(px) / .98), 3.);
        float top = hill * (.27 + .9 * tongue * tongue + .12 * noise(vec2(t * .7, vKind.x * 3.7)));
        float gas = fbm(vec2(px * 2.6 + vKind.x * 2.3, y * 1.9 - t * 1.9));
        float d = smoothstep(0., .5, (top - y) / max(top, .08) + (gas - .5) * .75);
        d *= mix(1., smoothstep(.18, .6, gas), .35 + .45 * y) * smoothstep(0., .13, y) * smoothstep(1., .75, y) * smoothstep(1., .75, abs(x));
        // Fine strands, pulled long by the draught.
        float strand = noise(vec2(px * 11. + vKind.x, y * 2.2 - t * 2.6)) * .6 + noise(vec2(px * 23., y * 4. - t * 3.4)) * .4;
        d *= .5 + .85 * smoothstep(.22, .75, strand);
        // Thin edges deep red, the thick middle orange, a little blue where the gas starts.
        // It stays below what film turns white: a low fire of wood is orange all through.
        float hot = smoothstep(.3, 1.1, d) * smoothstep(1.05, .2, y);
        vec3 color = mix(vec3(1., .13, .008), vec3(1., .33, .035), hot);
        vec3 blue = vec3(.02, .05, .3) * smoothstep(.2, .05, y) * d * .05;
        gl_FragColor = vec4((color * d * (.22 + .5 * hot) * vKind.z + blue) * uFire, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  flames.frustumCulled = false;
  // A spark is a speck of glowing char in the draught: it swirls, slows, cools. What one
  // sees of it is the bent bit of way it flew in the last instant, thick in front.
  const all = Array.from({ length: SPARKS }, () => ({ heat: 0, at: [0, 0, 0], speed: [0, 0, 0], past: [], own: 0, life: 1, size: 1 })), corners = SPARKS * POINTS * 2;
  const ribbon = new BufferGeometry(), where = new BufferAttribute(new Float32Array(corners * 3), 3), along = new BufferAttribute(new Float32Array(corners * 3), 3), look = new BufferAttribute(new Float32Array(corners * 3), 3), faces = [];
  for (let n = 0; n < SPARKS; n++) for (let i = 0; i < POINTS - 1; i++) { const a = (n * POINTS + i) * 2; faces.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  ribbon.setIndex(faces);
  ribbon.setAttribute("position", where); ribbon.setAttribute("along", along); ribbon.setAttribute("look", look); // look: side, heat, how wide
  const sparks = new Mesh(ribbon, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 along, look; varying vec2 vLook;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.); vec3 way = (modelViewMatrix * vec4(along, 0.)).xyz;
        vec2 side = normalize(vec2(-way.y, way.x) + 1e-6);
        float wide = max(look.z, -p.z * .0016); // never thinner than two points of the picture, only fainter
        p.xy += side * look.x * wide; vLook = vec2(look.x, look.y * min(1., look.z / wide + .25));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */`varying vec2 vLook; void main() { float h = vLook.y * (1. - vLook.x * vLook.x);
      gl_FragColor = vec4(vec3(1., .12 + .3 * vLook.y, .01 + .06 * vLook.y) * h * 3.2, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  sparks.frustumCulled = false;
  const any = (a, b) => a + (b - a) * Math.random();
  function light(s, burst) {
    Object.assign(s, { heat: 1, life: any(0.35, burst ? 1.5 : 1.1), own: any(0, 60), size: any(0.0007, 0.0017), at: [any(0.02, 0.62), any(0.16, 0.24), any(-2.2, -2.07)], past: [] });
    s.speed = [any(-0.25, 0.25), any(0.15, burst ? 1 : 0.55), any(-0.12, burst && Math.random() < 0.25 ? 0.7 : 0.1)];
  }
  function fly(s, t, dt) {
    const [x, y, z] = s.at, v = s.speed, o = s.own, drag = 1 - Math.exp(-4.5 * dt), inside = z < -1.88;
    // Eddies in the warm air, and the pull of the chimney.
    const swirl = 0.1 + 0.55 * Math.min(1, Math.max(0, (y - 0.15) * 2.5));
    const want = [swirl * (Math.sin(y * 13 + o) + 0.7 * Math.sin(t * 6.1 + y * 23 + o * 2)) - 0.12 * (x - 0.3), inside ? 0.5 + 0.3 * Math.sin(o + t * 3.7 + x * 9) : -0.45, 0.6 * swirl * Math.sin(y * 17 + o * 3 + t * 4.3) - (inside ? 0.5 * (z + 2.15) : 0)];
    for (let j = 0; j < 3; j++) { v[j] += (want[j] - v[j]) * drag; s.at[j] += v[j] * dt; }
    if (s.at[1] < 0.057) { s.at[1] = 0.057; v[0] *= 0.5; v[2] *= 0.5; v[1] = Math.abs(v[1]) * 0.2; }
    if (s.at[2] < -2.36) (s.at[2] = -2.36), (v[2] = Math.abs(v[2]));
    s.heat -= dt / s.life;
    s.past.unshift([t, ...s.at]);
    if (s.past.length > PAST) s.past.pop();
  }
  // Where it was so long ago, between two pictures.
  function was(s, ago, t) {
    const p = s.past; let i = 0;
    while (i < p.length - 1 && t - p[i][0] < ago) i++;
    if (!i) return p[0].slice(1);
    const a = p[i - 1], b = p[i], k = Math.min(1, Math.max(0, (t - ago - a[0]) / (b[0] - a[0] || 1)));
    return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k);
  }
  function draw(s, n, t) {
    const line = s.heat > 0 && s.past.length ? Array.from({ length: POINTS }, (_, i) => was(s, i * 0.0075, t)) : null, flick = line ? s.heat ** 0.7 * (0.75 + 0.25 * Math.sin(t * 37 + s.own)) : 0;
    for (let i = 0; i < POINTS; i++) {
      const p = line?.[i] ?? [0, -1, 0], a = line?.[Math.max(0, i - 1)] ?? p, b = line?.[Math.min(POINTS - 1, i + 1)] ?? p, back = 1 - i / (POINTS - 1);
      for (const e of [0, 1]) {
        const c = (n * POINTS + i) * 2 + e;
        where.setXYZ(c, ...p); along.setXYZ(c, a[0] - b[0], a[1] - b[1], a[2] - b[2]); look.setXYZ(c, e * 2 - 1, flick * (0.1 + 0.9 * back * back), s.size * (0.35 + 0.65 * back));
      }
    }
  }
  const object = new Group();
  object.add(flames, sparks);
  let next = 0, before = 0;
  const late = [];
  return {
    object,
    // cracks: a number that jumps up when a log bursts
    update(t, dt, fire, cracks = 0) {
      uniforms.uTime.value = t;
      uniforms.uFire.value = fire;
      // A knot that bursts throws a few, not all at once; else there is one now and then.
      if (cracks > before + 0.05) for (let i = Math.round(any(2, 5)); i > 0; i--) late.push(t + any(0, 0.35) ** 1.5);
      else if (Math.random() < dt * 0.4) light(all[next++ % SPARKS], false);
      before = cracks;
      for (let i = late.length - 1; i >= 0; i--) if (late[i] <= t) late.splice(i, 1), light(all[next++ % SPARKS], true);
      all.forEach((s, n) => { if (s.heat > 0) fly(s, t, dt); draw(s, n, t); });
      where.needsUpdate = along.needsUpdate = look.needsUpdate = true;
    },
  };
}

// The candle: one still flame that ducks now and then. update gives its brightness.
export function candleFlame() {
  const uniforms = { uTime: { value: 0 }, uFire: { value: 1 }, uLean: { value: 0 } };
  const sheet = new PlaneGeometry(1, 1), geometry = new InstancedBufferGeometry();
  geometry.index = sheet.index;
  geometry.setAttribute("position", sheet.attributes.position);
  geometry.setAttribute("uv", sheet.attributes.uv);
  geometry.setAttribute("place", new InstancedBufferAttribute(new Float32Array([CANDLE.x + 0.001, CANDLE.y - 0.027, CANDLE.z, 0.04]), 4));
  geometry.setAttribute("kind", new InstancedBufferAttribute(new Float32Array([0, 0.062, 1]), 3));
  const object = new Mesh(geometry, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: stand,
    fragmentShader: /* glsl */`
      uniform float uTime, uFire, uLean; varying vec2 vAt;
      void main() {
        float y = vAt.y / .86, x = (vAt.x - .5) * 2. - uLean * y * y * .5;
        float wide = .30 * pow(clamp(y * 3.2, 0., 1.), .6) * pow(max(0., 1. - y), .75) * 1.25;
        float d = 1. - smoothstep(wide * .25, wide + .015, abs(x));
        float core = smoothstep(.12, .5, y) * d; float wick = exp(-(pow(x / .1, 2.) + pow((y - .16) / .13, 2.)));
        vec3 color = mix(vec3(1., .34, .05), vec3(1., .74, .34), core) * d * (.35 + 5.5 * core * (1. - .5 * y)) * (1. - .75 * wick);
        color += vec3(.03, .08, .5) * d * smoothstep(.26, .06, y) * .9;
        float halo = exp(-dot(vec2(x, (y - .45) * .9), vec2(x, (y - .45) * .9)) * 7.) * .05 * smoothstep(1., .5, abs((vAt.x - .5) * 2.)) * smoothstep(0., .2, vAt.y) * smoothstep(1., .8, vAt.y);
        gl_FragColor = vec4((color + vec3(1., .45, .12) * halo) * uFire, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  object.frustumCulled = false;
  return {
    object,
    update(t) {
      const calm = Math.sin(t * 1.3) * Math.sin(t * 0.71 + 2), duck = Math.max(0, Math.sin(t * 0.37) * Math.sin(t * 0.53 + 1) - 0.55) * Math.sin(t * 13);
      uniforms.uTime.value = t;
      uniforms.uLean.value = 0.25 * calm + duck;
      return (uniforms.uFire.value = 0.97 + 0.05 * calm + 0.025 * Math.sin(t * 7.3) * Math.sin(t * 2.1) - 0.22 * Math.abs(duck));
    },
  };
}
