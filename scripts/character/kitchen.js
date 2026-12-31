// Load just the tabletop, without baking any of the kitchen into the rig.
// Keep the same groups, transforms and food.dress replacement as play.js.
import { Group, SRGBColorSpace } from "three";
import { FOOD } from "../../src/plan/kitchen.js";
import { roomMaterial } from "../../src/room/material.js";
import { asset, loadAll } from "../../src/render/load.js";
import foodModel from "../../assets/models/food.glb.gz";
import foodColor from "../../assets/textures/food-color.webp";
import foodShape from "../../assets/textures/food-shape.webp";
import closeColor from "../../assets/textures/food-close-color.webp";
import closeShape from "../../assets/textures/food-close-shape.webp";

export async function kitchen() {
  const [model, [c, n, c2, n2]] = await Promise.all([
    asset(foodModel), loadAll([foodColor, foodShape, closeColor, closeShape], false),
  ]);
  c.colorSpace = c2.colorSpace = SRGBColorSpace;
  const fill = [[.004, .0015, .0004], [.006, .005, .006]];
  return FOOD.map(({ name, at }) => {
    const group = new Group(), mesh = model.getObjectByName(name);
    const crust = name.startsWith("crust");
    mesh.material = roomMaterial({ map: crust ? c2 : c, shape: crust ? n2 : n, fill });
    mesh.castShadow = mesh.receiveShadow = true;
    group.name = name;
    group.add(mesh);
    group.position.set(...at);
    return [name, group];
  });
}
