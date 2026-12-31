import * as T from "three";
import { dimensions } from "../grid.js";
import { POCKETS } from "../catalog.js";
import { LAYER, brass, cord, workshop } from "./workshop.js";
import { studies } from "./pocket.js";

const { width, height } = POCKETS.drawer;
const w = .121 / width, h = .112 / height;

// The same turned, stacked and pinned finds as the player's sheet. Draw
// each kind of brasswork together, even for a drawer full of split stacks.
export function trays(d, coat) {
  const surface = workshop(coat, 930);
  surface.box([0, .031, -.05], [.127, .003, .12], 0x3f5451, "sack", 0);
  const objects = surface.add(new T.Group());
  objects.name = "Under the lid";
  const groups = new Map(), study = studies(coat);
  const trim = workshop(coat, 331);
  trim.knob([0, 0, 0], .0011, brass, "metal", [], 6);
  trim.knob([0, 0, 0], [.002, .0024, .002], cord, "paint", [], 8);
  const [bead, pin] = trim.assemble("Pins").children;
  const mark = new T.Matrix4();
  for (let i = 0; i <= width; i++) {
    const x = w * (i - width / 2);
    surface.rod([x,.0325,-.106], [x,.0325,.006], .00035, 0xb89961, "paint", .00032, 4);
  }
  for (let j = 0; j <= height; j++) {
    const z = h * (j - height / 2) - .05;
    surface.rod([-.061,.0325,z], [.061,.0325,z], .00038, 0xb89961, "paint", .00032, 4);
  }
  const insert = d.add(surface.assemble("Green baize"));
  const springs = [];
  for (const x of [-.043, .043]) {
    const bow = workshop(coat, 439);
    bow.wire([[x,.0,-.012],[x,.033,-.048],[x,0,-.094]], .002, brass, "metal", 8, 5);
    springs.push(d.add(bow.assemble("Spring"), [0,.03,0]));
  }
  function place(o, matrix) {
    if (!groups.has(o.geometry)) {
      const batch = new T.InstancedMesh(o.geometry, o.material,
        width * height * (o === bead ? 4 : 1));
      batch.count = 0;
      batch.name = o.parent.name;
      batch.layers.set(LAYER);
      batch.receiveShadow = true;
      objects.add(batch);
      groups.set(o.geometry, batch);
    }
    const batch = groups.get(o.geometry);
    batch.setMatrixAt(batch.count++, matrix);
  }

  let before;
  return (grid, slide) => {
    // Two bent leaves lift the cloth just short of the underside of the
    // cabinet. Low finds would otherwise disappear behind the front lip.
    const lift = T.MathUtils.smoothstep(slide, .019, .108);
    insert.position.y = .045 * lift;
    insert.visible = slide > .02;
    for (const bow of springs) {
      bow.visible = lift > .04;
      bow.scale.y = 1.36 * lift;
    }
    if (!insert.visible || before === grid) return;
    before = grid;
    for (const batch of groups.values()) batch.count = 0;
    grid.forEach((part, i) => {
      if (!part) return;
      const [cols, rows] = dimensions(part);
      const x = (i % width + cols / 2 - width / 2) * w;
      const z = (Math.floor(i / width) + rows / 2 - height / 2) * h - .05;
      const piece = study(part, w * cols, h * rows);
      piece.position.set(x, .033, z);
      piece.updateMatrixWorld();
      piece.traverse(o => { if (o.isMesh) place(o, o.matrixWorld); });
      const left = x - .5 * w * cols + .0023, lip = z + .5 * h * rows - .002;
      if (part.kept) place(pin, mark.makeTranslation(left, .0342, lip));
      for (let j = 1; j < part.quantity; ++j) place(bead, mark.makeTranslation(left + .003*j, .0338, lip));
    });
    for (const batch of groups.values()) {
      batch.visible = batch.count > 0;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.visible) batch.computeBoundingSphere();
    }
  };
}
