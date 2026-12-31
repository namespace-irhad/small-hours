import * as T from "three";
import { print } from "./print.js";

// A strip of submerged facades. Windows are separate lights in the sheet of
// water. All geometry between the thief and the tide still occludes them.
function drowned() {
  return print(2048, 512, ({ g, paper, roll, line, circle }) => {
    paper("#000000");
    function house(x, y, width, height, leaned) {
      g.save();
      g.translate(x, y);
      g.rotate(leaned);
      g.fillStyle = "#100000";
      g.fillRect(-width / 2, 0, width, height);
      g.beginPath();
      g.moveTo(-width * .54, 1);
      g.lineTo(-width * .23, -42);
      g.lineTo(width * .21, -46);
      g.lineTo(width * .54, 2);
      g.fill();
      g.fillRect(-width * .33, -58, 14, 53);
      for (let j = 0; j < 3; j++) {
        const n = width > 100 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const u = -width * .5 + width * (i + .5) / n, v = j * 82 + 46;
          if (roll() < .42) continue;
          windowPane(u, v, .79 + .29 * roll(), true);
        }
      }
      g.restore();
    }
    function windowPane(x, y, scale, dim = false) {
      g.save();
      g.translate(x, y);
      g.scale(scale, scale);
      const glow = g.createRadialGradient(0, 0, 7, 0, 0, 56);
      glow.addColorStop(0, dim ? "#a45d2f" : "#e07536");
      glow.addColorStop(.4, dim ? "#4a21116e" : "#82411295");
      glow.addColorStop(1, "#120b0000");
      g.fillStyle = glow;
      g.fillRect(-56, -56, 112, 112);
      g.fillStyle = "#0b0300";
      g.fillRect(-22, -32, 44, 64);
      for (let i = -1; i < 1; i++) for (let j = -1; j < 1; j++) {
        g.fillStyle = roll() < .13 ? "#973912" : dim ? "#ee9944" : "#ffd38b";
        g.fillRect(i * 18 + 1, j * 27 + 2, 16, 24);
        g.fillStyle = "#6c290998";
        g.fillRect(i * 18 + 1, j * 27 + 2, 4, 25);
      }
      line([-23, 33, 22, 33], "#2f160f", 6);
      for (let j = 0; j < 6; j++) {
        const u = roll() * 38 - 19, z = 37 + 51 * roll();
        line([u, z, u + 1.8, z + 2 + roll() * 7], "#c1632236", 3);
      }
      g.restore();
    }
    for (let i = 0; i < 17; i++) {
      const w = 87 + 67 * roll(), h = 93 + roll() * 199;
      house(i * 132 + roll() * 81, 411 - h * .68 + roll() * 48, w, h, (roll() - .45) * .66);
    }
    for (const [x, y, a, s] of [[269, 201, -.34, 1.2], [552, 274, .25, .95], [741, 174, .18, 1.18],
      [910, 251, -.3, 1.13], [1084, 192, .29, 1.37], [1282, 274, -.25, .98],
      [1502, 247, -.06, 1.04], [1780, 203, .52, 1.2]]) {
      g.save();
      g.translate(x, y); g.rotate(a);
      windowPane(0, 0, s);
      g.restore();
    }
  }, 213, 0);
}

export function tide(k, root, g) {
  const texture = k.own(drowned());
  const material = k.own(new T.ShaderMaterial({
    uniforms: {
      houses: { value: texture }, pits: { value: k.map }, t: { value: 0 },
      shift: { value: 0 }, sun: { value: 0 },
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
      float water(vec2 p) {
        vec4 s = texture2D(pits, p);
        return .68 * s.r + .32 * s.g;
      }
      void main(){
        vec2 pos = world.xy;
        float x = pos.x, y = pos.y;
        vec2 v = vec2(x, y) * .1;
        vec2 flow = vec2(.0022 * t, .0061 * t);
        float broad = water(vec2(.75, .4) * v + flow);
        float lip = 5.59 + .48 * sin(x * .57 - t * .13)
                  + .21 * sin(x * 1.36 + t * .11) + .42 * (broad - .5);
        float ragged = water(v * vec2(1.65, .67) + flow * .4);
        lip += .31 * (ragged - .44) + .12 * sin(x * 7. + t * .72);
        float depth = lip - y + .68 * shift;
        if (depth < 0.) discard;
        float h = clamp(1. - depth / 5.7, 0., 1.);
        vec2 bent = v + vec2(.02, -.012) * (broad - .48);
        vec2 current = bent * vec2(.88, .29) + flow;
        vec4 streaks = texture2D(pits, current);
        vec4 facets = texture2D(pits, bent * vec2(.83, 1.43) - flow * .52);
        float spray = texture2D(pits, v * 1.81 - flow).b;
        float w = .67 * streaks.r + .23 * streaks.g + .1 * facets.g;
        vec2 uv = (pos + vec2(16., .8)) / vec2(32., 8.);
        uv += vec2(cameraPosition.x, cameraPosition.y) * vec2(.008, .006);
        uv += .017 * (streaks.rg - .5) + .009 * (facets.rg - .5);
        uv.y += .021 * shift;
        vec3 pane = texture2D(houses, uv).rgb;
        vec3 halo = textureLod(houses, uv, 3.4).rgb;
        float shaft = smoothstep(.43, .81, w + h * .17);
        float crest = 1. - smoothstep(.015, .79, depth);
        float froth = 1. - smoothstep(.015, .87, depth + .56 * (.6 - ragged) - .42 * facets.g);
        float lipLight = exp(-max(0., depth) * 5.4);
        vec3 deep = vec3(.008,.05,.092);
        vec3 c = mix(deep, vec3(.024,.245,.303), smoothstep(.08,.96,h));
        c *= .45 + .64 * w + .36 * facets.r;
        c += (.041 + shaft * .78) * (.052 + .63 * h * h) * vec3(.091,.39,.46);
        c += vec3(.014,.145,.171) * smoothstep(.58,.9,facets.r) * streaks.g;
        float lace = 1. - smoothstep(.018, .077, abs((facets.r + .24 * streaks.g) - .53));
        c += vec3(.15,.44,.51) * lace * pow(shaft, 3.) * h * .64;
        c *= 1. - .48 * (1. - smoothstep(0., .016, pane.r - pane.b)) * (1. - h);
        c += mix(vec3(.004,.044,.067), vec3(.17,.46,.62), facets.g) * (1. - smoothstep(0., .86, y));
        c += pane * vec3(2.15, 1.85, 1.72) * (1. - crest) * (.78 + .31 * w);
        c += halo * vec3(.38, .43, .51);
        c += vec3(.39,.75,.84) * (lipLight * 1.65 + froth * (.49 + .62 * spray));
        c += vec3(.74, .49, .29) * sun * (.11 + .52 * h);
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  const sheet = k.mesh(root, new T.PlaneGeometry(32, 8), material, -.12, 3.2, -9.45, false);
  sheet.rotation.y = .065;
  return () => {
    material.uniforms.t.value = g.night.clock;
    material.uniforms.shift.value = g.changed ? Math.min(1, (g.tick - g.changedAt) / 245) : 0;
    material.uniforms.sun.value = g.night.day;
  };
}
