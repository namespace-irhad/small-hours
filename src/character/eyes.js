// The two original eye patches are hollow, with normals facing inwards.
// From the side the iris projected on their inner rear walls vanishes.
// Reuse their vertices for two forward-facing wet caps. Fit the 28-edge
// boundaries of figure.glb without disturbing a vertex on the eyelids.
import { ease } from "./pattern.js";

const { sign } = Math;
export const IRIS = [3.588, 171.786];

function cap(side, edges, output, { position: p, feature, color, uv, affect }) {
  const next = new Map(), core = [];
  for (const [a, links] of edges) {
    if (sign(p.getX(a)) !== side) continue;
    const b = links.find(j => !edges.get(j).includes(a));
    if (b === undefined) core.push(a);
    else next.set(a, b);
  }
  const start = next.keys().next().value;
  if (start === undefined) throw Error("Expected an open eye patch");
  const seam = [start];
  while (next.get(seam.at(-1)) !== start) {
    const i = next.get(seam.at(-1));
    if (i === undefined || seam.length >= next.size) throw Error("Broken eye patch");
    seam.push(i);
  }
  const m = seam.length, n = Math.floor((core.length - 1) / m);
  if (n < 1 || next.size !== m) throw Error("Check eye patch topology");
  const cx = IRIS[0] * side, cy = IRIS[1], cz = -2.004;
  // Sink the edge under the real lid. Leave the pupil on the globe
  // during the blink. The skin draws over it from above and below.
  const boundary = seam.map(i => [
    1.078 * (p.getX(i) * 1000 - cx), 1.168 * (p.getY(i) * 1000 - cy),
    p.getZ(i) * 1000 + .073,
  ]);
  function put(i, dx, dy, z) {
    const x = cx + dx, y = cy + dy;
    p.setXYZ(i, .001 * x, .001 * y, .001 * z);
    uv.setXY(i, (x + 12) / 24, (186 - y) / 32);
    color.setXYZ(i, .971, .97, .967);
    feature.setXYZW(i, 1, 1, 0, 0);
    affect.setXYZ(i, 0, 0, 0);
    return i;
  }
  let outer = seam;
  for (let ring = 0; ring <= n; ring++) {
    const t = 1 - ring / (n + 1);
    const inner = boundary.map(([x, y, z], i) => {
      const dx = x * t, dy = y * t;
      const surface = cz + .218 * (dx * dx + dy * dy) + .084 * side * dx;
      return put(ring === 0 ? seam[i] : core.pop(), dx, dy,
        surface + (z - surface) * ease(t, .645, 1));
    });
    if (ring) for (let j = 0; j < m; j++) {
      const k = (j + 1) % m;
      output.push(outer[j], outer[k], inner[j], inner[j], outer[k], inner[k]);
    }
    outer = inner;
  }
  const centre = put(core.pop(), 0, 0, cz);
  for (let j = 0; j < m; j++) output.push(outer[j], outer[(j + 1) % m], centre);
  // Keep spare vertices on the skull for bounds and offline indexing.
  for (const i of core) put(i, 0, 0, cz);
}

export function eyes(g) {
  const { index, attributes } = g;
  const rest = [], edges = new Map();
  for (let i = 0; i < index.count; i += 3) {
    if (attributes.feature.getX(index.getX(i)) < .5) {
      rest.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
      continue;
    }
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j), b = index.getX(i + (j + 1) % 3);
      if (!edges.has(a)) edges.set(a, []);
      edges.get(a).push(b);
    }
  }
  cap(-1, edges, rest, attributes);
  cap(1, edges, rest, attributes);
  g.setIndex(rest);
}
