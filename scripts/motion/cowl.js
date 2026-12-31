// Relative edge length along the original knitted collar. Restrict
// the comparison to meaningful edges in the bend between the chest
// and the skull. A seam split or a tiny triangle can otherwise swamp
// the signal. The material and visibility of the head are irrelevant.
import { Vector3 } from "three";

export function cowlReader(figure) {
  const mesh = figure.object.getObjectByName("headcloth");
  const { index, attributes } = mesh.geometry;
  const count = attributes.position.count;
  const points = Array.from({ length: count }, (_, i) =>
    new Vector3().fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.bindMatrix));
  const used = new Set(), seen = new Set(), edges = [];
  for (let i = 0; i < index.count; i += 3) {
    for (let k = 0; k < 3; ++k) {
      const a = index.getX(i + k), b = index.getX(i + (k + 1) % 3);
      const key = Math.min(a, b) * count + Math.max(a, b);
      if (seen.has(key)) continue;
      seen.add(key);
      const x = points[a], y = points[b];
      if (Math.min(x.y, y.y) < 0.136 || Math.max(x.y, y.y) > 0.173) continue;
      const rest = x.distanceTo(y);
      if (rest < 0.001) continue;
      edges.push({ a, b, rest });
      used.add(a);
      used.add(b);
    }
  }
  if (!edges.length) throw Error("No collar edges");
  const ratios = new Float32Array(edges.length);
  return (m, frame) => {
    if (frame % 6 !== 1) return;
    for (const j of used) mesh.getVertexPosition(j, points[j]).applyMatrix4(mesh.matrixWorld);
    let n = 0;
    for (const { a, b, rest } of edges) ratios[n++] = points[a].distanceTo(points[b]) / rest;
    ratios.sort();
    m.row("cowlP98", ratios[Math.floor((n - 1) * 0.98)]);
    m.row("cowlPeak", ratios[n - 1]);
  };
}
