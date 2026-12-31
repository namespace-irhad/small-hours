// Values exposed in the motion study. Angles are in degrees. Multipliers
// affect the pose only. The game owns the breath clock, glance and impact.
export const sleepMotion = {
  expansion: [1, 0.45, 1.4],
  slump: [5.5, 1, 10],
  lift: [16.5, 11, 21],
  response: [1, 0.75, 1.35],
  brace: [1, 0.65, 1.2],
  spread: [1, 0.72, 1.25],
};

export const { PI, sin, cos, min, max, abs, exp, atan2, hypot } = Math, RAD = PI / 180;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const drift = (t, k) => 0.5 * sin(t * 0.61 + k) + 0.3 * sin(t * 1.13 + k * 2.7) + 0.2 * sin(t * 2.07 + k * 5.1);
export const nearest = (a, b) => a + 2 * PI * Math.round((b - a) / (2 * PI));

export function sleeperPlan(values = {}) {
  const plan = {};
  for (const [key, [value, low, high]] of Object.entries(sleepMotion)) {
    plan[key] = Number.isFinite(values[key]) ? clamp(values[key], low, high) : value;
  }
  return plan;
}

// Exact critically or underdamped step for a held target. A very short frame
// must not consume a whole increment of the shoulder or neck movement.
export function heavy(initial = 0) {
  return {
    x: initial, v: 0,
    reset(value = initial) { this.x = value; this.v = 0; return value; },
    go(to, time, dt, damping = 1, limit = Infinity) {
      if (dt <= 0) return this.x;
      const w = 2 / time, z = w * damping, d = this.x - to;
      const a = w * Math.sqrt(1 - damping * damping);
      const c = a ? cos(a * dt) : 1, s = a ? sin(a * dt) / a : dt, k = exp(-z * dt);
      const x = to + k * (c * d + s * (this.v + z * d));
      this.v = clamp(k * (c * this.v - s * (z * this.v + w * w * d)), -limit, limit);
      this.x += clamp(x - this.x, -limit * dt, limit * dt);
      return this.x;
    },
  };
}

// The diaphragm starts each inhalation. His low ribs and then his head
// follow. Exhaling lets the weight of his chin return to his chest.
export function breathing(plan) {
  const belly = heavy(), ribs = heavy(), chin = heavy(), jaw = heavy(), flinch = heavy();
  const air = { belly: 0, ribs: 0, chin: 0, jaw: 0, flinch: 0 };
  let start = true;
  function update(dt, m, tension) {
    const p = m.breath ?? 0, snore = m.snore ?? 0;
    // The intervals are also used by snore_cover in rules/monster.blood.
    const inwards = smooth(0, 0.4, p), release = smooth(0.5, 0.85, p);
    const volume = inwards * (1 - release) * mix(0.43, 1, snore) * (1 - 0.42 * tension) * plan.expansion;
    const part = snore * (0.27 + 0.63 * volume + 0.22 * 4 * release * (1 - release));
    if (start) {
      belly.reset(volume); ribs.reset(volume); chin.reset(volume); jaw.reset(part);
      flinch.reset();
      start = false;
    }
    air.belly = belly.go(volume, 0.055, dt);
    air.ribs = ribs.go(volume, 0.145, dt);
    air.chin = chin.go(air.ribs, 0.16, dt, 0.91);
    air.jaw = jaw.go(part, 0.11, dt);
    air.flinch = flinch.go(m.state === "stir" ? 1 : 0, 0.22 * plan.response, dt, 0.91);
    return air;
  }
  return { update, reset() { start = true; } };
}
