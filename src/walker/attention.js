// Eye movement leads the heavier head. Listen with one ear, then wait.
// The only information used about a sound is the point the game supplies.
import { PI, abs, atan2, clamp, glide, heavy, hypot, max, mix, smooth, wrap } from "./maths.js";

export function earFor(bearing, elevation, facing, plan, preferred = 0) {
  // At yaw zero a sound to the right has negative bearing. Bringing
  // the right ear forwards turns the nose to the left and drops the ear.
  const angle = plan.ear * PI / 180;
  const candidate = side => {
    const desired = wrap(bearing + side * angle);
    const yaw = clamp(desired, -1.19, 1.19);
    const cost = abs(wrap(yaw - desired)) + 0.27 * abs(yaw - facing)
      + (preferred && preferred !== side ? 0.54 : 0);
    const pitch = clamp(0.24 * elevation + 0.04, -0.30, 0.15);
    const roll = side * clamp(0.16 * elevation - 0.074, -0.235, 0.085) * plan.incline;
    return { side, yaw, roll, pitch, cost };
  };
  const a = candidate(-1), b = candidate(1);
  return a.cost < b.cost ? a : b;
}

export function makeAttention(random, plan) {
  const look = { reset, update, pursue };
  const wander = r => random() * 2 * r - r;
  function reset() {
    Object.assign(look, {
      yaw: glide(), pitch: glide(), roll: glide(), eyesYaw: heavy(), eyesPitch: heavy(),
      followYaw: heavy(), followPitch: heavy(), share: 0, leadYaw: 0, leadPitch: 0,
      wait: 0, idle: 2, key: "", next: null, side: 0, checks: 0, hold: 0, lift: 0,
    });
  }
  reset();

  function turn(yaw, pitch, roll, T, delay = 0) {
    look.wait = delay;
    look.next = { yaw, pitch, roll, T };
  }

  function listen(it, aim, fresh, busy, on) {
    // The first sign reaches the eyes immediately. At the pause the
    // shoulder catches up. He checks once more, even in a long hold.
    if (fresh) {
      const [bearing, elevation] = aim ?? [wander(0.72), -0.14];
      const target = earFor(bearing, elevation, look.yaw.x, plan);
      look.side = target.side;
      look.checks = 1;
      const duration = (0.66 + 0.32 * abs(target.yaw - look.yaw.x)) * plan.hearTime;
      turn(target.yaw, target.pitch, target.roll, duration, 0.115);
      look.idle = 2.28 + 0.16 * random();
    } else if (on && !busy && look.idle <= 0 && look.checks < 2) {
      const target = aim && earFor(...aim, look.yaw.x, plan, look.side);
      const side = target?.side ?? look.side;
      const yaw = clamp((target?.yaw ?? look.yaw.x) + 0.085 * side, -1.2, 1.2);
      const duration = (0.56 + 0.42 * abs(yaw - look.yaw.x)) * plan.hearTime;
      turn(yaw, (target?.pitch ?? look.pitch.x) - 0.026,
        (target?.roll ?? look.roll.x) - 0.026 * side, duration, 0.08);
      look.side = side;
      look.checks++;
    }
    look.hold = smooth(0.14, 0.66, it.g);
    look.lift = smooth(0.05, 0.44, it.since) * (1 - smooth(0.54, 1.28, it.since)) * look.hold;
  }

  // As his fist rises he can follow it continuously. The acquisition
  // above still governs a swipe at the floor. Focus a little above the
  // knuckles where the thief looks back out, accounting for the eyes'
  // 44 mm offset above the head pivot. No new camera target is needed.
  function pursue(dt, it, cur, head, yaw, pitch) {
    const share = it.act === "reach" ? smooth(0.16, 0.72, it.grip)
      * smooth(0.59, 0.91, it.g) * smooth(0.09, 0.34, it.reach.y) : 0;
    let dy = 0, dp = 0;
    if (share) {
      const x = it.reach.x - head.x, z = it.reach.z - head.z;
      const wantY = clamp(wrap(atan2(-x, -z) - cur.heading), -1, 0.93);
      const wantP = clamp(atan2(it.reach.y + 0.081 - head.y, hypot(x, z) + 0.094), -1.05, 0.3);
      dy = share * clamp(wrap(wantY - yaw), -0.66, 0.66);
      dp = share * (wantP - pitch);
    }
    look.followYaw.go(dy, 0.127, dt);
    look.followPitch.go(dp, 0.104, dt);
    look.leadYaw = dy - look.followYaw.x;
    look.leadPitch = dp - look.followPitch.x;
    look.share = share;
    return Math.abs(look.followYaw.x) + Math.abs(look.followPitch.x) > 0.0001;
  }

  function update(dt, m, it, cur, head, alert) {
    const act = it.act, calm = 1 - 0.45 * alert, busy = look.yaw.c || look.next;
    if (look.next && (look.wait -= dt) <= 0) {
      const n = look.next, far = hypot(n.yaw - look.yaw.x, n.pitch - look.pitch.x);
      const T = n.T ?? (0.55 + 0.75 * far) * mix(0.75, 1.25, random()) * calm;
      look.yaw.move(n.yaw, T);
      look.pitch.move(n.pitch, T * 1.08);
      look.roll.move(n.roll, T * 1.25);
      look.next = null;
    }
    look.idle -= dt;
    const p = m.look, key = act === "listen" ? act : act + (p ? 1 : 0), fresh = key !== look.key;
    const rel = v => {
      const dx = v.x - head.x, dz = v.z - head.z;
      return [wrap(atan2(-dx, -dz) - cur.heading), atan2(v.y - head.y - 0.03, max(0.25, hypot(dx, dz)))];
    };
    const aim = p && rel(p);
    if (act !== "listen") look.checks = look.side = look.hold = look.lift = 0;

    if (act === "listen") {
      listen(it, aim, fresh, busy, m.act === act);
    } else if (act === "sniff") {
      if (fresh || (!busy && look.idle < 0 && m.act === act)) {
        const y = aim ? clamp(aim[0], -1, 1) : wander(0.55);
        turn(y + wander(0.12), 0.32 + wander(0.08), wander(0.12), 1.2, fresh ? 0.08 : 0);
        look.idle = 1.4 + random();
      }
    } else if (act === "peer") {
      const [y, pitch] = aim ?? rel(it.peerAt.set(cur.x - Math.sin(cur.heading) * 1.6, 0.1, cur.z - Math.cos(cur.heading) * 1.6));
      const k = it.g, pt = clamp(pitch, -0.6, 0.3);
      if (!busy && (fresh || abs(y - look.yaw.to) > 0.16 || look.idle < 0 || abs(pt - look.pitch.to) > 0.2)) {
        turn(clamp(y, -0.9, 0.9) + (k > 0.9 ? wander(0.22) : 0), pt + (k > 0.9 ? wander(0.08) : 0),
          (it.phaseAct > 0.5 ? 0.42 : 0.3) * smooth(0.3, 0.8, k) + wander(0.05), fresh ? 1.7 : k < 0.9 ? 0.9 : null);
        look.idle = 1.3 + 1.6 * random();
      }
    } else if (act === "reach") {
      const [y, pitch] = rel(it.reach), pt = clamp(pitch, -1, 0.3);
      if (!busy && (fresh || abs(y - look.yaw.to) > 0.14 || abs(pt - look.pitch.to) > 0.14)) {
        turn(clamp(y, -0.63, 0.24), pt, 0.08, fresh ? 1 : 0.7);
      }
    } else if (aim) {
      const y = clamp(aim[0], -1.25, 1.25), pt = clamp(aim[1] * 0.8, -0.8, 0.35);
      if (!busy && (fresh || abs(y - look.yaw.to) > 0.13 || abs(pt - look.pitch.to) > 0.13)) {
        turn(y, pt, y * 0.08 + wander(0.04), null, fresh ? 0.12 * calm : 0);
      }
    } else if (!busy && (look.idle < 0 || fresh)) {
      const walking = cur.speed > 0.1;
      turn(wander(walking ? 0.3 : 0.6), (walking ? -0.2 : -0.12) + wander(0.1), wander(0.09), null, fresh ? 0.25 : 0);
      look.idle = 2.2 + 3.5 * random();
    }
    look.key = key;
    look.yaw.go(dt);
    look.pitch.go(dt);
    look.roll.go(dt);
  }
  return look;
}
