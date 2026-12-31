// Look *through* the impression, a few millimetres under the brass. The
// two presses have taken different parts of the same place. One still has
// the waves but a hole the size of the sun. The other has light on dry salt.
// The figures in the old drawing belong to the projection back in the den.
import * as T from "three";
import { RATE, smooth } from "../measure.js";

const fragment = `
  varying vec2 at;
  varying vec3 eye;
  uniform sampler2D pits;
  uniform float sea, sun, time, aperture, afterglow;

  float strip(float v, float w) {
    float aa = max(.004, fwidth(v) * .58);
    return 1. - smoothstep(w - aa, w + aa, abs(v));
  }
  float disc(vec2 p, float r) {
    float x = length(p);
    return 1. - smoothstep(r - .006, r + max(.006, fwidth(x)), x);
  }
  vec3 headland(vec2 p, vec3 far, vec3 rock) {
    vec4 dust = texture2D(pits, p * vec2(.387,.653));
    float west = -.071 - (p.x + .116) * .362;
    float east = -.116 + (p.x - .409) * .64;
    float rim = max(west, east) + .102 * (dust.r - .5) + .041 * (dust.g - .5);
    float line = smoothstep(-.016,.01,rim - p.y) * smoothstep(-.063,-.041,p.y);
    // A notch in the left headland, and the narrow light beyond the bay.
    line *= 1. - .91 * (1. - smoothstep(.022,.071,abs(p.x + .52))) *
      smoothstep(.033,.189, p.y);
    vec2 d = p - vec2(.674,.244);
    float wall = strip(d.x + .038 * d.y, .029 - .069 * d.y) * step(-.173,d.y) * step(d.y,0.);
    float pool = disc(d,.041);
    float top = step(abs(d.x),.057 - .74 * abs(d.y - .022)) * step(.022,d.y);
    float body = max(wall,top);
    vec3 near = mix(far,rock * (.62 + .77 * dust.r), max(line,body));
    near += vec3(2.3,1.2,.49) * (pool + .9 * exp(-22. * length(d)));
    return near;
  }
  vec3 bay(vec2 p, vec2 turn) {
    // Moving his head shifts the distant headlands less than the pegs.
    vec2 far = p - .082 * turn;
    vec2 world = p - .142 * turn;
    vec2 back = p - .034 * turn;
    vec4 wood = texture2D(pits, vec2(1.6,.446) * back);
    vec4 skygrain = texture2D(pits, world * vec2(.281,1.32) + vec2(time * .003,0.));
    vec3 blue = vec3(.029,.207,.304), fire = vec3(1.39,.452,.108);
    vec3 deep = mix(blue,vec3(.033,.17,.213), sun);
    vec3 rock = mix(vec3(.012,.051,.069),vec3(.047,.032,.041),sun);
    vec3 dust = mix(vec3(.46,1.01,1.24), vec3(2.21,1.063,.441), sun);
    vec3 sky = mix(dust,deep,smoothstep(-.05,.873,far.y + .184 * (skygrain.r - .5)));
    sky += skygrain.g * skygrain.r * .125;
    vec2 light = far - vec2(.294,.294);
    float r = length(light);
    float curve = atan(light.y, light.x);
    float ray = step(.14,r) * (1. - smoothstep(.18,.36,r)) * pow(max(0.,cos(curve * 25.)),4.);
    sky += mix(vec3(.2,.65,.83), vec3(1.91,.56,.132),sun) * (.83 * exp(-r * 5.6) + .51 * ray);
    sky = mix(sky,mix(vec3(.006,.032,.046),vec3(6.22,4.88,1.78),sun),disc(light,.116));
    sky += strip(r - .127, .0096) * mix(vec3(.71,1.43,1.55), fire, sun);
    sky = headland(world,sky,rock);

    vec2 shore = p - .201 * turn;
    vec4 sand = texture2D(pits, shore * vec2(1.,3.73));
    vec2 waves = vec2(shore.x * .71, shore.y * 6.9 + .11 * sand.g);
    vec4 wind = texture2D(pits,waves + vec2(time * .029, time * .104));
    float drift = .16 * (wind.g - .5);
    float band = exp(-abs(shore.x - .294 + drift) * 10.);
    float spume = smoothstep(.47,.79,wind.r + .14 * wind.g);
    vec3 water = mix(vec3(.089,.559,.576),blue,smoothstep(.031,.846,-shore.y));
    water *= .47 + wind.g;
    water += (1. - sun) * vec3(.22,.51,.57) * spume;
    water += band * sun * (.451 + spume * 2.38) * mix(vec3(1.),fire,.62);
    water += (1. - sun) * vec3(.166,.39,.493) * band * spume;
    // In the warm die only a dry, cracked impression of the water remains.
    float fissure = strip(sand.r - .558,.0087) * smoothstep(.41,.63,sand.g);
    vec3 flats = vec3(.689,.289,.112) * (.22 + sand.r + .32 * sand.g) * (1. - .72 * fissure);
    flats += band * sand.g * fire * .6;
    vec3 floor_ = mix(flats,water,sea);
    float line = shore.y + .062 + .014 * (sand.g - .5);
    vec3 c = mix(floor_, sky, smoothstep(-.012,.012,line));
    c += strip(line,.006) * dust * .58;
    // Two rope cleats on the edge of the landing. The low, east post
    // is empty but for one little loop, exactly the red of the smaller coat.
    vec2 s = back + vec2(.021,.645);
    vec3 pier = rock * (.91 + .66 * wood.g);
    float sill = .041 * wood.r - .018 * s.x;
    c = mix(c,pier, 1. - smoothstep(sill,sill+.011,s.y));
    c += .21 * strip(s.y - sill,.006) * dust;
    vec2 nail = s - vec2(s.x < 0. ? -.314 : .209,0.);
    float h = s.x < 0. ? .391 : .262;
    nail.x += .025 * nail.y;
    float base = strip(nail.x,.037) * step(.0,nail.y) * step(nail.y,h);
    c = mix(c,pier,max(base,disc(nail - vec2(0.,h),.064)));
    c += strip(nail.x + .038,.0061) * base * dust * .58;
    if (s.x > 0.) {
      float loose = .138 - nail.y;
      float w = .027 * sin(loose * 43. + .42 * sin(1.7 * time)) + .07;
      float point = .183 - abs(nail.x + w);
      float end_ = strip(nail.x + w,.024) * step(0.,loose) * smoothstep(.04,.09,point - loose);
      float knot = strip(nail.y - h + .098 - .13 * nail.x,.028) * strip(nail.x,.066);
      c = mix(c,vec3(1.42,.087,.022),max(knot,end_));
    }
    return c;
  }
  void main() {
    // Six blades retreat into the milled edge of the dial. A tiny bevel
    // catches the light from the opening, well before the last blade moves.
    float r = length(at), theta = atan(at.y,at.x);
    float tooth = cos(6. * theta + 2.73 * r - aperture);
    float edge = aperture * (.982 + .018 * tooth) - r;
    if (edge < 0.) discard;
    vec2 sight = eye.xy / max(.29,eye.z);
    vec2 turn = clamp(sight,vec2(-1.3),vec2(1.3));
    vec4 tarnish = texture2D(pits,at * 1.95);
    vec2 p = at * (.974 + .071 * r * r) + .016 * (tarnish.rg - .5);
    vec3 picture = bay(p,turn);
    float seam = .024 + .044 * abs(tooth);
    float lip = 1. - smoothstep(seam - .006,seam + .006,edge);
    float grain = .26 + .69 * tarnish.g + .92 * smoothstep(.85,1.,tooth);
    float side = max(0.,1. - .89 * r * (1. + .28 * turn.y));
    vec3 shade = picture * (1.29 + afterglow * .616) * (.49 + .51 * side);
    shade += .23 * smoothstep(.54,.91,abs(sight.y)) * tarnish.r;
    shade = mix(shade,vec3(.94,.487,.156) * grain,lip);
    shade += vec3(1.3,.791,.334) * strip(edge - seam,.008) * (.65 + tarnish.g);
    gl_FragColor = vec4(shade,1.);
  }`;

