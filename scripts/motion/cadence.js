// Weight time by dt. A 100 ms frame spans more of a stride than a 120 Hz
// sample. Distances refer to travel along the commanded root path.
export function cadence(window) {
  if (!window) return;
  const [from, to] = window;
  let total = 0, distance = 0, lean = 0, double = 0, left = 0, right = 0;
  let flight = 0, longest = 0, elapsed = 0;
  let head2 = 0, pelvis2 = 0, previous;
  let ab = 0, aSum = 0, bSum = 0, aa = 0, bb = 0;
  let low = Infinity, high = -Infinity;
  return {
    sample({ t, dt, travel, pelvis, head, center, pitch, hips, chest, leftDown, rightDown }) {
      const weight = Math.max(0, Math.min(t, to) - Math.max(t - dt, from));
      if (weight > 0) {
        total += weight;
        distance += travel * weight / dt;
        lean += pitch * weight;
        if (leftDown && rightDown) double += weight;
        if (leftDown) left += weight;
        if (rightDown) right += weight;
        if (leftDown || rightDown) elapsed = 0;
        else {
          flight += weight;
          elapsed += weight;
          longest = Math.max(longest, elapsed);
        }
        if (previous) {
          head2 += weight * ((head.y - previous.head) / dt) ** 2;
          pelvis2 += weight * ((pelvis.y - previous.pelvis) / dt) ** 2;
        }
        aa += weight * hips * hips;
        bb += weight * chest * chest;
        ab += weight * hips * chest;
        aSum += weight * hips;
        bSum += weight * chest;
        low = Math.min(low, center.y);
        high = Math.max(high, center.y);
      }
      previous = { head: head.y, pelvis: pelvis.y };
    },
    finish(events) {
      if (total < 1e-6) return null;
      const feet = events.filter(e => e.t >= from && e.t <= to);
      const first = feet[0], last = feet.at(-1);
      let strides = 0, span = 0;
      for (let i = 2; i < feet.length; i++) {
        if (feet[i - 2].foot !== feet[i].foot) continue;
        strides++;
        span += feet[i].distance - feet[i - 2].distance;
      }
      const norm = Math.sqrt(Math.max(0, aa - aSum * aSum / total) * Math.max(0, bb - bSum * bSum / total));
      return {
        from, to, steps: feet.length, speed: distance / total, lean: lean / total,
        hz: feet.length < 2 ? null : (feet.length - 1) / (last.t - first.t),
        step: feet.length < 2 ? null : (last.distance - first.distance) / (feet.length - 1),
        stride: strides ? span / strides : null,
        left: left / total, right: right / total, double: double / total,
        flight: flight / total, longestFlight: longest,
        rise: high - low, headRMS: Math.sqrt(head2 / total), pelvisRMS: Math.sqrt(pelvis2 / total),
        yawCorrelation: norm > 1e-12 ? (ab - aSum * bSum / total) / norm : null,
      };
    },
  };
}
