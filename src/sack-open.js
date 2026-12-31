// His sack held open before him: a real cloth from Blender (models/mouth.py), in the linen of the one at his
// side. The bottom is a piece of its own and comes up as far as the heap begins.
import { BufferAttribute } from "three";
const { min, sqrt } = Math;
const WEAVE = 0.03125 / 0.118; // the linen by the metre, and how the model counts
// Old spills: x, z, how wide, how dark, a ring or not. Metres from the middle.
const STAINS = [[-0.032, 0.046, 0.034, 0.4, 0], [0.058, -0.028, 0.025, 0.3, 1], [0.03, 0.075, 0.018, 0.42, 0], [-0.085, -0.02, 0.022, 0.3, 1], [0.0, -0.06, 0.05, 0.16, 0], [0.1, 0.06, 0.03, 0.34, 0], [-0.07, 0.1, 0.03, 0.3, 0]];
export function linen(mesh, cloth, roomMaterial, fill) {
  const g = mesh.geometry, pos = g.attributes.position, n = pos.count, air = g.attributes.uv1, tone = new Float32Array(n * 4), spot = new Float32Array(n * 3), inner = mesh.name === "bed";
  for (let i = 0; i < n; i++) {
    const kind = air.getY(i), k = 0.2 + 0.95 * min(1, air.getX(i) / 0.8) ** 0.9;
    // Patch, thread and cord are of other stuff.
    const c = kind < 0.1 ? [1, 1, 1] : kind < 0.4 ? [0.42, 0.5, 0.66] : kind < 0.6 ? [1.25, 1.2, 1.1] : kind < 0.9 ? [0.42, 0.36, 0.3] : [0.82, 0.68, 0.46];
    for (let q = 0; q < 3; q++) tone[i * 4 + q] = sqrt(min(2, k * c[q]) / 2); tone[i * 4 + 3] = Math.SQRT1_2;
    // Where the spills are: on the bottom as it lies, on the wall along the cloth.
    spot[i * 3] = inner ? pos.getX(i) : g.attributes.uv.getX(i) * 0.03125 - 0.2; spot[i * 3 + 1] = inner ? pos.getZ(i) : g.attributes.uv.getY(i) * 0.03125 - 0.05; spot[i * 3 + 2] = kind < 0.1 ? 1 : 0;
  }
  g.setAttribute("spot", new BufferAttribute(spot, 3)); g.setAttribute("color", new BufferAttribute(tone, 4)); g.setAttribute("uv1", new BufferAttribute(new Float32Array(n * 2), 2));
  for (let i = 0; i < n; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * WEAVE, g.attributes.uv.getY(i) * WEAVE);
  const m = roomMaterial({ map: cloth.map, shape: cloth.normalMap, fill }), old = m.onBeforeCompile;
  m.normalScale.set(1.3, -1.3);
  // The same greying and the same dirt as on his back, see hands/look.js.
  m.onBeforeCompile = (s) => (old(s), (s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 spot; varying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = spot;")), (s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;").replace("void main() {", "float cloud(vec2 p) { float k = 0., w = .5; for (int i = 0; i < 5; i++) { k += w * noise3(vec3(p, float(i) * 3.7)); p = mat2(.8, .6, -.6, .8) * p * 2.13 + 1.7; w *= .5; } return k / .97; }\nvoid main() {").replace("diffuseColor.rgb *= vColor.rgb;", `
    { float soil = cloud(vSpot.xy * 24. + 3.); diffuseColor.rgb *= mix(1.5, .74, smoothstep(.34, .68, soil)); }
    { float r = cloud(vSpot.xy * 62.), d, e, warm = 0.;
      ${STAINS.map(([x, z, wide, dark, ring]) => `d = distance(vSpot.xy, vec2(${x.toFixed(4)}, ${z.toFixed(4)})) / ${wide.toFixed(4)} + (r - .5) * .9; e = ${ring ? "exp(-pow((d - .9) / .11, 2.)) + .3 * smoothstep(1., .7, d)" : "smoothstep(1.08, .74, d) * .75 + .5 * exp(-pow((d - 1.) / .09, 2.))"}; warm += ${dark.toFixed(2)} * e;`).join("\n      ")}
      warm = min(warm, .72) * vSpot.z; diffuseColor.rgb *= (1. - warm) * vec3(1., 1. - .1 * warm, 1. - .3 * warm) * mix(1., .84 + .3 * r, vSpot.z); }
    diffuseColor.rgb *= vColor.rgb; if (!gl_FrontFacing) diffuseColor.rgb *= .8;`)));
  m.customProgramCacheKey = () => "open-sack";
  mesh.material = m; mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
