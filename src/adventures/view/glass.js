// Keep the house's AgX display and very short near plane. The two horizons
// have different light sources, and do not pay for the house's four lamps or
// its temporal history. A small set of mip levels spreads overexposed points
// in the image. The scene is always linear until this last pass.
import * as T from "three";
import { clamp, flat, smooth } from "../measure.js";

// The lens catches a glancing reflection from the side of an oncoming cut.
// A danger behind the player is still legible with the volume turned down.
// Ignore footprints upstairs or below the deck, and the approach to a
// player on iron or dry ground where there can be no contact.
function glance(g, value, dt) {
  const p = g.player, h = g.threat;
  let near = null, distance = Infinity;
  if (h.marking && !g.immune) {
    if (h.active && Math.abs(p.y - h.head.y) < .09) {
      near = h.head;
      distance = flat(p, h.head);
    }
    if (h.warning && Math.abs(p.y - h.next.y) < .09 && flat(p, h.next) < distance) {
      near = h.next;
      distance = flat(p, h.next);
    }
  }
  const amount = 1 - smooth(.125, .52, distance);
  const speed = 1 - Math.exp(-dt * (amount > value.z ? 14 : 6));
  value.z += (amount - value.z) * speed;
  if (!amount || distance < .001) return;
  const x = (near.x - p.x) / distance, z = (near.z - p.z) / distance;
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
  value.x += (x * c - z * s - value.x) * speed;
  value.y += (-s * x - c * z - value.y) * speed;
}

export function glass(renderer, scene, eye, g) {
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
    salt: { value: new T.Vector3() },
  };
  const material = new T.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D image;
      uniform vec2 scale;
      uniform vec3 salt;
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
        if (salt.z > .006) {
          float edge = max(abs(centre.x), abs(centre.y));
          float side = smoothstep(-.45, .96, dot(centre, salt.xy));
          float ray = smoothstep(.76,.996, edge) * side;
          vec2 cut = abs(fract(uv * scale * vec2(.024,.018) + centre.yx * 5.) - .5);
          float chip = smoothstep(.32,.49,max(cut.x,cut.y));
          vec3 cold = vec3(.062,.49,.68);
          light += cold * (ray * (.28 + chip * .27) + edge * side * .057) * salt.z;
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
      if (sea) glance(g, u.salt.value, dt);
      renderer.info.reset();
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
      renderer.setRenderTarget(null);
      renderer.render(screen, camera);
    },
    dispose() { target.dispose(); plane.dispose(); material.dispose(); },
  };
}
