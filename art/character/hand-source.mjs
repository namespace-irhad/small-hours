// Feed the original bind surface to palms.py without a second copy of the
// mesh in the repository. Coordinates are converted from metres to mm there.
import { nodeAssets } from "../../scripts/character/node-assets.mjs";
import { REST } from "../../src/hands/rest.js";

nodeAssets();
const { asset } = await import("../../src/render/load.js");
const { default: model } = await import("../../assets/models/hands.glb.gz");
const object = await asset(model);
object.updateMatrixWorld(true);
const mesh = object.getObjectByName("arms");
const g = mesh.geometry;
const read = a => Array.from({ length: a.count }, (_, i) =>
  Array.from({ length: a.itemSize }, (_, j) => a.getComponent(i, j)));
const bones = mesh.skeleton.bones.map(b => [b.name, b.getWorldPosition(b.position.clone()).toArray()]);
const source = { hand: REST.R, bones, index: [...g.index.array] };
for (const name of ["position", "normal", "uv", "skinIndex", "skinWeight"]) source[name] = read(g.attributes[name]);
process.stdout.write(JSON.stringify(source));
