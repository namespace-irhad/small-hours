// node scripts/build.cjs [entry.js shell.html out.html]. Packs everything into one page.
const fs = require("fs"), path = require("path");
const [entry = "src/main.js", shell = "src/game.html", out = "Game.html"] = process.argv.slice(2);
const types = { ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const carried = new Map();
const assets = {
  name: "assets",
  setup(build) {
    // Use the same optional open-sack presenter for a visiting thief. The
    // one-file House build has no dependency on the other level sources.
    const bag = path.resolve("src/adventures/view/bag.js");
    build.onResolve({ filter: /^hearth:travel$/ }, () => fs.existsSync(bag)
      ? { path: bag } : { path: "absent", namespace: "hearth" });
    build.onLoad({ filter: /^absent$/, namespace: "hearth" }, () => ({ contents: "export const travellingBag = null;" }));
    // Only the separate inspection sack needs a second, unmodified copy
    // of the panel geometry. Avoid embedding that asset in a worn-sack build.
    build.onResolve({ filter: /^hearth:mouth$/ }, () => fs.readFileSync("src/stash.js", "utf8").includes("mouth.glb.gz")
      ? { path: path.resolve("assets/stash/mouth.glb.gz") } : { path: "worn", namespace: "hearth" });
    build.onLoad({ filter: /^worn$/, namespace: "hearth" }, () => ({ contents: "export default null;" }));
    // The rooms: ROOMS="hall=next/hall/out,..." or each next/<room>/out that is finished.
    build.onResolve({ filter: /^house:files$/ }, () => ({ path: "files", namespace: "house" }));
    build.onLoad({ filter: /.*/, namespace: "house" }, () => {
      const at = Object.fromEntries((process.env.ROOMS ?? "").split(",").filter(Boolean).map((r) => r.split("="))), list = {};
      for (const [room, dir] of Object.entries(at)) {
        list[room] = fs.readdirSync(dir).filter((f) => f.startsWith(room) && /\.(gz|webp|json)$/.test(f));
        for (const f of list[room]) carried.set(`${room}/${f}`, `<script type="text/plain" data-asset="${room}/${f}">${fs.readFileSync(path.join(dir, f), "base64")}</script>`);
      }
      return { contents: "export default " + JSON.stringify(list) };
    });
    build.onLoad({ filter: /\.(gz|mp3|wav|png|jpg|webp)$/ }, (file) => {
      const name = path.relative("assets", file.path).split(path.sep).join("/"),
        type = types[path.extname(name)];
      carried.set(name, `<script type="text/plain" data-asset="${name}">${fs.readFileSync(file.path, "base64")}</script>`);
      return {
        contents: `import { bytes, picture } from "./src/asset.js"; export default ${type ? `picture("${name}", "${type}")` : `bytes("${name}")`};`,
        resolveDir: process.cwd(),
      };
    });
  },
};
require("esbuild").build({ entryPoints: [entry], bundle: true, minify: true, write: false, plugins: [assets] })
  .then(({ outputFiles }) => {
    const js = outputFiles[0].text, wide = /.{0,40}[^\x00-\xff].{0,20}/.exec(js);
    if (wide) throw Error("Write this character as \\u....: " + wide[0]);
    fs.writeFileSync(out, fs.readFileSync(shell, "utf8")
      .replace("<!--FIRST-->", () => (fs.existsSync("assets/first.webp") ? `<img id="first" alt="Small Hours" src="data:image/webp;base64,${fs.readFileSync("assets/first.webp", "base64")}">` : ""))
      .replace("<!--ASSETS-->", () => [...carried.values()].join("\n"))
      .replace("/*GAME*/", () => js));
    console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + " MB");
  })
  .catch((e) => { console.error(e.message); process.exit(1); });
