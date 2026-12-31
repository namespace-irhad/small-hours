// A shallow, brine-filled runnel. The metal underneath is the same iron
// rail as the one at the mouth of the wreck. Its crossed ribs are visible
// through the dark water but the blue inlay only emerges behind the wave.
import * as T from "three";
import { smooth } from "../measure.js";
import { waterline } from "../places/sea.js";
import { waterfront, tideImage, flood } from "./tide.js";
import { dimensions } from "./fixtures.js";

function skin(k, root, b, time, limit) {
  const { x, z, w, d, top } = dimensions(b);
  const m = k.own(new T.ShaderMaterial({
    uniforms: {
      town: { value: waterfront(k) }, pits: { value: k.map }, flood: flood(k), time, limit,
      course: { value: new T.Vector3(...b.flow) },
    },
    vertexShader: `varying vec2 face;
      varying vec3 world;
      void main(){
        face = uv;
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `varying vec2 face;
      varying vec3 world;
      uniform sampler2D town, pits;
      uniform vec3 course;
      uniform float time, limit;
      ${tideImage}
      void main(){
        float way = dot(course.xy, world.xz) + course.z;
        vec2 p = vec2(way, dot(vec2(course.y,-course.x),world.xz));
        vec4 swell = texture2D(pits, p * vec2(.81, 4.) - vec2(.146, .041) * time);
        vec4 fine = texture2D(pits, p * 8.1);
        float ahead = way - limit + (fine.g - .5) * .009 + (swell.b - .5) * .01;
        if (ahead < -.002) discard;
        float lip = abs(dot(face - .5, course.yx));
        float marge = smoothstep(.392,.49,lip);
        float holes = 1. - smoothstep(.023,.094,abs(lip - .29));
        float rib = 1. - smoothstep(.004,.026,abs(fract(way * 5.13) - .5));
        float steel = .6 * holes + .4 * rib;
        float rim = 1. - smoothstep(.009,.017,abs(lip - .456));
        float fall = (.41 + .63 * swell.r) * (.37 + .84 * fine.g);
        float speed = 1. - smoothstep(.0,.4,abs(ahead));
        float fold = .5 + .5 * sin(124. * ahead + 3.21 * swell.r);
        float bubbles = smoothstep(.56,.716,fine.b + .31 * (swell.r - .5));
        float crest = 1. - smoothstep(.003,.063,ahead);
        vec3 ray = normalize(world - cameraPosition);
        ray.y = -ray.y + (swell.g - .5) * (.1 + speed * .25);
        vec2 shore = world.xy + ray.xy * (world.z + 9.45) / max(.12,-ray.z);
        vec2 shoreUV = harbour(shore);
        vec3 lamps = throughDoor(warmWindows(textureLod(town,shoreUV,3.59).rgb),shoreUV,.49);
        float wash = smoothstep(.3,.93,-ray.z) * smoothstep(.01,.083,ray.y)
          * (1. - smoothstep(4.6,6.8,shore.y));
        vec3 shade = mix(vec3(.004,.022,.047),vec3(.03,.118,.163),fall);
        shade += vec3(.087,.113,.14) * (rim + .23 * steel) * fall;
        shade += wash * (.24 + .42 * swell.g) * lamps;
        float flakes = (marge + speed * (.33 + fold)) * bubbles * (.39 + fall);
        shade += vec3(.27,.72,.69) * (flakes + .11 * fold * speed + crest * (.94 + fall));
        gl_FragColor = vec4(shade, 1.);
      }`,
  }));
  // Below a sole impression but above even the bolt heads on this length.
  const plane = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  return k.mesh(root, plane, m, x, top + .00013, z, false);
}

// A pipe inlaid beside the dial and running down the west face. A brass
// elbow turns the corner. The first light and the last drops lead the eye
// over the side of the altar. These are flush with the supporting slab.
function leader(k, parent) {
  const m = k.mat, light = k.bare(0x284250);
  const o = k.group(parent, 0, .326, -1.608);
  const channel = [
    [-.092, 0, 0], [-.159, 0, 0], [-.23, 0, -.027], [-.301, 0, -.08],
    [-.359, 0, -.09], [-.451, 0, -.09], [-.47, -.004, -.09], [-.473, -.037, -.09],
    [-.472, -.115, -.09], [-.472, -.232, -.09], [-.473, -.299, -.09],
  ];
  for (const sign of [-1, 1])
    k.cord(o, m.brass, channel.map(([x, y, z]) => [x, y - .0007, z + sign * .005]), .00242, 54, 6);
  k.cord(o, light, channel, .0024, 54);
  for (const [x, y, z] of [channel[1], channel[4], channel[5]]) {
    k.peg(o, m.copper, x, y + .0003, z, .011, .0024, 12);
    k.peg(o, light, x, y + .0011, z, .006, .0014, 12);
  }
  for (let j = 0; j < 3; j++)
    k.peg(o, m.edge, -.476, -.29, -.09, .012 + .009 * j, .007 - .0017 * j, 12).rotation.z = 1.571;
  return light;
}

export function ebb(k, parent, root, g) {
  const time = { value: 0 }, limit = { value: -1 };
  const lead = leader(k, parent);
  const water = g.level.drum.open ? [] : g.level.pools.map((b) => skin(k, root, b, time, limit));
  return () => {
    time.value = g.night.clock;
    limit.value = waterline(g);
    for (const plane of water) plane.visible = limit.value < 1.95;
    const newWay = smooth(-.26,.01,limit.value) * (1 - smooth(1.8,2.8,limit.value));
    const quiet = g.level.drum.open ? .27 : g.changed ? .58 : .057;
    lead.color.setRGB(.14,.86,.97).multiplyScalar(quiet + 2.4 * newWay);
  };
}
