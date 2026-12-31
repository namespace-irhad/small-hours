// Node 24 test adapter. No canvas or mock bones. Decode the actual compressed
// geometry, leaving only image pixels and Web Worker setup to browser tests.
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";

export function nodeAssets() {
  return registerHooks({
    load(url, context, next) {
      let source;
      if (/\.gz$/.test(url)) {
        source = 'import {readFileSync} from "node:fs"; export default new Uint8Array(readFileSync(new URL(import.meta.url)))';
      } else if (/\.webp$/.test(url)) {
        source = "export default import.meta.url";
      } else if (url.endsWith("/src/render/pictures.js")) {
        source = 'import {Texture} from "three"; export const loadAll = async files => files.map(() => new Texture())';
      } else if (url.endsWith("/src/render/load.js")) {
        source = readFileSync(new URL(url), "utf8").replace("MeshoptDecoder.useWorkers?.(2);", "");
      } else return next(url, context);
      return { format: "module", source, shortCircuit: true };
    },
  });
}
