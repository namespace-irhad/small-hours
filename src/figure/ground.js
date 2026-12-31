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
      for (let d = 0.01; d < 0.12; d += 0.002) { const x = from.x + fx * d, z = from.z + fz * d; for (const b of at(x, z)) if (x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2] && b.min[1] < y && b.max[1] > y) return d; }
      return 0.05;
    },
  };
}
