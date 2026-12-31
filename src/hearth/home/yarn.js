// One continuous cotton strand, with a gold glint running back towards the
// oldest knot. The thread is made from the traveller's path in metres. It
// sits in the actual world and tests against the walls, floors and furniture.
import * as T from "three";

const sides = 6, visibleKnots = 130, vertices = visibleKnots * sides;
const spool = Array.from({ length: sides }, (_, i) => {
  const angle = Math.PI * 2 * i / sides;
  return [Math.cos(angle), Math.sin(angle)];
});

export function yarn(scene) {
  const geometry = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(3 * vertices), 3);
  const grain = new T.BufferAttribute(new Float32Array(3 * vertices), 3);
  const indices = new T.BufferAttribute(new Uint16Array(6 * vertices), 1);
  geometry.setAttribute("position", pos);
  geometry.setAttribute("twist", grain);
  geometry.setIndex(indices);
  const time = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { time }, side: T.DoubleSide,
    vertexShader: `
      attribute vec3 twist;
      varying vec3 v;
      void main(){
        v = twist;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec3 v;
      void main(){
        float t = v.x + time * .234;
        float a = fract(t/.38) - .35;
        float gleam = 1. - smoothstep(.005, .034, abs(a));
        // A long tail trails each travelling bead. Follow the bright end.
        float sheen = smoothstep(-.045,0.,a) * (1. - smoothstep(0.,.36,a));
        float curl = .83 + .17 * sin(v.x*1001. + v.y*3.4);
        vec3 cotton = mix(vec3(.048,.002,.001),vec3(.183,.008,.002),.5+.5*v.z);
        cotton += vec3(.23,.055,.003)*sheen*sheen;
        gl_FragColor = vec4(mix(cotton,vec3(1.45,.82,.26),gleam)*curl,1.);
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  // The camera's common layer spans all room portals. This unlit strand
  // never casts a shadow and mustn't invalidate Blood's cached shadow maps.
  mesh.name = "The way back";
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  // Orient a ring normal to the path, retaining the preceding cross vector
  // on a vertical climb. No quads bridge a discontinuity such as the jar.
  const across = new T.Vector3(), dir = new T.Vector3(), up = new T.Vector3();
  function spin(path) {
    let count = 0, at = 0;
    across.set(1, 0, 0);
    for (let i = Math.max(0, path.length - visibleKnots); i < path.length; i++) {
      const p = path[i], last = p.cut ? p : path[i - 1] ?? p;
      const next = path[i + 1]?.cut ? p : path[i + 1] ?? p;
      dir.subVectors(next, last).normalize();
      if (dir.x**2 + dir.z**2 > .015) across.set(dir.z, 0, -dir.x).normalize();
      up.crossVectors(dir, across).normalize();
      for (let j = 0; j < sides; ++j) {
        const [s,c] = spool[j], r = .00127;
        const y = p.y + .0026 + r * up.y * c;
        pos.setXYZ(at + j, p.x + r * (across.x*s + up.x*c), y, p.z + r * (across.z*s + up.z*c));
        grain.setXYZ(at + j, p.along, s, up.y * c);
        if (!at || p.cut) continue;
        const a = at + j, b = at + (j + 1) % sides;
        const index = indices.array;
        index[count++] = a;
        index[count++] = b;
        index[count++] = a - sides;
        index[count++] = b;
        index[count++] = b - sides;
        index[count++] = a - sides;
      }
      at += sides;
    }
    pos.needsUpdate = grain.needsUpdate = indices.needsUpdate = true;
    geometry.setDrawRange(0, count);
  }
  let last = -1;
  return {
    show(line, active, dt) {
      time.value += dt;
      mesh.visible = active && line.path.length > 1;
      if (!mesh.visible || last === line.revision) return;
      last = line.revision;
      spin(line.path);
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
