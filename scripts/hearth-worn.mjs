// Compatibility for Character's first worn sack and the older Adventures
// traveller. Operate on the exact throwaway checkout we just assembled.
// No files in the independent branches or working checkout are changed.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function fitWornBag(checkout) {
  const traveller = join(checkout, "src/adventures/view/bag.js");
  const stash = join(checkout, "src/stash.js");
  const adapter = join(checkout, "src/hearth/worn.js");
  if (!existsSync(traveller) || !existsSync(join(checkout, "src/sack-open.js"))) return false;
  const away = readFileSync(traveller, "utf8"), home = readFileSync(stash, "utf8");
  if (!home.includes("state.inspection = inspection(state)") || !away.includes("nest.children[1]") ||
      away.includes("return wornBag(")) return false;
  if (!existsSync(adapter)) throw Error("Use a Hearth ref with src/hearth/worn.js for this sack.");
  const replace = (text, marker, value) => {
    if (text.split(marker).length !== 2) throw Error("Check the worn sack bridge at " + marker);
    return text.replace(marker, value);
  };
  const entry = "export function travellingBag(root, state, g, food) {";
  const bag = replace(away, entry, 'import { wornBag } from "../../hearth/worn.js";\n' + entry +
    "\n  if (state.stash.inspection) return wornBag(root, state, g, food);");
  const options = replace(home, "createStash({ things, scene, food, house, hands, input })",
    "createStash({ things, scene, food, house, hands, input, landing })");
  const inspector = replace(options, "const search = settler([...BOXES, ...WALLS]);",
    "const search = landing ?? settler([...BOXES, ...WALLS]);");
  writeFileSync(traveller, bag);
  writeFileSync(stash, inspector);
  console.log("Linked the worn bag to the active floor in the disposable checkout");
  return true;
}
