// What is wet or metal also wants `envMap`: one small picture of the room it is in (see kitchen.js).
// loadGoods(fill) -> Map of name -> Group, to be put beside room.food.
import { Group, SRGBColorSpace, RepeatWrapping } from "three";
import { roomMaterial } from "../room/material.js";
import { asset, loadAll } from "../render/load.js";
import model from "../../assets/food/goods.glb.gz";
import { PICTURES } from "./pictures.js";
import { GOODS } from "./goods.js";

const PARTS = { sausages: [0, 1, 2, 3, 4].map((i) => "sausage-" + i), nuts: ["nuts", "nuts-in"], pie: ["pie", "pie-lid"], "egg-broken": ["egg-shells", "egg-white", "egg-yolk"] };
const LOOSE = { "egg-broken": "pantry", nut: "house", "honey-drop": "pantry" }; // what it leaves behind, and which sheet that wears

export async function loadGoods(fill) {
  const names = Object.keys(PICTURES), [meshes, colors, shapes] = await Promise.all([asset(model), loadAll(names.map((n) => PICTURES[n][0])), loadAll(names.map((n) => PICTURES[n][1]))]);
  for (const map of colors) map.colorSpace = SRGBColorSpace;
  for (const map of [...colors, ...shapes]) (map.wrapS = map.wrapT = RepeatWrapping), (map.anisotropy = 8);
  const goods = new Map(), all = [...GOODS.map((g) => [g.name, g.sheet]), ...Object.entries(LOOSE)];
  for (const [name, sheet] of all) {
    const i = names.indexOf(sheet), group = new Group();
    group.name = name;
    for (const part of PARTS[name] ?? [name]) {
      const mesh = meshes.getObjectByName(part), material = roomMaterial({ map: colors[i], shape: shapes[i], fill });
      if (name === "spoon") material.metalness = 1;
      if (name === "fish") material.metalness = 0.12; // the skin has a gleam of its own colour
      if (part === "egg-white") (material.transparent = true), (material.opacity = 0.42), (material.depthWrite = false);
      if (part === "honey-drop") (material.transparent = true), (material.opacity = 0.8);
      mesh.material = material;
      mesh.castShadow = part !== "egg-white" && part !== "honey-drop";
      mesh.receiveShadow = true;
      // The packer keeps an offset in the mesh itself: what moves is a group round it.
      const holder = new Group();
      holder.name = part;
      holder.add(mesh);
      group.add(holder);
    }
    if (name === "pie") group.children[1].position.y = GOODS.find((g) => g.name === "pie").lid.up;
    group.traverse((o) => (o.userData.moves = true));
    goods.set(name, group);
  }
  return goods;
}
