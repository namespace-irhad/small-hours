// A single cloth surface for the visible pass, shadows and motion vectors.
// The pattern pieces keep separate editing coordinates. The actual vertex
// buffers share a moving origin on the tie. This lets the temporal pass see
// the translation of the load instead of treating it like a fixed wall.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, Sphere, Vector3 } from "three";
import { NECK, U } from "./pattern.js";

const channels = { position: 3, normal: 3, color: 3, uv: 2 };

export function sackBatch() {
  const pieces = [];
  function part(count, name) {
    const g = new BufferGeometry();
    for (const [key, size] of Object.entries(channels)) {
      g.setAttribute(key, new BufferAttribute(new Float32Array(size * count), size));
    }
    const { position: p, normal: n, color: c, uv } = g.attributes;
    c.array.fill(1);
    const panel = { g, p, n, c, uv, name, visible: true };
    pieces.push(panel);
    return panel;
  }

  function make(cloth, object) {
    // Order the hidden lining last so the draw touches none of its faces
    // while the mouth is tied shut. Keep index ranges for the fitting tools.
    const last = pieces.at(-1);
    if (last.name !== "lining") throw Error("Cut the lining last");
    const count = pieces.reduce((n, panel) => n + panel.p.count, 0);
    const size = pieces.reduce((n, panel) => n + panel.g.index.count, 0);
    const g = new BufferGeometry(), index = new Uint16Array(size);
    g.setIndex(new BufferAttribute(index, 1));
    for (const [key, dim] of Object.entries(channels)) {
      const a = new BufferAttribute(new Float32Array(dim * count), dim);
      if (key !== "uv") a.setUsage(DynamicDrawUsage);
      g.setAttribute(key, a);
    }
    const { position, normal, color, uv } = g.attributes;
    const cuts = g.userData.pattern = {};
    let first = 0, base = 0, strap;
    for (const panel of pieces) {
      const { name, g: source } = panel;
      const before = first;
      for (const i of source.index.array) index[first++] = base + i;
      cuts[name in cuts ? name + "-2" : name] = {
        start: base, count: panel.p.count, first: before, length: first - before,
      };
      uv.array.set(panel.uv.array, base * 2);
      color.array.set(panel.c.array, base * 3);
      panel.offset = base * 3;
      if (name === "strap") strap = panel;
      base += panel.p.count;
    }
    g.boundingSphere = new Sphere(new Vector3(), .255);
    const mesh = new Mesh(g, cloth);
    mesh.name = "sack";
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.moves = mesh.userData.sack = true;
    object.add(mesh);
    const centre = mesh.position;
    function upload(panel) {
      const src = panel.p.array, dst = position.array, offset = panel.offset;
      for (let i = 0; i < src.length; i += 3) {
        dst[offset + i] = src[i] - centre.x;
        dst[offset + i + 1] = src[i + 1] - centre.y;
        dst[offset + i + 2] = src[i + 2] - centre.z;
      }
      normal.array.set(panel.n.array, offset);
      if (panel.c.version !== panel.applied) {
        color.array.set(panel.c.array, offset);
        panel.applied = panel.c.version;
        color.needsUpdate = true;
      }
    }
    function publish(at) {
      let x = 0, y = 0, z = 0;
      for (let i = 0; i < U; i += 4) {
        const k = 3 * (NECK * U + i);
        x += at[k];
        y += at[k + 1];
        z += at[k + 2];
      }
      centre.set(x, y, z).multiplyScalar(4 / U);
      for (const panel of pieces) if (panel.visible) upload(panel);
      g.setDrawRange(0, last.visible ? size : cuts.lining.first);
      position.needsUpdate = normal.needsUpdate = true;
    }
    function shoulder() {
      upload(strap);
      position.needsUpdate = normal.needsUpdate = true;
    }
    return { publish, shoulder };
  }
  return { part, make };
}
