// Independent witnesses for the thief. Read the deformed skin rather
// than reusing the hand solver's contact samples or the cloth anchors.
import { Matrix4, Vector3 } from "three";
import { intersections } from "./intersections.js";
import { shapeOf } from "../../src/hands/shape.js";

export const touchLimits = {
  fingerFloorMM: [-0.5, Infinity], kneeFloorMM: [-0.5, Infinity],
  sleeveFloorMM: [-0.5, Infinity], hemGapMM: [0, 3],
  gripGapMM: [0, 2], pairGapMM: [0, 3], objectDepthMM: [0, 1],
  headDepthMM: [0, 0.6], clothDepthMM: [0, 1.5], sleeveDepthMM: [0, 1.5],
  knobGapMM: [0, 1.5], knobPairMM: [0, 2], braceGapMM: [0, 1.5],
  dishSpeed: [0, 7.5], dishSwitch: [0, 0.22],
};

function select(mesh, pattern, cell, inside = () => true) {
  const { skinWeight, skinIndex } = mesh.geometry.attributes;
  const cells = new Set(), table = { L: [], R: [] }, pt = new Vector3();
  const names = mesh.skeleton.bones.map(o => o.name.match(pattern));
  for (let i = 0; i < skinIndex.count; ++i) {
    let best = 0, name;
    for (let j = 0; j < 4; ++j) {
      const w = skinWeight.getComponent(i, j);
      if (w <= best) continue;
      name = names[skinIndex.getComponent(i, j)];
      best = w;
    }
    if (!name) continue;
    mesh.getVertexPosition(i, pt).applyMatrix4(mesh.matrixWorld);
    if (!inside(pt)) continue;
    const digit = +(name[1] ?? 0);
    if (cell) {
      const region = name[0] + "/" + pt.toArray().map(x => Math.floor(x / cell)).join("/");
      if (cells.has(region)) continue;
      cells.add(region);
    }
    table[name[2]].push({ digit, i });
  }
  if (!table.L.length || !table.R.length) throw Error("Empty " + mesh.name + " patch");
  return { table, point(i) { return mesh.getVertexPosition(i, pt).applyMatrix4(mesh.matrixWorld); } };
}

function above(patch, s, ground) {
  let y = Infinity;
  for (const { i } of patch.table[s]) {
    const p = patch.point(i);
    y = Math.min(y, p.y - ground(p.x, p.z));
  }
  return y * 1000;
}

