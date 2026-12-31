import * as T from "three";
import { RATE, random, smooth } from "../measure.js";
import { print } from "./print.js";

// The town and its reflection share one painted sheet. Red and green carry
// the lamplight. Blue puts buildings in silhouette, visible through the water.
// These are little houses from this shore, including the arch on the axis
// of the standing ring. The nearer panes broke free of their window frames.
function drowned() {
  return print(2048, 512, ({ g, paper, roll, line, circle }) => {
    paper("#000");
    function pane(x, y, scale, bent, dim, round = false) {
      g.save();
      g.translate(x, y);
      g.rotate(bent);
      g.scale(scale, scale);
      const glow = g.createRadialGradient(0, 0, 5, 0, 0, 62);
      glow.addColorStop(0, dim ? "#aa441e" : "#f06b1b");
      glow.addColorStop(.47, dim ? "#8829114f" : "#cf621b76");
      glow.addColorStop(1, "#120b0000");
      g.fillStyle = glow;
      g.fillRect(-62, -62, 124, 124);
      g.fillStyle = "#090451";
      g.fillRect(-22, -30, 44, 64);
      if (round) {
        circle(0, -24, 22, "#0b026a");
        circle(0, -24, 16, "#f88118");
      }
      const rows = dim ? 2 : roll() < .29 ? 3 : 2;
      for (let i = -1; i < 1; i++) for (let j = 0; j < rows; j++) {
        const w = 15, h = 54 / rows, u = i * 18 + 2, v = j * h - 24;
        const light = g.createLinearGradient(u, v, u + w, v + h);
        light.addColorStop(0, roll() < .23 ? "#661603" : dim ? "#cd4c10" : "#ffa419");
        light.addColorStop(1, dim ? "#fa9518" : "#ffe584");
        g.fillStyle = light;
        g.fillRect(u, v, w, h - 3);
        if (!j || roll() < .37) {
          g.fillStyle = "#731d084d";
          g.fillRect(u, v, 4, h - 3);
          line([u, v + 1, u + w, v + 1], "#5d17055e", 3);
        }
      }
      line([-24, 33, 23, 33], "#190858", 5);
      if (!round) line([-22, -30, 21, -30], "#330950", 4);
      if (!dim) {
        const h = roll() * 24 + 40;
        line([-25, -27, -27, h, -30, h + 7], "#08043a", 3);
        for (let j = 0; j < 6; j++) {
          const u = roll() * 34 - 17, z = 38 + h * roll();
          line([u, z, u + 1.8, z + 2 + roll() * 7], "#cf6a153d", 3);
        }
      }
      g.restore();
    }
    function house(x, y, width, height, angle, tall) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      const tone = tall ? "#050374" : "#040454";
      const half = width * .5, rise = tall ? 62 : 32 + roll() * 24;
      g.fillStyle = tone;
      g.fillRect(-half, 0, width, height);
      g.beginPath();
      g.moveTo(-half - 9, 3);
      g.lineTo(-half * .39, -rise);
      g.lineTo(half * .26, -rise - 4);
      g.lineTo(half + 9, 3);
      g.fill();
      g.fillRect(-half * .72, -rise - 14, 13, rise);
      g.fillRect(-half * .72 - 3, -rise - 17, 19, 6);
      if (tall) {
        circle(0, -26, 11, "#130220");
        circle(0, -26, 7, "#f18e12");
        line([-1, -33, -1, -20], "#11042d", 3);
      }
      line([-half - 8, 2, half + 8, 2], "#040684", 6);
      for (let j = 0; j < 4; j++) {
        const count = width > 116 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const a = -half + width * (i + .5) / count;
          const v = j * 62 + 34;
          if (roll() < .46) {
            g.fillStyle = "#04039a";
            g.fillRect(a - 11, v - 17, 22, 34);
          } else pane(a, v, .39 + roll() * .173, 0, true);
        }
      }
      g.restore();
    }
    for (let i = 0; i < 22; i++) {
      const x = i * 108 + roll() * 35 - 65;
      house(x, 280 + roll() * 107, 68 + 91 * roll(), 242, (roll() - .5) * .56, i % 4 === 0);
    }
    // A string of lamps with broken leads. The far town slopes against
    // gravity, while the warm windows nearest us slowly right themselves.
    for (const [x, y, a, s, arch] of [
      [185, 277, -.68, 1.22], [287, 207, -.26, .97, true], [398, 151, .18, .59],
      [507, 244, .28, .86], [680, 249, -.43, 1.24], [750, 202, -.16, .71],
      [817, 287, .05, .67], [941, 226, .36, .93, true], [1092, 169, -.17, 1.17],
      [1163, 241, -.52, .58], [1307, 224, .22, .88], [1462, 197, -.55, 1.43, true],
      [1561, 278, .13, .73], [1730, 181, .18, .77], [1799, 242, .34, 1.08],
    ]) pane(x, y, s, a, false, arch);
    // Through the empty band a door is still lit. Its pegs are at the same
    // height as the paired pearls on the two rings.
    house(1024, 346, 88, 171, 0, true);
    pane(1024, 393, 1.19, 0, false, true);
    for (const x of [-6, 6]) circle(1024 + x, 409, 4, "#420924");
  }, 213, 0);
}

