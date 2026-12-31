// Build a separate local working tree out of exact snapshots. Never checkout,
// merge, commit, push or overwrite any working branch.
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { fitFloor, fitWornBag, withPoseCall } from "./hearth-worn.mjs";
import { fitHands } from "./hearth-context.mjs";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const run = (args, options = {}) => execFileSync("git", args, { cwd, maxBuffer: 64 * 1024 * 1024, ...options });
const sha = (ref) => run(["rev-parse", "--verify", "--end-of-options", ref + "^{commit}"]).toString().trim();
const base = sha("d12b0b2203dc235f712e1566465571b2ba6959e8");
const snapshots = {
  hearth: sha(process.argv[4] ?? "HEAD"),
  adventures: sha(process.argv[2] ?? "origin/feat/small-hours-adventures"),
  motion: sha(process.argv[3] ?? "origin/feat/small-hours-motion"),
};
if (process.argv[5]) snapshots.character = sha(process.argv[5]);
console.table(snapshots);
for (const id of Object.values(snapshots)) run(["merge-base", "--is-ancestor", base, id]);
const path = join(mkdtempSync(join(tmpdir(), "small-hours-")), "check");
run(["worktree", "add", "--detach", path, snapshots.hearth]);
console.log("Disposable checkout", path);
for (const [track, id] of Object.entries(snapshots)) {
  if (track === "hearth") continue;
  console.log("Applying", track, id);
  const input = run(["diff", "--binary", "--no-ext-diff", "--no-renames", base, id, "--"]);
  if (!input.length) continue;
  const apply = (exclude = []) => run(["apply", "--whitespace=nowarn", ...exclude.map(f => "--exclude=" + f), "-"], { cwd: path, input });
  const figure = (sha) => run(["show", sha + ":src/figure/figure.js"]).toString();
  if (track === "character" && fitHands(path, run, base, snapshots, apply)) continue;
  if (track === "character") withPoseCall(path, figure(base), figure(id), apply);
  else apply();
}
fitFloor(path);
fitWornBag(path);
console.log("Run npm ci, npm run build and npm run hearth inside", path);
