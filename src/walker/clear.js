// How much room he has beside and before him: he draws in his elbow and the hand with the
// lantern before a door post or a wall, not when he is already in it.
// What the plan of the house does not know: frames that stand out of the wall, and the coats on the pegs.
const box = (x, y, z) => ({ min: [x[0], y[0], z[0]], max: [x[1], y[1], z[1]] });
export const PROUD = [[1, 1.8, -2.335, -2.1], [2.2, 2.9, -3.92, -3.665], [-1.6, -0.8, -3.92, -3.665]].flatMap(([a, b, x0, x1]) => [box([x0, x1], [0, 2.2], [a - 0.1, a]), box([x0, x1], [0, 2.2], [b, b + 0.1])]).concat(box([-3.7, -3.55], [0.5, 1.74], [1.1, 2.1]), box([-3.7, -3.55], [0.4, 1.74], [-0.6, -0.04]),
  // The leaf of the kitchen door, open into the hall by 48 degrees, as a row of small blocks.
  Array.from({ length: 9 }, (_, i) => { const u = 0.04 + i * 0.0875, x = -2.3 - 0.743 * u, z = 1.8 - 0.669 * u; return box([x - 0.045, x + 0.045], [0, 2.1], [z - 0.045, z + 0.045]); }));

const BACK = -0.22, AHEAD = 0.5, SLOPE = 0.7; // full weight between these two, beyond them a thing counts less and less
export function makeRoom(solids) {
  const all = [...solids, ...(solids.length ? PROUD : [])].filter((o) => o.max[1] > 0.12 && o.min[1] < 1.7 && !/^(narrow|beam|embers)/.test(o.name ?? ""));
  const nearby = [];
  let lastX = Infinity, lastZ = Infinity;
  // The actor can turn in a doorway. Retain the jamb behind his elbow.
  function follow(x, z) {
    if (Math.abs(x - lastX) < 0.17 && Math.abs(z - lastZ) < 0.17) return;
    nearby.length = 0;
    lastX = x;
    lastZ = z;
    for (const o of all) {
      if (o.min[0] < x + 1.5 && o.max[0] > x - 1.5 && o.min[2] < z + 1.5 && o.max[2] > z - 1.5) nearby.push(o);
    }
  }
  // Signed clearance to the expanded box faces. Conservative at corners.
  function gap(p, radius) {
    let depth = 0;
    for (const o of nearby) {
      const d = Math.max(o.min[0] - p.x, p.x - o.max[0], o.min[2] - p.z, p.z - o.max[2]);
      if (d < radius - depth) depth = Math.max(depth, radius - Math.max(d, o.min[1] - p.y, p.y - o.max[1]));
    }
    return depth;
  }
  // Horizontal sweep of an object of radius r. A point pushed out of a thin
  // door can emerge on its far side. Stop instead at its first face.
  function sweep(x, z, dx, dz, distance, r, y0, y1) {
    const ix = 1 / (dx || 1e-12), iz = 1 / (dz || 1e-12);
    for (const o of nearby) {
      if (o.min[1] > y1 || o.max[1] < y0) continue;
      const x0 = (o.min[0] - r - x) * ix, x1 = (o.max[0] + r - x) * ix;
      if (Math.min(x0, x1) >= distance || Math.max(x0, x1) < 0) continue;
      const z0 = (o.min[2] - r - z) * iz, z1 = (o.max[2] + r - z) * iz;
      const near = Math.max(Math.min(x0, x1), Math.min(z0, z1));
      const far = Math.min(Math.max(x0, x1), Math.max(z0, z1));
      if (far >= near && near > 0) distance = Math.min(distance, near);
    }
    return distance;
  }
  // Nudge a vertical capsule around the *rounded* corner of a door.
  // Choosing just the nearer of two faces there can jump between axes.
  function slide(p, r, y0, y1) {
    for (const o of nearby) {
      const x = p.x - Math.max(o.min[0], Math.min(p.x, o.max[0]));
      const z = p.z - Math.max(o.min[2], Math.min(p.z, o.max[2]));
      const y = Math.max(0, o.min[1] - y1, y0 - o.max[1]);
      const d = x * x + z * z;
      if (d + y * y >= r * r || d < 1e-9) continue;
      const k = Math.sqrt((r * r - y * y) / d) - 1;
      p.x += x * k;
      p.z += z * k;
    }
  }
  // Moves a point (radius r, between the heights y0 and y1) out of what it is in. True if it was.
  function out(p, r, y0, y1) {
    let hit = false; for (let k = 0; k < 3; k++) { let again = false; for (const o of all) { if (o.max[1] < y0 || o.min[1] > y1) continue; const a = p.x - o.min[0] + r, b = o.max[0] + r - p.x, c = p.z - o.min[2] + r, d = o.max[2] + r - p.z, m = Math.min(a, b, c, d); if (m <= 0) continue; again = hit = true; if (m === a) p.x -= a; else if (m === b) p.x += b; else if (m === c) p.z -= c; else p.z += d; } if (!again) break; }
    return hit;
  }
  // For somebody at x, z who looks along `heading`: metres free to the left, to the right, and before his left and his right half, between the heights y0 and y1.
  return Object.assign(function room(x, z, heading, y0, y1, half, to) {
    to.left = to.right = to.ahead = to.aheadR = 9; const s = Math.sin(heading), c = Math.cos(heading), R = 1.15;
    for (const o of all) {
      if (o.max[1] < y0 || o.min[1] > y1 || o.min[0] > x + R || o.max[0] < x - R || o.min[2] > z + R || o.max[2] < z - R) continue;
      const x0 = Math.max(o.min[0], x - R), x1 = Math.min(o.max[0], x + R), z0 = Math.max(o.min[2], z - R), z1 = Math.min(o.max[2], z + R), point = (px, pz) => {
        const dx = px - x, dz = pz - z, f = -dx * s - dz * c, l = dx * c - dz * s; if (f < -0.6) return;
        const far = Math.abs(l) + SLOPE * Math.max(0, BACK - f, f - AHEAD); if (l < 0) to.left = Math.min(to.left, far); else to.right = Math.min(to.right, far);
        if (f > 0.1 && l > -half && l < 0.12) to.ahead = Math.min(to.ahead, f); if (f > 0.1 && l > -0.12 && l < 0.36) to.aheadR = Math.min(to.aheadR, f); };
      const nx = Math.max(1, Math.ceil((x1 - x0) / 0.04)), nz = Math.max(1, Math.ceil((z1 - z0) / 0.04));
      if (z0 > z - R || z1 < z + R) for (let i = 0; i <= nx; i++) { const px = x0 + ((x1 - x0) * i) / nx; if (z0 > z - R) point(px, z0); if (z1 < z + R) point(px, z1); }
      for (let i = 0; i <= nz; i++) { const pz = z0 + ((z1 - z0) * i) / nz; if (x0 > x - R) point(x0, pz); if (x1 < x + R) point(x1, pz); }
    }
    return to;
  }, { out, follow, gap, sweep, slide, nearby });
}