export function waterfront(k) {
  return k.waterfront ??= k.own(drowned());
}

// Both the brine and the water wall look in the same direction. Parallax
// puts the town behind the water. Ripples bend the intervening light.
export const windowLight = `
  vec2 townUV(vec2 at) {
    return (at + vec2(16., .8)) / vec2(32., 8.) - cameraPosition.xy * vec2(.0062,.0094);
  }
  vec3 warmWindows(vec3 paint) {
    return vec3(1.94 * paint.r, .99 * paint.g + .16 * paint.r, .12 * paint.g + .041 * paint.r);
  }`;

// One storey of the old town comes up out of the water when the gutter
// drains. See it through the band, in the wet salt or in the gutter itself.
// The two little shutters open onto *level* water. Its light depends on
// the other impression, just like the glass in the floor at his feet.
export function flood(k) {
  return k.flood ??= { value: new T.Vector3() };
}

export const tideImage = windowLight + `
  uniform vec3 flood;
  vec2 harbour(vec2 at) {
    vec2 town = townUV(at);
    town.y -= flood.x * .084 * (1. - smoothstep(.33,.72,town.y));
    return town;
  }
  vec3 throughDoor(vec3 lit, vec2 uv, float wind) {
    vec2 pane = (uv - vec2(.5,.232422)) * vec2(78.2,16.7);
    float w = abs(pane.x), open_ = flood.y;
    if (w > 1.32 || open_ < .001 || pane.y > 1.89 || pane.y < -1.34) return lit;
    float arch = max(-pane.y, length(vec2(w,max(0.,pane.y - .861) * 1.54)));
    float reveal = (1. - smoothstep(.842,.939,arch)) * (1. - smoothstep(.0,.083,w - open_));
    float frame = 1. - smoothstep(.066,.197,abs(arch - 1.06));
    float sill = pane.y - .066 + .069 * wind;
    float sun = 1. - smoothstep(.156,.216,length(pane - vec2(.294,.435)));
    float cloud = 1. - smoothstep(.0,.69,sill);
    vec3 sky = mix(vec3(.087,.472,.73),vec3(.546,2.14,2.22), cloud);
    sky += flood.z * vec3(1.83,.419,.048) * cloud;
    sky = mix(sky, mix(vec3(.031,.074,.181),vec3(4.88,2.32,.452),flood.z), sun);
    vec3 sea = vec3(.027,.459,.57) * (.15 + wind + .395 * sill);
    sea += vec3(.95,.581,.2) * flood.z * exp(-abs(pane.x - .294 - .113 * wind) * 7.);
    vec3 light = mix(sea,sky,smoothstep(-.069,.081,sill));
    light += vec3(.911,1.69,1.78) * (1. - smoothstep(.014,.093,abs(sill)));
    return mix(lit,light,reveal) + frame * open_ * vec3(.832,.188,.052);
  }`;

