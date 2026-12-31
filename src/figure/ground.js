// What his feet find: the tops of the boxes the rules know, and how far a wall is before him.
export function createGround(boxes) {
  const { max, floor } = Math, SIZE = 0.25, near = new Map(), key = (i, j) => i * 4096 + j, list = boxes.filter((b) => !/^(air|line)/.test(b.name ?? ""));
  for (const b of list) for (let i = floor((b.min[0] - 0.02) / SIZE); i <= floor((b.max[0] + 0.02) / SIZE); i++) for (let j = floor((b.min[2] - 0.02) / SIZE); j <= floor((b.max[2] + 0.02) / SIZE); j++) { const k = key(i, j); (near.get(k) ?? near.set(k, []).get(k)).push(b); }
  const at = (x, z) => near.get(key(floor(x / SIZE), floor(z / SIZE))) ?? [], EDGE = 0.004;
  return {
    // The highest top he can step on from y. A box that goes on above that stands in the way: null.
    ground(x, z, y) {
      let h = 0;
      for (const b of at(x, z)) if (x > b.min[0] - EDGE && x < b.max[0] + EDGE && z > b.min[2] - EDGE && z < b.max[2] + EDGE) {
        const low = b.min[1], top = b.max[1];
        if (top <= y + 0.034) h = max(h, top); else if (low < y + 0.03 && x > b.min[0] - EDGE && z > b.min[2] - EDGE) return null;
      }
      return h;
    },
    // How far the wall is that he climbs, from his middle, looking the way `way`.
    face(from, way, low, high) {
      const fx = -Math.sin(way), fz = -Math.cos(way), y = (low + high) / 2;
      // Intersect the actual box face. A two millimetre ray march
      // is visibly coarse at the scale of this character's toes.
      let best = Infinity;
      for (const b of list) {
        if (b.min[1] >= y || b.max[1] <= y) continue;
        const dx = fx || Number.EPSILON, dz = fz || Number.EPSILON;
        const x0 = (b.min[0] - from.x) / dx, x1 = (b.max[0] - from.x) / dx;
        const z0 = (b.min[2] - from.z) / dz, z1 = (b.max[2] - from.z) / dz;
        const enter = max(Math.min(x0, x1), Math.min(z0, z1));
        if (enter >= 0 && enter <= Math.min(max(x0, x1), max(z0, z1))) best = Math.min(best, enter);
      }
      return best < 0.12 ? best : 0.05;
    },
  };
}
