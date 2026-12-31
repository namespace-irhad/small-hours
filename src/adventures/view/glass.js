// Keep the house's AgX display and very short near plane. The two horizons
// have different light sources, and do not pay for the house's four lamps or
// its temporal history. A small set of mip levels spreads overexposed points
// in the image. The scene is always linear until this last pass.
import * as T from "three";
import { clamp, flat, smooth } from "../measure.js";

// A warning crosses the lower edge of the glass, still legible with the
// volume down. Use an actual footprint or distance along the shadow network.
// Standing above the split or drawing the light across it ends the warning.
function glance(g, value, dt) {
  const p = g.player, h = g.threat, sea = h.kind === "trace";
  let near = null, distance = Infinity, striking = 0;
  if (!g.immune && g.mode === "play") {
    if (sea && h.marking) {
      if (h.active && Math.abs(p.y - h.head.y) < .09) {
        near = h.head;
        distance = flat(p, near);
      }
      if (h.warning && Math.abs(p.y - h.next.y) < .09 && flat(p, h.next) < distance) {
        near = h.next;
        distance = flat(p, near);
      }
    } else if (!sea && h.active && h.connected) {
      near = h.head;
      distance = h.near;
      if (h.strike && flat(p, h.strike) < h.radius) {
        near = h.strike;
        distance = flat(p, near);
        striking = smooth(h.strike.tick, h.strike.impact, g.tick);
      }
      if (g.pinned) { distance = 0; striking = 1; }
    }
  }
  const amount = 1 - smooth(.115, sea ? .49 : .86, distance);
  const speed = 1 - Math.exp(-dt * (amount > value.z ? 13 : 7));
  value.z += (amount - value.z) * speed;
  value.w += (striking - value.w) * (1 - Math.exp(-dt * 19));
  if (!amount) return;
  const d = Math.max(.039, flat(p, near));
  const x = (near.x - p.x) / d, z = (near.z - p.z) / d;
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
  const side = x * c - z * s;
  value.x += (side - value.x) * speed;
  // A blow directly under the thief or directly behind him lights the
  // bottom edge. An approaching tread to one side catches that edge first.
  const bottom = -.98 + .69 * Math.abs(side) + .32 * Math.max(0, -s * x - c * z);
  value.y += (bottom - value.y) * speed;
}

const frost = `
  float veilEdge = boundary + .094 * (wash.r - .5) - .072 * (speckle.g - .5);
  float ice = smoothstep(.819,1.062,veilEdge);
  float vein = (1. - smoothstep(.004,.052,abs(wash.g + .14 * (speckle.r - .5) - .46)));
  float chip = smoothstep(.294,.778,speckle.b) * smoothstep(.781,1.04,veilEdge);
  vec3 crystal = vec3(.047,.37,.53) * ice + vec3(.19,.56,.68) * (.52 * vein * ice + .26 * chip);
  light += crystal * side * sign_.z;`;

const pressure = `
  float iron = boundary + .14 * (wash.r - .5);
  float lip = smoothstep(.818,.998,iron);
  float grit = smoothstep(.633,.98,speckle.b) * smoothstep(.612,.958,iron);
  float sparks = grit * (.24 + 1.63 * sign_.w);
  float field = .48 * lip * (.71 + .61 * wash.g) + sparks;
  light += vec3(.73,.132,.009) * field * side * sign_.z;
  light += vec3(.416,.138,.048) * sign_.w * lip * (.57 + wash.r);`;

export function glass(renderer, scene, eye, g, pits) {
  const floating = renderer.extensions.has("EXT_color_buffer_float");
  const target = new T.WebGLRenderTarget(1, 1, {
    type: floating ? T.HalfFloatType : T.UnsignedByteType,
    generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter,
    samples: Math.min(2, renderer.capabilities.maxSamples),
  });
  const size = new T.Vector2(), screen = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const sea = g.id === "cellar";
  const u = {
    image: { value: target.texture }, scale: { value: size },
    stops: { value: sea ? 1.17 : 1 }, stamp: { value: 0 }, shade: { value: 0 },
    chill: { value: 0 }, caught: { value: 0 }, sun: { value: 0 },
    sign_: { value: new T.Vector4(0, -1, 0, 0) }, pits: { value: pits },
  };
  const material = new T.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D image;
      uniform vec2 scale;
      uniform vec4 sign_;
      uniform sampler2D pits;
      uniform float stops, stamp, shade, chill, caught, sun;
      float speck(vec2 p){
        return fract(52.982 * fract(dot(p,vec2(.06711056, .00583715)) + stamp * .6789)) - .5;
      }
      void main(){
        vec2 uv = vUv, centre = (vUv - .5) * 2.;
        float far = dot(centre, centre);
        float d = .0014 * chill * chill;
        vec3 light = textureLod(image, uv, caught * 1.8).rgb;
        if (d > .0002) {
          light.r = textureLod(image, uv + centre * d, caught * 1.8).r;
          light.b = textureLod(image, uv - centre * d, caught * 1.8).b;
        }
        float level = max(0., log2(scale.y / 300.));
        vec3 near = textureLod(image, uv, 2. + level).rgb;
        vec3 veil = textureLod(image, uv, 4. + level).rgb;
        vec3 haze = textureLod(image, uv, 5.5 + level).rgb;
        light = mix(light, near, .024);
        vec3 glow = max(vec3(0.), near * .40 + veil * .35 + haze * .25 - .32);
        light += glow * .26 + veil * .011;
        light *= stops * (1. - .22 * far - .08 * chill);
        light += vec3(.55, .23, .081) * sun * .28;
        light *= mix(vec3(1.), vec3(.43, .61, .59), smoothstep(.12, 1.52, far) * chill);
        if (sign_.z > .005) {
          float boundary = max(-centre.y, .972 * abs(centre.x) - .19 * max(0.,centre.y + .14));
          float side = smoothstep(-.063,.86,dot(centre,sign_.xy));
          vec2 q = vec2(centre.x * scale.x / scale.y,centre.y);
          vec4 wash = texture2D(pits,q * .68);
          vec4 speckle = texture2D(pits,q * 3.47);
          ${sea ? frost : pressure}
        }
        gl_FragColor = vec4(max(light, vec3(.00008)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float grain = speck(gl_FragCoord.xy);
        gl_FragColor.rgb += grain * (.023 + .014 * chill);
        gl_FragColor.rgb *= 1. - shade;
      }`,
  });
  const plane = new T.PlaneGeometry(2, 2);
  screen.add(new T.Mesh(plane, material));
  let age = 0;
  return {
    draw(dt, title) {
      renderer.getDrawingBufferSize(size);
      if (size.x < 1 || size.y < 1) return;
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      const held = g.mode === "caught", last = g.mode !== "play";
      age += dt;
      const dark = last ? smooth(held ? 0.73 : 0.42, held ? 2.1 : 1.51, g.since) : 0;
      u.shade.value = Math.max(dark, 1 - smooth(0.03, 0.83, g.night.clock), title.dim);
      u.stamp.value = Math.floor(age * 24);
      u.chill.value = clamp(g.player.fear * 0.62 + (g.pinned ? 0.44 : 0) + (held ? 0.4 : 0));
      u.caught.value = held ? smooth(0, 1.4, g.since) : 0;
      u.sun.value = g.night.day * g.night.day;
      glance(g, u.sign_.value, dt);
      renderer.info.reset();
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
      renderer.setRenderTarget(null);
      renderer.render(screen, camera);
    },
    dispose() { target.dispose(); plane.dispose(); material.dispose(); },
  };
}