export function impression(k, parent, g, saved, other) {
  const at = g.level.pickups[0];
  const data = {
    sea: { value: +(k.sea || other) }, sun: { value: +(!k.sea || other) },
    pits: { value: k.map }, aperture: { value: 0 }, time: { value: 0 }, afterglow: { value: 0 },
  };
  const material = k.own(new T.ShaderMaterial({
    uniforms: data,
    vertexShader: `varying vec2 at;
      varying vec3 eye;
      void main() {
        vec4 w = modelMatrix * vec4(position,1.);
        at = uv * 2. - 1.;
        eye = normalize((cameraPosition - w.xyz) * mat3(modelMatrix));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: fragment,
  }));
  const lens = k.mesh(parent, new T.CircleGeometry(k.sea ? .057 : .053, 64), material,
    at.x, at.y + .00058, at.z, false);
  lens.rotation.set(-Math.PI / 2, k.sea ? 0 : -Math.PI / 2, 0, "YXZ");
  lens.visible = false;
  return () => {
    const age = (g.tick - g.changedAt) / RATE;
    data.aperture.value = saved ? 1 : g.changed ? smooth(.012,.663,age) : 0;
    data.afterglow.value = saved ? 0 : 1 - smooth(.82,4.6,age);
    data.time.value = g.night.clock;
    lens.visible = data.aperture.value > .008;
  };
}
