// World-space bone transforms shared by first-person play, full-body
// observers and the motion study. A pose reads the rules and never writes them.
import { Quaternion, Vector3 } from "three";
import { createGait } from "./gait.js";
import { makeLeg } from "./legs.js";
import { balance, shoulderRest } from "./balance.js";
import { restPoses } from "./resting.js";
import { climbingFeet } from "./climbing.js";
import { reaching } from "./reaching.js";
import { abs, bind, carriedLoad, clamp, hypot, max, sackLoad, shank,
  smooth, soleSide, thiefPlan, thigh } from "./motion.js";

export const NAMES = ["hips", "waist", "chest", "neck", "head",
  ...["L", "R"].flatMap(s => ["thigh_", "shin_", "foot_", "toes_"].map(n => n + s))];
export const SHOULDER = shoulderRest, STAND = 0.172;

// Landing spring. Keep the existing head response independent of the
// additional absorption in the legs. The game consumes dip next frame.
function landing() {
  let v = 0, y = 0, speed = 0, above = false;
  return {
    reset() { v = y = speed = 0; above = false; },
    update(dt, grounded, dy) {
      if (!grounded) speed = max(speed, dy / max(dt, 0.001));
      if (grounded && above) {
        v -= clamp(speed * 0.1, 0, 0.17);
        speed = 0;
      }
      above = !grounded;
      const steps = Math.ceil(dt * 40) || 1, h = dt / steps;
      for (let i = 0; i < steps; i++) {
        v -= (100 * y + 16 * v) * h;
        y += v * h;
      }
      return y;
    },
  };
}

export function createPose(surface, { motion } = {}) {
  const at = {}, q = {}, plan = thiefPlan(motion);
  for (const n of NAMES) {
    at[n] = bind[n].clone();
    q[n] = new Quaternion();
  }
  let world = surface;
  const ground = (x, z, y) => world.ground(x, z, y);
  const face = (from, way, y, top) => world.face?.(from, way, y, top);
  const gait = createGait(ground, plan), legs = gait.feet.map(f => makeLeg(f, at, q, plan));
  const climb = climbingFeet(gait, ground, face), rests = restPoses(at, q), { want, now } = rests;
  const body = balance(at, q, gait, legs, rests, plan), impact = landing();
  const reach = reaching(plan);
  const contacts = [], knees = { L: 0, R: 0 }, last = new Vector3();
  let placed = false, clock = 0, id = 0, dip = 0, revision = 0;

  function forget() {
    placed = false;
    ++revision;
    gait.reset();
    for (const limb of legs) limb.reset();
    climb.reset();
    impact.reset();
    rests.reset();
    reach.reset();
    body.reset();
    contacts.length = 0;
    dip = 0;
  }
  function useGround(next = surface) {
    if (next !== world) {
      world = next;
      forget();
    }
  }

  const api = {
    at, q, gait, want, now, names: NAMES, tuck: body.tuck, knees, plan, contacts,
    get dip() { return dip; },
    get tilt() { return body.state.lean; },
    get long() { return rests.marks; },
    balance: body.state, work: reach.state, forget, useGround,
    get revision() { return revision; },
    setMotion(values) { Object.assign(plan, thiefPlan(values)); },
    fitSoles(mesh) { for (const limb of legs) limb.fit(mesh); },
    update(dt, { eye, seen = eye, yaw, head, player: p, stride, low = 0, run = null, driven = null, task = null }) {
      dt = clamp(dt, 0, 0.1);
      clock += dt;
      contacts.length = 0;
      if (placed && (hypot(p.x - last.x, p.z - last.z) > 0.12 || abs(p.y - last.y) > 0.2)) forget();
      dip = impact.update(dt, p.grounded, placed ? last.y - p.y : 0);
      last.copy(p);
      const r = rests.update(dt, p.y, yaw);
      const hop = p.climbing?.hop ? p.climbing : null;
      const s = {
        x: p.x, y: p.y, z: p.z, yaw, vx: p.vx, vz: p.vz, speed: p.speed, foot: p.foot, stride,
        run: run ?? p.speed > 0.27, driven, heavy: !!p.carrying?.dragging, low,
        grounded: p.grounded, climb: hop ? null : p.climbing, hop, still: r > 0.4 || want.still,
        load: carriedLoad(p), sack: sackLoad(p), dip, clock,
      };
      s.work = reach.update(dt, p, s, task);
      s.place = climb.place(s, p, dt);
      gait.update(dt, s);
      body.update(dt, p, eye, seen, yaw, head, r, s);
      const air = !p.grounded || !!p.climbing;
      for (let i = 0; i < legs.length; i++) {
        const f = gait.feet[i], side = soleSide(f.side);
        legs[i].solve(gait.hips, body.state.depth, dt, air, r ? rests.legs : undefined);
        const d2 = at["thigh_" + side].distanceToSquared(at["foot_" + side]);
        knees[side] = Math.acos(clamp((d2 - thigh * thigh - shank * shank) / (2 * thigh * shank), -1, 1));
        if (placed && f.landed && !air && !s.still && abs(f.contact.y - f.at.y) < 0.001) {
          contacts.push({ id: ++id, time: clock, side: f.side, foot: f.side < 0 ? "left" : "right",
            x: f.contact.x, y: f.at.y, z: f.contact.z, yaw: f.yaw, load: s.load });
        }
      }
      placed = true;
      want.still = false;
      return api;
    },
  };
  return api;
}

// Looking down, the head goes forward and down. Ducked, it only goes
// forward so he can look past his collar.
export function nod(pitch, out, low = 0) {
  const t = smooth(0.32, 1.35, -pitch);
  return out.set(0, -0.012 * t * (1 - low), -(0.017 + 0.008 * low) * t);
}
