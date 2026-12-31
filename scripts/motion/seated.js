import { boxDistance } from "./metal.js";
import { topOf, sampleSet } from "./surface.js";

const board = { min: [-1.62, 0.75, -1.1], max: [-0.7, 0.82, 0.58] };
const slices = { min: [-0.6, 0, -1.9], max: [1.2, 0.05, -1.45] };

// The chair, flags and trouser knees are three different contact surfaces.
// The parts of the breeches over the knee caps are rigidly bound to 'legs'.
// The seat probe includes fabric deformation on the seated part of the hips.
export function seatedContact(object, room, dense) {
  const floor = topOf(room.getObjectByName("floor"));
  const wood = topOf(room.getObjectByName("end"), { low: 0.49, high: 0.54 });
  const top = topOf(room.getObjectByName("wood"), { low: 0.80, high: 0.83 });
  const shorts = object.getObjectByName("breeches"), legs = object.getObjectByName("shins");
  const knees = topOf(shorts, { cell: 0.022 });
  const bottom = sampleSet(shorts, p => p.z > -0.6 && p.y < 0.62 ? +(p.x > 0.3) : null, dense ? 0 : 0.023);
  const feet = sampleSet(legs, p => p.y < 0.06 ? +(p.x > 0.3) : null, 0.018);
  const soles = [Infinity, Infinity], drift = [0, 0];
  for (const { p, tag } of sampleSet(legs, p => p.y < 0.06 ? +(p.x > 0.3) : null)())
    soles[tag] = Math.min(soles[tag], p.y - floor(p.x, p.z));
  const mesh = object.getObjectByName("arms");
  const w = mesh.geometry.attributes.skinWeight, idx = mesh.geometry.attributes.skinIndex;
  const arm = ["L", "R"].map(side => {
    const names = mesh.skeleton.bones.map(b => {
      if (!b.name.endsWith("_" + side)) return null;
      if (b.name.startsWith("hand")) return 0;
      return /^f\d\d/.test(b.name) ? Number(b.name[1]) : -1;
    });
    return sampleSet(mesh, (_, i) => {
      let best = 0, tag = null;
      for (let j = 0; j < 4; j++) {
        const weight = w.getComponent(i, j), part = names[idx.getComponent(i, j)];
        if (part != null && weight > best) {
          best = weight;
          tag = part;
        }
      }
      return best > 0.1 ? tag : null;
    }, dense ? 0 : 0.022);
  });
  let frame = 0;
  return (m, body, state, first) => {
    if (!(frame++ % 9)) {
      let seat = Infinity;
      for (const { p } of bottom()) seat = Math.min(seat, p.y - wood(p.x, p.z));
      if (Number.isFinite(seat)) m.row("seatMM", 1000 * seat);
      for (const { p, at, tag } of feet()) drift[tag] = Math.max(drift[tag], p.distanceTo(at));
      for (let i = 0; i < 2; i++) {
        const side = i ? "R" : "L";
        m.row("soleGapMM", soles[i] * 1000, side);
        m.row("soleSlipMM", drift[i] * 1000, side);
      }
    }
    for (const [i, name] of ["left", "right"].entries()) {
      const h = state.hands[name], side = i ? "R" : "L";
      const out = h.out > 0.0001, busy = state.arm.side === i;
      if (!out && frame % (dense ? 6 : 3)) continue;
      let rim = Infinity, skin = Infinity, flag = Infinity, edge = Infinity, knee = Infinity, palm = Infinity;
      const active = busy && first;
      const boardCheck = !i && out && (h.x < -0.34 || body.bones.fore1_L.x < -0.48);
      const floorCheck = out && (h.y < 0.32 || body.bones["hand_" + side].y < 0.32);
      for (const { p, tag } of arm[i]()) {
        if (p.z < -0.575 && p.z > -0.949 && p.y >= 0.47 && p.y < 0.9 && p.x > -0.09 && p.x < 0.7) {
          const gap = p.y - knees(p.x, p.z);
          knee = Math.min(knee, gap);
          if (tag === 0) palm = Math.min(palm, gap);
        }
        if (boardCheck && p.x < -0.63) {
          rim = Math.min(rim, boxDistance(p, board));
          if (active && p.y > 0.7 && tag >= 0) skin = Math.min(skin, p.y - top(p.x, p.z));
        }
        if (floorCheck && p.y < 0.32) {
          flag = Math.min(flag, p.y - floor(p.x, p.z));
          if (p.z < -1.37) edge = Math.min(edge, boxDistance(p, slices));
        }
      }
      const value = (key, x) => { if (Number.isFinite(x)) m.row(key, x * 1000, side); };
      value("kneeGapMM", knee);
      if (!out) value("restPalmMM", palm);
      value("boardGapMM", rim);
      value("floorGapMM", flag);
      value("hearthGapMM", edge);
      if (active) {
        if (h.y > 0.78) value("slapGapMM", skin);
        else value("slapGapMM", flag);
      }
    }
  };
}
