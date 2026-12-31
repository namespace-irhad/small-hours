import { RAD, abs, clamp, drift, heavy, max, min, mix, smooth } from "./motion.js";

// Seated weight transfer. Start lower in the spine for a long reach. A
// short movement of the collar root represents the scapula sliding round
// the ribs. The clavicle, upper arm and forearm lengths stay fixed.
export function makeBrace(plan, sides) {
  const body = [heavy(), heavy(), heavy()], now = [0, 0, 0];
  const shoulder = sides.map(() => [heavy(), heavy(), heavy(), heavy(), heavy()]);
  const load = heavy();
  let carryTime = 0;
  for (const s of sides) s.collar = { lift: 0, turn: 0, x: 0, y: 0, z: 0 };
  function reset() {
    carryTime = 0;
    for (const joint of [...body, load, ...shoulder.flat()]) joint.reset();
  }
  function update(dt, time, m, air, up, yaw) {
    const arm = m.arm, phase = arm?.phase, s = sides[arm?.side ?? 0];
    const glance = smooth(1.22, 2.48, abs(yaw));
    let bow = plan.lift * RAD * up, turn = clamp(yaw * 0.31, -0.78, 0.78), roll = 0.087 * clamp(yaw, -2, 2) * glance;
    let low = 0, front = 0, wide = 0;
    if (phase) {
      const sweep = phase === "grope", back = phase === "return", early = phase === "raise" || phase === "hover";
      const g = early ? arm.goal : back ? arm.from : sweep ? s.target : arm.lock;
      front = smooth(0.4, 1.15, -g.z);
      wide = smooth(0.055, 0.54, s.k * (g.x - 0.3));
      let dip = smooth(0.65, 0.16, g.y);
      // He can only go under the table once he has taken his hand over
      // its lip and struck the board.
      if (early && !arm.side && g.z > -1.15 && g.x < -0.52) dip = 0;
      if (phase === "raise") dip *= smooth(0.08, 0.9, arm.t) * 0.90;
      if (phase === "hover") dip *= 0.87 + 0.13 * smooth(0.08, 0.49, arm.t);
      if (sweep) dip = smooth(0.08, 0.56, arm.t);
      if (back) dip *= 1 - smooth(0.03, 0.92, arm.t);
      if (m.grabbed) dip *= 1 - smooth(0.12, 0.83, s.target.y);
      low = dip;
      const outward = -s.k;
      const reach = phase === "raise" ? smooth(0, 0.44, arm.t)
        : back ? 1 - smooth(0.23, 1.35, arm.t)
        : m.grabbed ? 1 - smooth(0.25, 1.03, s.target.y) : 1;
      const ahead = mix(-0.365, -0.546, wide);
      const far = smooth(0.55, 1.12, s.k * (g.x - 0.3));
      const toFront = mix(-0.38, 0.19, wide);
      const forward = mix(-0.27 - 0.14 * far, ahead, front);
      const twist = mix(0.61, toFront, front);
      const side = mix(0.41 + 0.17 * far, mix(0.28, 0.54, wide), front);
      bow = mix(bow, mix(0.16, forward, low), reach);
      turn = mix(turn, outward * mix(0.54 * (1 - front), twist, low), reach);
      roll = mix(roll, outward * mix(0.13, side, low), reach);
    }
    // As he brings one fist up across his face, take his weight back onto
    // the other hip. Leave the line between his eyes and the thief clear.
    carryTime = m.grabbed ? carryTime + dt : 0;
    if (carryTime > 0) {
      const lifting = smooth(0.91, 1.49, carryTime);
      const settle = smooth(1.84, 2.56, carryTime);
      const high = smooth(0.3, 0.73, m.taken?.y ?? 0);
      bow = mix(bow, mix(0.081 - 0.154 * high, 0.015, settle), lifting);
      turn = mix(turn, s.k * mix(0.236 + 0.052 * high, 0.024, settle), lifting);
      roll = mix(roll, s.k * mix(0.264 + 0.12 * high, 0.046, settle), lifting);
    }
    const strain = load.go(low, 0.13, dt);
    const target = [bow, turn, roll];
    for (let i = 0; i < 3; i++) {
      const amount = (i ? 0.011 : 0.006) * drift(time * 0.8, i * 3) * up;
      now[i] = body[i].go(target[i] + amount, 0.175 * plan.response, dt, 0.95, i ? 1.35 : 1.65);
    }
    now[0] += air.ribs * mix(0.014, 0.044, m.snore ?? 0);
    now[1] += 0.007 * (air.belly - 0.4) * (1 - up);
    now[2] += (0.0075 * air.chin - 0.004) * (1 - up);

    sides.forEach((side, i) => {
      const working = phase && s === side;
      const held = working ? smooth(0.05, 0.35, side.out.x) : 0;
      const push = working ? low : 0;
      const rise = smooth(0.53, 1.16, side.target.y);
      const lift = held * (0.075 * rise + 0.02) + 0.047 * push + 0.014 * air.ribs
        - 0.095 * glance * (side.k * yaw < 0 ? 1 : 0) * (1 - held);
      const protract = mix(0.34, 0.072, wide) * front;
      const turn = held * mix(0.125, protract, push);
      const towards = push * plan.brace;
      const collar = side.collar, spring = shoulder[i];
      collar.lift = spring[0].go(lift, 0.14, dt);
      collar.turn = spring[1].go(turn, 0.13, dt);
      collar.x = spring[2].go(side.k * ((i ? 0.128 : 0.112) * wide + 0.02) * towards, 0.12, dt);
      collar.y = spring[3].go((-0.006 + (i ? 0.039 : 0.019) * wide) * towards, 0.12, dt);
      // Reaching between the knees takes the upper arm very close to
      // the outside of his trousers. Lead with that shoulder a little more.
      const lead = 0.151 - 0.04 * wide + 0.008 * (1 - wide);
      collar.z = spring[4].go(-lead * front * towards, 0.13, dt);
      side.low = working ? strain : 0;
      side.center = working ? min(1, max(0, 1 - wide) * front) : 0;
    });
    return { now, strain };
  }
  return { reset, update };
}