export function touchReader(figure, hands, dense = false, name) {
  const collide = name ? intersections(figure, hands, dense) : null;
  const fingers = select(hands.object.getObjectByName("arms"), /^(?:f([1-5])\d|hand|m4|m5)_([LR])$/, dense ? 0 : 0.00175);
  const sleeves = select(hands.object.getObjectByName("sleeves"), /^(?:fore([12])|arm[12])_([LR])$/, dense ? 0 : 0.0028);
  const knees = select(figure.object.getObjectByName("cloth"), /^(?:shin|thigh)()_([LR])$/, dense ? 0 : 0.0025,
    p => p.y > 0.031 && p.y < 0.067);
  const at = figure.at, b = hands.bones;
  const back = new Matrix4(), local = new Vector3(), lip = new Vector3();
  const lidCheck = name === "pie" ? intersections(figure, hands, dense) : null;
  const lidLocal = new Matrix4();
  let shape, rim, lid, knob;
  return (m, game, item, ground) => {
    const p = game.player, y = p.y;
    const a = p.act, u = a?.t;
    const kind = a?.kind;
    const taking = kind === "loot" && u >= 0.23 && u <= 0.76;
    const lowering = hands.task?.vessel?.down ?? 0;
    const holding = p.carrying && !p.carrying.dragging;
    const pull = p.carrying?.dragging && item?.visible && !item.userData.end;
    const vessel = name === "nuts" || name === "pie" || name === "honey";
    const grip = item?.visible && (taking || holding || lowering || pull || kind === "seize" && u >= (vessel ? 0.26 : 0.54));
    const lift = taking && u >= 0.381 && u <= 0.695;
    const cover = kind === "lid";
    const test = !!grip || cover;
    // Wait for the hand to take the burden before inspecting its grip.
    // This condition also works with the earlier motion as the control.
    const bearing = game.body.hasSack && p.load > 0.76 && !a && !p.carrying && !p.climbing
      && !game.body.slip && (hands.task?.hold ?? 1) > 0.99;
    if (cover) {
      lid ??= item.children[1];
      knob ??= shapeOf(lid);
      rim ??= shapeOf(item.children[0]);
      back.copy(item.children[0].matrixWorld).invert();
      lidLocal.copy(lid.matrixWorld).invert();
      collide?.(m, rim, back);
      lidCheck?.(m, knob, lidLocal);
    } else if (test) {
      // Honey leans inside its placement node. The animated first
      // link of a string moves relative to all the others.
      const solid = item.userData.lean || item.userData.end ? item.children[0] : item;
      shape ??= shapeOf(solid);
      back.copy(solid.matrixWorld).invert();
      collide?.(m, shape, back);
    }
    if (bearing) hands.bagHem(-1.97, lip);
    for (const s of ["L", "R"]) {
      const knee = at["shin_" + s], fore = b["fore1_" + s], wrist = b["hand_" + s];
      const hand = hands.hands[s === "L" ? "left" : "right"];
      if (knee.y - y < 0.035 && !p.climbing) m.row("kneeFloorMM", above(knees, s, ground), s);
      if (Math.min(fore.y, wrist.y) - y < 0.018 && !p.climbing)
        m.row("sleeveFloorMM", above(sleeves, s, ground), s);
      const hem = bearing && s === "L", low = wrist.y - y < 0.034 && !p.climbing;
      if (hand.target) m.row("targetErrorMM", hand.target.p.distanceTo(wrist) * 1000, s);
      if (!low && !hem && !test) continue;
      let gap = Infinity, floor = Infinity, depth = 0;
      const digits = [Infinity, Infinity, Infinity, Infinity, Infinity, Infinity];
      for (const { i, digit } of fingers.table[s]) {
        const v = fingers.point(i);
        if (low) floor = Math.min(floor, v.y - ground(v.x, v.z));
        if (hem) gap = Math.min(gap, v.distanceToSquared(lip));
        if (test) {
          local.copy(v).applyMatrix4(back);
          let d;
          if (cover) {
            const base = rim.away(local);
            const top = knob.away(local.copy(v).applyMatrix4(lidLocal));
            depth = Math.max(depth, -base, -top);
            d = s === "R" ? top : base;
          } else d = shape.away(local) * item.scale.x;
          depth = Math.max(depth, -d);
          digits[digit] = Math.min(digits[digit], Math.abs(d));
        }
      }
      if (hem) m.row("hemGapMM", Math.sqrt(gap) * 1000, s);
      if (low) m.row("fingerFloorMM", floor * 1000, s);
      if (test) {
        const [first, second] = digits.sort((a, b) => a - b);
        m.row("surfaceMM", first * 1000, s);
        m.row("objectDepthMM", depth * 1000, s);
        if (cover && s === "R" && u >= 0.292 && u <= 0.463) {
          m.row("knobGapMM", first * 1000);
          m.row("knobPairMM", second * 1000);
        }
        if (cover && s === "L" && u >= 0.252 && u <= 0.33) m.row("braceGapMM", first * 1000);
        if (lift && (s === "R" || u < 0.438) || holding && (!a || u >= 0.7) || lowering && lowering <= 0.81 || pull && hand.key.startsWith("drag") && s === "R") {
          m.row("gripGapMM", first * 1000, s);
          m.row("pairGapMM", second * 1000, s);
          if (lowering) m.row("placeGapMM", first * 1000, s);
          if (hand.target) m.row("wristError", hand.target.q.angleTo(hands.turns["hand_" + s]) * 180 / Math.PI, s);
        }
      }
    }
  };
}