// Air rising from a broken pane. The bubbles are inside the curtain, in
// front of the drowned buildings and behind the telegraph lines. The first
// breath off the roof goes with the turn of the ring.
function bubbles(k, root, g) {
  const roll = random(g.seed ^ 0x8453), n = 186;
  const geometry = k.own(new T.BufferGeometry());
  const at = new Float32Array(n * 3), seed = new Float32Array(n * 4);
  const columns = [[-5.43, 1.5],[-3.11,2.12],[-1.68,.94],[.427,.8],[2.34,1.56],[3.76,2.31],[5.49,1.32]];
  for (let i = 0; i < n; i++) {
    const j = i % columns.length, [x, y] = columns[j];
    const near = j === 3;
    at.set([x + (roll() - .5) * .19, y + .16 * roll(), -9 + .39 * roll() - x * .0649], i * 3);
    seed.set([roll(), .27 + roll() * .34, .42 + roll() ** 3, near ? 1 : 0], i * 4);
  }
  geometry.setAttribute("position", new T.BufferAttribute(at, 3));
  geometry.setAttribute("grain", new T.BufferAttribute(seed, 4));
  const uniforms = { t: { value: 0 }, surge: { value: 0 }, size: { value: 0 } };
  const glass = k.own(new T.ShaderMaterial({
    uniforms, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    vertexShader: `attribute vec4 grain;
      varying vec2 gleam;
      uniform float t, surge, size;
      void main(){
        float u = fract(grain.x + grain.y * .24 * t + .881 * surge * grain.w);
        float swell = .376 * grain.w + .624;
        vec3 at = position;
        at.y += 2.267 * u + .49 * u * u;
        at.x += (.032 + grain.y * .099) * sin(15. * u + 6. * grain.x) + .129 * u;
        at.z += .23 * cos(6.28 * u);
        vec4 p = modelViewMatrix * vec4(at,1.);
        gleam = vec2(smoothstep(.01,.19,u) * (1. - smoothstep(.66,.97,u)), grain.z);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp(size * (.019 + .028 * grain.z) * swell / max(.1,-p.z),1.1,10.);
      }`,
    fragmentShader: `varying vec2 gleam;
      void main(){
        vec2 d = gl_PointCoord - .5;
        float r = length(d);
        float lip = 1. - smoothstep(.027,.142,abs(r - .346));
        float gleam_ = 1. - smoothstep(.061,.239,length(d + vec2(.141,.19)));
        float strength = gleam.x * gleam.y * (.28 * lip + .63 * gleam_);
        gl_FragColor = vec4(.47,.97,1.,strength);
      }`,
  }));
  const air = new T.Points(geometry,glass);
  air.frustumCulled = false;
  root.add(air);
  return (height, rise) => {
    uniforms.t.value = g.night.clock;
    uniforms.surge.value = rise;
    uniforms.size.value = height;
  };
}

