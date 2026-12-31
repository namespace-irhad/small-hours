// Join the older traveller to the optional worn sack, or the newer traveller
// to Character's own per-game inspectors. Operate only in the detached tree.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function replace(text, marker, value) {
  if (text.split(marker).length !== 2) throw Error("Check the worn sack bridge at " + marker);
  return text.replace(marker, value);
}

// Character puts the cloth dip immediately before the original pose call,
// and the fitted shirt after it. Motion replaced that one call, leaving
// the surrounding code alone. Reuse both authors' exact lines. Only expose
// the old context in this throwaway tree while applying Character's diff.
export function withPoseCall(checkout, base, character, apply) {
  const filename = join(checkout, "src/figure/figure.js");
  const current = readFileSync(filename, "utf8");
  const original = base.match(/^      pose\.update\(dt, \{ eye, .*?\}\);$/m)?.[0];
  const motion = current.match(/^      pose\.update\(dt, \{\n(?:        .*\n)+      \}\);$/m)?.[0];
  if (!original || !motion || !character.includes(original)) return apply();
  writeFileSync(filename, replace(current, motion, original));
  try {
    apply();
  } finally {
    const result = readFileSync(filename, "utf8");
    writeFileSync(filename, replace(result, original, motion));
  }
  console.log("Preserved Motion’s pose call between Character’s inspection and shirt updates");
}

// The two new places already provide the two queries used by createPose.
// Keep each figure's existing gait, grip and pose solver. Route its queries
// to the active collision floor, including the 16 mm sill on the salt bed.
export function fitFloor(checkout) {
  const away = join(checkout, "src/adventures/index.js");
  if (!existsSync(away) || !readFileSync(away, "utf8").includes("game.footing")) return false;
  const filename = join(checkout, "src/figure/figure.js");
  const source = readFileSync(filename, "utf8");
  if (source.includes("game.footing")) return false;
  const pose = "const pose = createPose(createGround(BOXES))";
  const frame = "update(dt, camera, game, input, calm = 1) {";
  const queries = replace(source, pose, [
    "const houseFloor = createGround(BOXES);",
    "  let floor = houseFloor;",
    "  const pose = createPose({ ground: (...p) => floor.ground(...p), face: (...p) => floor.face(...p) })",
  ].join("\n"));
  writeFileSync(filename, replace(queries, frame, frame + "\n      floor = game.footing ?? houseFloor;"));
  console.log("Linked each figure to the active footing in the disposable checkout");
  return true;
}

export function fitWornBag(checkout) {
  const traveller = join(checkout, "src/adventures/view/bag.js");
  const stash = join(checkout, "src/stash.js");
  if (!existsSync(traveller)) return false;
  const away = readFileSync(traveller, "utf8"), home = readFileSync(stash, "utf8");
  if (away.includes("return wornBag(") || away.includes("openTravelBag(")) return false;
  const kit = "export function travellingBag(kit, root, state, g, food) {";
  const entry = "export function travellingBag(root, state, g, food) {";
  const newer = away.includes(kit);
  const worn = home.includes("travelling(root, controls, g, props");
  const mounted = home.includes("travelling(root, controls, g, props, adapters)") &&
    away.includes("import { site }") && newer;
  let bag = away;
  if (newer || worn) {
    if (!existsSync(join(checkout, "src/hearth/travel-bag.js"))) throw Error("Use a Hearth ref with the paired fittings bridge.");
    const head = newer ? kit : entry;
    const args = newer ? "kit, root, state, g, food, fittings" + (mounted ? ", site" : "") : "null, root, state, g, food";
    bag = replace(away, head, 'import { openTravelBag } from "../../hearth/travel-bag.js";\n' + head +
      "\n  const sewn = openTravelBag(" + args + ");\n  if (sewn) return sewn;");
  }
  if (!worn && home.includes("state.inspection = inspection(state)") && away.includes("nest.children[1]")) {
    if (!existsSync(join(checkout, "src/hearth/worn.js"))) throw Error("Use a Hearth ref with the worn bag adapter.");
    const head = newer ? kit : entry;
    bag = replace(bag, head, 'import { wornBag } from "../../hearth/worn.js";\n' + head +
      "\n  if (state.stash.inspection) return wornBag(root, state, g, food);");
    const options = replace(home, "createStash({ things, scene, food, house, hands, input })",
      "createStash({ things, scene, food, house, hands, input, landing })");
    const inspector = replace(options, "const search = settler([...BOXES, ...WALLS]);",
      "const search = landing ?? settler([...BOXES, ...WALLS]);");
    writeFileSync(stash, inspector);
  }
  if (bag === away) return false;
  writeFileSync(traveller, bag);
  console.log("Linked both inspectors to the active floor in the disposable checkout");
  return true;
}
