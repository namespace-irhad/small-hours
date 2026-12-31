// No install beyond npm ci. Use --json to feed the results to a spreadsheet
// or --trace for raw frame channels. Outlier times are seconds into each take.
import { parseArgs } from "node:util";
import { clips } from "./clips.js";
import { walkCheck } from "./walk-check.mjs";
import { sleepCheck } from "./sleep-check.mjs";
import { thiefCheck } from "./thief-check.mjs";

const checks = { walker: walkCheck, sleeper: sleepCheck, thief: thiefCheck };

const { values } = parseArgs({
  options: {
    clips: { type: "string", default: "patrol" },
    rates: { type: "string", default: "60" },
    dense: { type: "boolean" },
    "legs-only": { type: "boolean" },
    quick: { type: "boolean" },
    json: { type: "boolean" },
    trace: { type: "boolean" },
    fail: { type: "boolean" },
    all: { type: "boolean" },
  },
});
const names = Object.hasOwn(checks, values.clips)
  ? Object.keys(clips).filter(name => clips[name].actor === values.clips)
  : values.clips.split(",");
const rates = values.rates.split(",").map(v => /^\d+$/.test(v) ? Number(v) : v);
const pretty = value => Number(value.toPrecision(5));
const at = mark => pretty(mark.value) + " @ " + pretty(mark.time) + (mark.side ? " " + mark.side : "");

for (const name of names) {
  const actor = clips[name]?.actor, check = checks[actor];
  if (!check) throw Error("Unknown take " + name);
  for (const rate of rates) {
    const legsOnly = actor === "thief" && values["legs-only"];
    const result = await check({ name, rate, skin: !values.quick, dense: values.dense, trace: values.trace, legsOnly });
    const rows = Object.entries(result.measures);
    const failed = rows.filter(([, c]) => c.out);
    if (values.fail && failed.length) process.exitCode = 1;
    if (values.json || values.trace) {
      console.log(JSON.stringify(result));
      continue;
    }
    const { frames, events, distance, rigMS } = result;
    console.log(name, rate, "·", frames, "frames ·", pretty(distance), "m ·", events.length, actor === "sleeper" ? "phases ·" : "steps ·",
      pretty(rigMS), "ms/update ·", failed.length, "flagged channels");
    if (result.steady) {
      const rounded = Object.entries(result.steady).map(([k, v]) => [k, v == null ? v : pretty(v)]);
      console.log("Steady interval", Object.fromEntries(rounded));
    }
    if (actor === "thief") console.log(result.noiseSteps, "audible steps ·", result.instanceSteps, "plant records");
    if (legsOnly) console.log("Arms skipped, approximate upper mass");
    if (values.quick) console.log("Skin checks skipped");
    if (values.all || failed.length) {
      const table = (values.all ? rows : failed).map(([channel, c]) => ({
        channel, min: at(c.min), p50: pretty(c.p50), p95: pretty(c.p95), max: at(c.max),
        outside: c.out + "/" + c.n, first: c.first ? at(c.first) : "",
      }));
      console.table(table);
    }
  }
}