export function tide(k, root, g) {
  const tide = flood(k), air = bubbles(k, root, g);
  const lit = +g.progression.clues.includes("sun_crumb");
  const material = k.own(new T.ShaderMaterial({
    uniforms: {
      houses: { value: waterfront(k) }, pits: { value: k.map }, t: { value: 0 },
      shift: { value: 0 }, sun: { value: 0 }, flood: tide,
    },
    vertexShader: `varying vec3 world;
      void main(){
        vec4 here = modelMatrix * vec4(position,1.);
        world = here.xyz;
        gl_Position = projectionMatrix * viewMatrix * here;
      }`,
    fragmentShader: `
      varying vec3 world;
      uniform sampler2D houses, pits;
      uniform float t, shift, sun;
      ${tideImage}
      void main(){
        float x = world.x, y = world.y;
        vec2 pos = world.xy, drift = t * vec2(.0028, -.0096);
        vec4 under = texture2D(pits, pos * vec2(.083,.034) + drift * .3);
        vec4 broad = texture2D(pits, (pos + .67 * (under.rg - .5)) * vec2(.071,.11) + drift * .7);
        vec4 spray = texture2D(pits, pos * vec2(.41,.19) + drift * 2.1);
        float swell = sin(.48 * x - .18 * t + 1.6 * under.r) * .86
          + .36 * sin(.93 * x + .096 * t + broad.r) + .19 * sin(2.3 * x - .33 * t);
        float lip = 5.51 + swell + .61 * (broad.g - .51) + .44 * (spray.r - .5) + .056 * (spray.b - .5);
        lip = mix(-.56, lip + .46 * shift, 1. - smoothstep(12.3,17.6,abs(x)));
        float depth = lip - y;
        if (depth < 0.) discard;
        float h = clamp(1. - depth / 6.2, 0., 1.);
        vec2 flow = pos + vec2(.36,.62) * (broad.rg - .5) + .19 * (under.rg - .5);
        vec4 lengthwise = texture2D(pits, flow * vec2(.086,.041) + drift);
        vec4 facets = texture2D(pits, flow * vec2(.21,.29) - drift * .47);
        float ripples = .57 * lengthwise.r + .23 * lengthwise.g + .2 * facets.g;
        vec2 uv = harbour(pos) + .016 * (lengthwise.rg - .5) + .0066 * (facets.rg - .5)
          + vec2(.0009,.0016) * (spray.gb - .5);
        uv.y += shift * (.017 - .016 * broad.r);
        vec3 town = texture2D(houses, uv).rgb, halo = textureLod(houses, uv, 3.4).rgb;
        float silhouette = smoothstep(.011,.17,town.b - town.g * .46);
        float shaft = smoothstep(.35,.83, ripples + .23 * h - .27 * under.r);
        float near = smoothstep(.06,.45,depth);
        float curtain = .58 + .27 * broad.r + .43 * facets.r;
        vec3 sea = mix(vec3(.003,.017,.046), vec3(.019,.19,.21), h * h) * curtain;
        sea += vec3(.039,.35,.4) * shaft * (.08 + .91 * h * h) * (.5 + lengthwise.r);
        sea += vec3(.004,.073,.118) * smoothstep(.42,.87,facets.r) * lengthwise.g;
        float lace = 1. - smoothstep(.006,.041, abs((facets.r + .21 * lengthwise.g) - .54));
        sea += vec3(.24,.71,.74) * lace * shaft * h * h * .32;
        sea *= 1. - .67 * silhouette;
        float atFoot = 1. - smoothstep(-.08,.93,y);
        sea += vec3(.063,.19,.24) * atFoot * (.46 + facets.g);
        sea += throughDoor(warmWindows(town), uv, facets.g) * near * (.83 + .43 * ripples);
        sea += warmWindows(halo) * .38;
        // Veils of foam gather to leeward. The leading edge breaks up into
        // separated white streaks, leaving clear water below it.
        float foam = 1. - smoothstep(.02, .46, depth + .68 * (.48 - facets.r) + .3 * (.56 - broad.g));
        float laceLine = abs(depth - .083 - .45 * spray.r * lengthwise.r);
        float line = 1. - smoothstep(.025,.16,laceLine + .13 * (spray.g - .57));
        sea += vec3(.18,.77,.91) * exp(-depth * 1.85) * (.32 + shaft);
        sea += vec3(.61,.92,1.01) * (.82 * exp(-depth * 11.) + foam * (.32 + spray.b * .61) + .57 * line);
        sea += vec3(.91,.58,.31) * sun * (.051 + .47 * h);
        gl_FragColor = vec4(sea, 1.);
      }`,
  }));
  const sheet = k.mesh(root, new T.PlaneGeometry(37, 9.5), material, 0, 4, -9.45, false);
  sheet.rotation.y = .065;
  sheet.renderOrder = 8;
  return (height) => {
    const age = (g.tick - g.changedAt) / RATE, lifted = g.level.drum.open;
    const rise = lifted ? 1 : g.changed ? smooth(.113, 3.22, age) : 0;
    const door = lifted ? 1 : g.changed ? smooth(.17, 1.71, age) : 0;
    tide.value.set(rise,door,lit);
    air(height, rise);
    material.uniforms.t.value = g.night.clock;
    material.uniforms.shift.value = rise;
    material.uniforms.sun.value = g.night.day;
  };
}
