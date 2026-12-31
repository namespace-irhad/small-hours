// Apply only disjoint edits in the two known, shared presentation files.
// Git's normal three lines of context can overlap even when no edited line
// does. Reconstruct each author's file first, then verify every insertion and
// removal by position in the SAME base. Never guess on a true line conflict.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const split = s => s.split(/(?<=\n)/);
function edits(diff, text) {
  const lines = split(text);
  return [...diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map((match) => {
    const [, before, n = "1", after, m = "1"] = match;
    const at = Number(before) - (n === "0" ? 0 : 1);
    const start = Number(after) - (m === "0" ? 0 : 1);
    return { at, end: at + Number(n), put: lines.slice(start, start + Number(m)).join("") };
  });
}

function assemble(file, base, pieces) {
  const lines = split(base), output = [];
  let at = 0, previous;
  for (const edit of pieces.sort((a, b) => a.at - b.at || a.end - b.end)) {
    if (edit.at === previous?.at && edit.end === previous.end && edit.put === previous.put) continue;
    if (edit.at < at || edit.at === previous?.at && edit.end === previous.end)
      throw Error("Both tracks change " + file + " at base line " + (edit.at + 1) + ". Review their shared call.");
    output.push(...lines.slice(at, edit.at), edit.put);
    previous = edit;
    at = edit.end;
  }
  return output.join("") + lines.slice(at).join("");
}

export function joinEdits(file, base, sources) {
  const all = [];
  for (const { diff, text } of sources) {
    const part = edits(diff, text);
    if (assemble(file, base, part) !== text) throw Error("Incomplete context for " + file);
    all.push(...part);
  }
  return assemble(file, base, all);
}

const parts = ["src/figure/figure.js", "src/hands/hands.js"];

export function fitHands(path, run, base, { motion, character }, apply) {
  const read = (ref, f) => run(["show", ref + ":" + f]).toString();
  const hands = parts[1];
  // Earlier pairs are handled by the ordinary patch or the old pose adapter.
  if (!read(motion, hands).includes("api.attach = attach;") || !read(character, hands).includes("api.tapeGrip")) return false;
  const patches = parts.map((file) => {
    const location = join(path, file);
    if (readFileSync(location, "utf8") !== read(motion, file))
      throw Error("A third track has changed " + file);
    const sources = [motion, character].map(ref => ({
      text: read(ref, file),
      diff: run(["diff", "--no-ext-diff", "--no-color", "-U0", base, ref, "--", file]).toString(),
    }));
    let text = joinEdits(file, read(base, file), sources);
    // Motion's restPose already places the hand with bagArm.grasp on the
    // physical hem. Character's optional takeTape would place it twice.
    // Keep Character's own inspection grip, mesh, strap and hand solver.
    if (file === hands && text.includes("bagArm.grasp(") && text.includes("takeTape(hand,")) {
      const hook = "if (hand !== left || !bag.object.visible";
      if (text.split(hook).length !== 2) throw Error("Check Character's optional tape support.");
      text = text.replace(hook, "if (api.attach || hand !== left || !bag.object.visible");
    }
    // Character's fit() also prepares the wall planes used by belt.press().
    // Give that fitting its own vector. Writing directly over Motion's
    // measured hip here moves the supporting arm into the bent thigh.
    if (file === hands && text.includes("bagArm.lower(") && text.includes("bag.fit(hip, body,")) {
      const start = "const bagArm = bearing(), motion = bagArm.move;";
      if (text.split(start).length !== 2 || text.split("bag.fit(hip, body,").length !== 2)
        throw Error("Check the shared sack bearing before applying Character.");
      text = text.replace(start, start + "\n  const clothFit = V();")
        .replace("bag.fit(hip, body,", "bag.fit(clothFit.copy(hip), body,");
    }
    return { location, text };
  });
  apply(parts);
  for (const { location, text } of patches) writeFileSync(location, text);
  console.log("Used Motion for the grip and hip, Character for cloth, wall contact and inspection");
  return true;
}
