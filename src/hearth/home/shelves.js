import { THIEF } from "../../layout.js";

// One set of coordinates for the cabinet maker and the person looking at
// the shelves. Local X points along the wall, local +Z faces the bed.
export const SHELF = [
  ["red_thread", -.09, .186], ["wax", .045, .186],
  ["brass_key", -.073, .267], ["mirror_shard", .059, .267],
  ["silver_spoon", -.052, .356], ["copper_wire", .089, .356],
];
export const HOOK = {
  felt_wraps: [.053, .122, .27],
  false_bottom: [.127, .122, .282],
  spool: [.022, .122, .212],
};

// Use the player's steady look rather than breathing, lean or frame rate.
// Choose only a piece that the viewer can actually see on the private shelf.
export function underEye(profile, p, yaw = p.yaw, pitch = p.pitch) {
  const forward = -Math.sin(yaw);
  if (p.x < .71 || p.z < 3.42 || forward < .16) return;
  const across = -Math.cos(yaw), up = Math.tan(pitch), eye = THIEF.eye - .068 * p.low;
  const slip = profile.receipts?.at(-1), toTray = (1.539 - p.x) / forward;
  if (slip && toTray > 0 && toTray < .56 &&
      Math.abs(p.z + toTray * across - 3.919) < .039 &&
      Math.abs(eye + up * toTray - .121) < .029) return { receipt: slip };
  for (const id in HOOK) {
    if (!profile.gear.includes(id)) continue;
    const [x, y, z] = HOOK[id], range = (1.69 - z - .003 - p.x) / forward;
    if (range <= 0 || range > .68) continue;
    if (Math.abs(p.z + range * across - 4.217 - x) < .034 && Math.abs(eye + up*range - y - .015) < .024)
      return { fitting: id };
  }
  const range = (1.548 - p.x) / forward;
  if (range <= 0 || range > .75) return;
  const hit = p.z + range * across - 4.217, high = eye + up * range;
  for (const [id, x, y] of SHELF) {
    if (Math.abs(hit - x) > .057 || Math.abs(high - y - .018) > .034) continue;
    for (const from of ["drawer", "lining"]) {
      const at = profile.stock[from].findIndex(s => s?.itemId === id);
      if (at >= 0) return { itemId: id, from, at };
    }
  }
}
