// Scope the model/texture imports to this module graph, then remove the
// hooks. Node 22.15+ or 24. The browser build uses its real asset pipeline.
import { registerHooks } from "node:module";
const relative = path => new URL(path, import.meta.url).href;

let models;
async function player() {
  const adapter = relative("./no-pixels.mjs");
  const loader = relative("../../src/render/load.js");
  const art = relative("../../assets/");
  const hooks = registerHooks({
    resolve(id, context, next) {
      const r = next(id, context);
      return r.url === loader ? { ...r, url: adapter } : r;
    },
    load(url, context, next) {
      if (url.startsWith(art) && /\.(gz|webp)$/.test(url))
        return { format: "module", source: "export default " + JSON.stringify(url), shortCircuit: true };
      return next(url, context);
    },
  });
  try {
    const [{ loadHands }, { loadFigure }, { loadGoods }, { loadThings }, { thiefActor }] = await Promise.all([
      import("../../src/hands/hands.js"), import("../../src/figure/figure.js"),
      import("../../src/goods.js"), import("../../src/stash.js"), import("./thief.js"),
    ]);
    return { loadHands, loadFigure, loadGoods, loadThings, thiefActor };
  } finally {
    hooks.deregister();
  }
}

export function rigLoaders() { return models ??= player(); }
