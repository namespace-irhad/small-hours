import { clamp } from "./den.js";
import { FOOD } from "../layout.js";

export const IDLE = { x: 0, z: 0, yaw: 0, pitch: 0, run: false, low: false, take: false, drop: false,
  hold: false, look: false, toss: false, over: -1, use: 0 };

const axis = (v) => Number.isFinite(v) ? clamp(v, -1, 1) : 0;
export function wish(value = IDLE) {
  const angle = Number.isFinite(value.yaw) ? value.yaw : 0;
  const next = {
    x: axis(value.x), z: axis(value.z), yaw: Math.atan2(Math.sin(angle), Math.cos(angle)),
    pitch: Number.isFinite(value.pitch) ? clamp(value.pitch, -1.45, 1.45) : 0,
    over: Number.isInteger(value.over) && value.over >= 0 && value.over < FOOD.length ? value.over : -1,
    use: value.use === 1 || value.use === 2 ? value.use : 0,
  };
  for (const name of ["run", "low", "take", "drop", "hold", "look", "toss"]) next[name] = value[name] === true;
  return next;
}

// A press and release between two ticks must count once. Lost focus, socket
// interruption and background tabs may never leave a thief walking forever.
export function controls(pose = IDLE) {
  let current = { ...IDLE, yaw: pose.yaw, pitch: pose.pitch }, at = 0, sequence = 0;
  return {
    get sequence() { return sequence; },
    get run() { return current.run; },
    receive(seq, value, now) {
      if (!Number.isSafeInteger(seq) || seq <= sequence || !value || typeof value !== "object") return false;
      const next = wish(value);
      for (const key of ["take", "toss", "drop", "use"]) next[key] ||= current[key];
      current = next;
      at = now;
      sequence = seq;
      return true;
    },
    read(now) {
      if (now - at > 0.5) current = { ...IDLE, yaw: current.yaw, pitch: current.pitch };
      const value = { ...current };
      current.take = current.toss = current.drop = false;
      current.use = 0;
      return value;
    },
  };
}
