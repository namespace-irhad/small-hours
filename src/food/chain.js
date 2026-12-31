// The string of sausages: a rope of knots that follows whatever is pulled. Only
// for the eye. The rules move the front knot, as they move the ham.
// ground(x, y, z) is the height of the floor there, as ground_at in the rules.
export function chain(links, link, thick, ground) {
  const knots = Array.from({ length: links + 1 }, (_, i) => ({ x: i * link, y: thick, z: 0, ox: i * link, oy: thick, oz: 0 }));
  let left = 0;
  const step = 1 / 120;
  return {
    knots,
    lay(points) { knots.forEach((k, i) => (([k.x, k.y, k.z] = points[i]), ([k.ox, k.oy, k.oz] = points[i]))); },
    /** front: where the first knot is held, or null while it lies or falls */
    update(dt, front) {
      for (left = Math.min(left + dt, 0.05); left >= step; left -= step) {
        for (const k of knots) {
          const low = ground(k.x, k.y, k.z) + thick, lies = k.y < low + 0.002, keep = lies ? 0.86 : 0.996;
          const vx = (k.x - k.ox) * keep, vy = (k.y - k.oy) * 0.996, vz = (k.z - k.oz) * keep;
          (k.ox = k.x), (k.oy = k.y), (k.oz = k.z);
          (k.x += vx), (k.y += vy - 9.8 * step * step), (k.z += vz);
        }
        for (let n = 0; n < 24; n++) {
          if (front) (knots[0].x = front.x), (knots[0].y = front.y), (knots[0].z = front.z);
          for (let i = 0; i < links; i++) {
            const a = knots[i], b = knots[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-6;
            const by = (d - link) / d, wa = i === 0 && front ? 0 : 0.5, wb = 1 - wa;
            (a.x += dx * by * wa), (a.y += dy * by * wa), (a.z += dz * by * wa), (b.x -= dx * by * wb), (b.y -= dy * by * wb), (b.z -= dz * by * wb);
          }
          for (let i = front ? 1 : 0; i <= links; i++) { const k = knots[i], low = ground(k.x, k.y, k.z) + thick; if (k.y < low && k.y > low - 0.06) k.y = low; }
        }
      }
    },
    /** lays the five meshes sausage-0..4 between the knots: along x from the front knot */
    show(meshes) {
      meshes.forEach((m, i) => {
        const a = knots[i], b = knots[i + 1], flat = Math.hypot(b.x - a.x, b.z - a.z);
        m.position.set(a.x, a.y, a.z);
        m.rotation.set(0, Math.atan2(a.z - b.z, b.x - a.x), Math.atan2(b.y - a.y, flat), "YXZ");
      });
    },
  };
}
