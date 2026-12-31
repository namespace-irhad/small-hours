// In this scrap of mirror the water is still level. The crack displaces
// the two banks. Tilt changes the angle at which the little sun is visible.
// Nothing here reads the rendered scene or the home projection.
import * as T from "three";

export function silvering(k) {
  return k.own(new T.ShaderMaterial({
    uniforms: { pits: { value: k.map } },
    vertexShader: `varying vec2 at;
      varying vec3 sight;
      void main(){
        at = uv;
        vec4 world = modelMatrix * vec4(position, 1.);
        vec3 eye = normalize(cameraPosition - world.xyz);
        sight = normalize(eye * mat3(modelMatrix));
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `varying vec2 at;
      varying vec3 sight;
      uniform sampler2D pits;
      float edge(vec2 p){
        float distance = mix(.001, .012, clamp((-p.y - .014) / .025, 0., 1.));
        distance += .006 * clamp((p.y + .014) / .01, 0., 1.);
        distance -= .010 * clamp((p.y + .004) / .021, 0., 1.);
        distance -= .007 * clamp((p.y - .017) / .016, 0., 1.);
        return p.x - distance;
      }
      void main(){
        vec2 p = at * 13.95;
        float line = edge(at), side = step(0.,line);
        float branch = step(-.004, at.y - .422 * max(at.x - .007,0.)) * side;
        vec2 shift = vec2(.107, -.206) * side + vec2(-.056,.14) * branch;
        vec2 uv = p + shift + vec2(.18,.209) * sight.xz;
        vec2 grain = texture2D(pits, 1.5 * p).rg;
        float freckles = texture2D(pits, 6.8 * p).b;
        float sheen = smoothstep(.4,.67,uv.x - 1.46 * uv.y + .13 * sight.z);
        vec2 sunAt = vec2(.156,.228) + .057 * sight.xz;
        float d = length(uv - sunAt);
        vec3 cloud = vec3(.91,.982,1.02);
        vec3 sky = mix(cloud,vec3(.063,.267,.39),smoothstep(-.03,.57,uv.y));
        sky += vec3(.41,.24,.065) * exp(-d * 7.) + .24 * (grain.r - .5);
        sky += vec3(3.21,1.93,.71) * (1. - smoothstep(.044,.057,d));
        // Sloping ends of the two headlands in the faded drawing.
        float cape = max(-.111 - .59 * uv.x, -.19 + .65 * uv.x) + .055 * (grain.g - .5);
        float hill = smoothstep(.0,.017,cape - uv.y);
        sky = mix(sky,vec3(.018,.057,.099) * (.55 + grain.r),hill);
        float depth = -uv.y;
        vec4 wind = texture2D(pits,uv * vec2(1.27,9.4));
        float point = smoothstep(.54,.771, wind.r + .21 * (grain.r - .5));
        float break_ = exp(-abs(uv.x - sunAt.x + .15 * (wind.g - .5)) * 17.);
        vec3 sea = mix(vec3(.097,.556,.572),vec3(.009,.066,.119),smoothstep(0.,.58,depth));
        sea += vec3(.36,.572,.59) * point + vec3(.147,.196,.127) * (wind.g - .5);
        sea += vec3(1.7,.89,.13) * break_ * (.346 + 1.32 * point);
        vec3 silver = mix(sky,sea,smoothstep(-.004,.007,depth));
        silver += vec3(.34,.64,.67) * (1. - smoothstep(.0,.011,abs(depth)));
        silver *= (.75 + .51 * side - .34 * branch);
        silver += .22 * sheen + vec3(.043,.097,.13) * smoothstep(.16,.78,abs(sight.z));
        silver += .81 * (1. - smoothstep(.0004,.0014,abs(line)));
        float spot = smoothstep(.66,.86,grain.r + .24 * freckles);
        gl_FragColor = vec4(max(vec3(.001),mix(silver,vec3(.067,.104,.104),.41 * spot)),1.);
      }`,
  }));
}
