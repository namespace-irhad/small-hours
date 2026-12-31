// Read deformed geometry through Three's CPU skinning path, including blend
// weights and corrective bones. Build the sample sets in the bind pose.
import { Matrix4, Vector3 } from "three";

const flat = () => 0;
export function feetReader(root, names, leg, dense = false) {
  const soles = [new Map(), new Map()];
  root.updateMatrixWorld(true);
  const p = new Vector3();
  for (const name of names) {
    const mesh = root.getObjectByName(name);
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
      if (p.y >= leg * 0.065) continue;
      // The lowest bind vertex of each sole cell. The slower dense option
      // includes all low skin vertices and is used for the final spot checks.
      const key = dense ? name + i : [name, Math.floor(p.x / (0.014 * leg)), Math.floor(p.z / (0.012 * leg))].join("/");
      const side = soles[p.x > 0 ? 1 : 0];
      if ((side.get(key)?.height ?? Infinity) > p.y) side.set(key, {
        mesh, i, height: p.y, point: new Vector3(), anchor: new Vector3(), contact: false,
        bearing: false, pin: new Vector3(),
      });
    }
  }

  const feet = soles.map(s => [...s.values()]);
  if (feet.some(s => !s.length)) throw Error("No vertices for sole");
  return (side, planted, floor = flat) => {
    const rows = feet[side];
    let low = Infinity, bottom = null;
    for (const row of rows) {
      const q = row.mesh.getVertexPosition(row.i, row.point).applyMatrix4(row.mesh.matrixWorld);
      const y = floor(q.x, q.z, q.y);
      const gap = row.gap = y == null ? Infinity : q.y - y;
      if (gap < low) {
        bottom = q;
        low = gap;
      }
    }
    // Track the same patch of material through its continuous support. Sole
    // roll can transfer the contact from heel to ball. Moving the anatomical
    // ankle during that roll is not itself slip.
    let slip = 0, contacts = 0, bearingSlip = 0, bearingCount = 0;
    for (const row of rows) {
      const contact = planted && row.gap < 0.012 * leg && row.gap <= low + 0.002 * leg;
      if (contact) {
        if (!row.contact) row.anchor.copy(row.point);
        contacts++;
        slip = Math.max(slip, Math.hypot(row.point.x - row.anchor.x, row.point.z - row.anchor.z));
      }
      row.contact = contact;
      const bearing = contact && row.gap <= low + 0.0004 * leg;
      if (bearing) {
        if (!row.bearing) row.pin.copy(row.point);
        bearingCount++;
        bearingSlip = Math.max(bearingSlip, Math.hypot(row.point.x - row.pin.x, row.point.z - row.pin.z));
      }
      row.bearing = bearing;
    }
    return {
      slip: contacts ? slip / leg : null, gap: bottom ? low / leg : null,
      contacts, point: bottom, vertices: rows.length, rows,
      bearingSlip: bearingCount ? bearingSlip / leg : null,
    };
  };
}

// Region of a skinned mesh affected by a set of named bones. The returned
// triangle indices refer to the compact point array, not to the original GLB.
export function patch(mesh, match) {
  const { skinIndex: index, skinWeight: weight } = mesh.geometry.attributes;
  const selected = new Uint8Array(index.count);
  const include = mesh.skeleton.bones.map(b => match(b.name));
  for (let i = 0; i < index.count; i++) {
    for (let j = 0; j < 4; j++) {
      if (include[index.getComponent(i, j)] && weight.getComponent(i, j) > 0.1) selected[i] = 1;
    }
  }
  const source = mesh.geometry.index.array;
  const points = [], originals = new Map(), triangles = [];
  const id = i => {
    if (!originals.has(i)) {
      originals.set(i, points.length);
      points.push(new Vector3());
    }
    return originals.get(i);
  };
  for (let i = 0; i < source.length; i += 3) {
    const a = source[i], b = source[i + 1], c = source[i + 2];
    if (selected[a] || selected[b] || selected[c]) triangles.push(id(a), id(b), id(c));
  }
  if (!points.length) throw Error("Empty skin patch");
  const local = new Matrix4();
  return {
    triangles, points,
    read(toLocal) {
      if (toLocal) local.multiplyMatrices(toLocal, mesh.matrixWorld);
      else local.copy(mesh.matrixWorld);
      for (const [i, j] of originals) mesh.getVertexPosition(i, points[j]).applyMatrix4(local);
      return this;
    },
  };
}

// Intersect the vertical line through x,z with a patch. Keep both sides of
// every hit, so an open hand and a shaft embedded in the skin read differently.
export function sections({ points, triangles }, x, z) {
  const hits = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const a = points[triangles[i]], b = points[triangles[i + 1]], c = points[triangles[i + 2]];
    if (x < Math.min(a.x, b.x, c.x) || x > Math.max(a.x, b.x, c.x)) continue;
    if (z < Math.min(a.z, b.z, c.z) || z > Math.max(a.z, b.z, c.z)) continue;
    const dx = x - a.x, dz = z - a.z;
    const bx = b.x - a.x, bz = b.z - a.z, cx = c.x - a.x, cz = c.z - a.z;
    const det = bx * cz - cx * bz;
    if (Math.abs(det) < 1e-14) continue;
    const u = (dx * cz - cx * dz) / det, v = (bx * dz - dx * bz) / det;
    if (u >= 0 && v >= 0 && u + v <= 1) {
      hits.push({ y: a.y + u * (b.y - a.y) + v * (c.y - a.y), up: det < 0 });
    }
  }
  return hits.sort((a, b) => a.y - b.y);
}

export function wireReader(root) {
  const hand = patch(root.getObjectByName("limbs"), b => /^(hand|f\d\d)_L$/.test(b));
  const inverse = new Matrix4();
  // Position of the gently curved upper 36 mm of wire in the lantern's
  // frame, surveyed from the ring vertices. Cross-section radius 1.55 mm.
  const wire = [
    [-18, -0.43, 0.30], [-12, 0.12, 0.59], [-6, 0.25, 0.73],
    [0, 0.25, 0.64], [6, 0.29, 0.48], [12, 0.12, 0.18], [18, -0.63, -0.16],
  ];
  return lamp => {
    hand.read(inverse.copy(lamp.matrixWorld).invert());
    let min = Infinity, cover = 0, embedded = 0;
    const samples = [];
    for (const [x, y, z] of wire) {
      const hits = sections(hand, x / 1000, z / 1000);
      // Last upward-facing surface beneath the wire, including a partial
      // sink of up to one wire diameter. Check a deeper crossing separately.
      let beneath = null;
      for (const h of hits) {
        if (h.up && h.y * 1000 <= y + 1.55) beneath = h.y;
      }
      const top = hits.find(h => h.y * 1000 >= y);
      if (top?.up) embedded++;
      const gap = beneath == null ? null : y - 1.55 - 1000 * beneath;
      if (gap != null) {
        min = Math.min(min, gap);
        if (gap < 4 && gap > -2) cover++;
      }
      samples.push(gap);
    }
    return { gap: Number.isFinite(min) ? min : null, embedded, cover, samples };
  };
}
