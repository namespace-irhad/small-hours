// Fit the rest bearing of the sling to the clothes. The existing planner
// still takes the sack around, opens it for an item and drives the pendulum.
// Only the end of its resting path, and the cloth against walls, live here.
const { min, max, abs, cos, sin, atan2, acos, sqrt } = Math;

export function carrier() {
  const planes = [];
  let used = 0;
  function obstacles(p, boxes) {
    used = 0;
    if (!boxes) return;
    for (const box of boxes) {
      if (box.active === false) continue;
      const a = box.min, b = box.max;
      if (b[1] <= p.y + .002 || a[1] >= p.y + .129 ||
          b[0] < p.x - .163 || a[0] > p.x + .163 ||
          b[2] < p.z - .163 || a[2] > p.z + .163) continue;
      const x = max(a[0], min(p.x, b[0])), z = max(a[2], min(p.z, b[2]));
      const dx = p.x - x, dz = p.z - z, d = sqrt(dx * dx + dz * dz);
      if (d < .0001 || d > .163) continue;
      const hit = planes[used++] ??= {};
      hit.lo = a;
      hit.hi = b;
      hit.x = x;
      hit.z = z;
      hit.nx = dx / d;
      hit.nz = dz / d;
    }
  }

  // On the circle around his hips, a wall allows an interval of angles.
  // Test both ends of each such interval. If he has to sidle between two
  // posts the least squeeze wins. Prefer the back of the thigh to the knee.
  let cost, chosen, radius, start;
  // Relative to the turn of the item beside his left or right foot.
  // Test the whole swing of the returning sling against its footprint.
  let reserve = 0, dx, dz, rx, rz, angleC, angleS;
  function standClear(drop, m, c, s, thickness) {
    reserve = 0;
    if (!drop?.weight || drop.size.y <= .016) return;
    const x = m[12] - drop.centre.x, z = m[14] - drop.centre.z;
    if (x * x + z * z > .0676) return;
    reserve = drop.weight;
    dx = drop.c * x - drop.s * z;
    dz = drop.s * x + drop.c * z;
    rx = .5 * drop.size.x + thickness + .003;
    rz = .5 * drop.size.z + thickness + .003;
    angleC = c * drop.c + s * drop.s;
    angleS = s * drop.c - c * drop.s;
  }
  function candidate(a) {
    a = atan2(sin(a), cos(a));
    const x = -radius * cos(a), z = radius * sin(a);
    // A drop beside the left heel is approached from the front. A
    // detour behind his back would pass straight through him on return.
    let penalty = .000012 * (a - start) ** 2 + .000036 * (1 - reserve) * min(0, a) ** 2
      + .000055 * reserve * max(0, a) ** 2;
    for (let i = 0; i < used; i++) {
      const h = planes[i];
      penalty += max(0, h.limit - h.rx * x - h.rz * z) ** 2;
    }
    if (reserve) {
      const u = (dx + angleC * x + angleS * z) / rx;
      const v = (dz + angleC * z - angleS * x) / rz;
      penalty += reserve * (.135 * max(0, 1 - sqrt(u*u + v*v))) ** 2;
    }
    if (penalty < cost) {
      chosen = a;
      cost = penalty;
    }
  }
  function fit(hip, body, p, boxes, volume, low, drop) {
    obstacles(p, boxes);
    // A null target leaves the suspension point to the attached arm
    // rig. Keep wall pressure on the loose portion of the cloth.
    if (!hip) return;
    const f = min(1, max(0, volume));
    const m = body.elements, c = m[0], s = m[8];
    const thickness = .022 + .026 * f;
    radius = .048 + .012 * f;
    start = -.063 + .108 * f + .24 * low;
    cost = Infinity;
    for (let i = 0; i < used; i++) {
      const h = planes[i];
      h.rx = c * h.nx - s * h.nz;
      h.rz = s * h.nx + c * h.nz;
      h.limit = thickness - (m[12] - h.x) * h.nx - (m[14] - h.z) * h.nz;
    }
    standClear(drop, m, c, s, thickness);
    candidate(start);
    if (reserve && cost > 1e-10) {
      for (let i = 1; i <= 12; i++) {
        candidate(start - i * .132);
        candidate(start + i * .132);
      }
    }
    for (let i = 0; i < used && cost > 1e-10; i++) {
      const h = planes[i];
      if (h.limit <= -radius) continue;
      const centre = atan2(h.rz, -h.rx);
      const half = acos(min(1, h.limit / radius));
      candidate(centre - half);
      candidate(centre + half);
    }
    hip.x = -radius * cos(chosen);
    hip.z = radius * sin(chosen);
    hip.y += (.004 + .008 * f) * (1 - .87 * low);
  }

  // A soft contact, with a little room for the fibre relief. The first
  // derivative is continuous as the cloth comes to rest against the plane.
  function press(v) {
    for (let i = 0; i < used; i++) {
      const h = planes[i], a = h.lo, b = h.hi;
      if (v.y <= a[1] || v.y >= b[1] || v.x < a[0] - .004 || v.x > b[0] + .004 ||
          v.z < a[2] - .004 || v.z > b[2] + .004) continue;
      const d = (v.x - h.x) * h.nx + (v.z - h.z) * h.nz;
      if (d >= .003) continue;
      const out = .001 + .002 / (1 + (.003 - d) / .002) - d;
      v.x += out * h.nx;
      v.z += out * h.nz;
    }
  }
  return { fit, press, get near() { return used > 0; } };
}
