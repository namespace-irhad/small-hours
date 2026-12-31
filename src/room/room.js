import { BackSide, BoxGeometry, DataTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector2 } from "three";
import { asset, loadAll } from "../render/load.js";
import { CANDLE } from "../layout.js";
import { FOOD } from "../plan/kitchen.js";
import { roomMaterial, shared } from "./material.js";
import { candleFlame } from "./fire.js";
import { nightSky } from "./night.js";
import light from "./light.json";
import roomModel from "../../assets/models/room.glb.gz";
import foodModel from "../../assets/models/food.glb.gz";
import floorColor from "../../assets/textures/room-floor-color.webp";
import floorShape from "../../assets/textures/room-floor-shape.webp";
import plasterColor from "../../assets/textures/room-plaster-color.webp";
import plasterShape from "../../assets/textures/room-plaster-shape.webp";
import earthColor from "../../assets/textures/room-earth-color.webp";
import earthShape from "../../assets/textures/room-earth-shape.webp";
import brickColor from "../../assets/textures/room-brick-color.webp";
import brickShape from "../../assets/textures/room-brick-shape.webp";
import plankColor from "../../assets/textures/room-plank-color.webp";
import plankShape from "../../assets/textures/room-plank-shape.webp";
import woodColor from "../../assets/textures/room-wood-color.webp";
import woodShape from "../../assets/textures/room-wood-shape.webp";
import barkColor from "../../assets/textures/room-bark-color.webp";
import barkShape from "../../assets/textures/room-bark-shape.webp";
import endColor from "../../assets/textures/room-end-color.webp";
import endShape from "../../assets/textures/room-end-shape.webp";
import sackColor from "../../assets/textures/room-sack-color.webp";
import sackShape from "../../assets/textures/room-sack-shape.webp";
import ashColor from "../../assets/textures/room-ash-color.webp";
import ashShape from "../../assets/textures/room-ash-shape.webp";
import goodsColor from "../../assets/textures/room-goods-color.webp";
import goodsShape from "../../assets/textures/room-goods-shape.webp";
import chestColor from "../../assets/textures/room-chest-color.webp";
import chestShape from "../../assets/textures/room-chest-shape.webp";
import smallColor from "../../assets/textures/room-small-color.webp";
import smallShape from "../../assets/textures/room-small-shape.webp";
import foodColor from "../../assets/textures/food-color.webp";
import foodShape from "../../assets/textures/food-shape.webp";
import closeColor from "../../assets/textures/food-close-color.webp";
import closeShape from "../../assets/textures/food-close-shape.webp";
import grainPicture from "../../assets/textures/room-grain.webp";
import fireLight from "../../assets/textures/room-light-fire.webp";
import coldLight from "../../assets/textures/room-light-cold.webp";

// The live lamps the baked light was made with. Their colour is linear and their
// strength in candela. Change one here and its baked share is wrong.
export const LAMPS = light.lamps;
// name: colour, shape, how often the fine grain repeats in one repeat of the picture
const SETS = {
  floor: [floorColor, floorShape, 9], plaster: [plasterColor, plasterShape, 16], earth: [earthColor, earthShape, 4, 0.65], brick: [brickColor, brickShape, 6], plank: [plankColor, plankShape, 0],
  wood: [woodColor, woodShape, 3], bark: [barkColor, barkShape, 4], end: [endColor, endShape, 2], sack: [sackColor, sackShape, 0],
  ash: [ashColor, ashShape, 5], goods: [goodsColor, goodsShape, 5], chest: [chestColor, chestShape, 12], small: [smallColor, smallShape, 3], food: [foodColor, foodShape, 9], bread: [closeColor, closeShape, 0],
};
const pixel = (r, g, b) => { const map = new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); map.needsUpdate = true; return map; };

export async function loadRoom() {
  const names = Object.keys(SETS);
  const [model, meals, colors, shapes, plain] = await Promise.all([
    asset(roomModel), asset(foodModel), loadAll(names.map((n) => SETS[n][0])), loadAll(names.map((n) => SETS[n][1])), loadAll([grainPicture, fireLight, coldLight]),
  ]);
  for (const map of colors) map.colorSpace = SRGBColorSpace;
  for (const map of [...colors, ...shapes, plain[0]]) { map.wrapS = map.wrapT = RepeatWrapping; map.anisotropy = 8; }
  [shared.uGrain.value, shared.uFireLight.value, shared.uColdLight.value] = plain;
  shared.uTops.value = new Vector2(light.fire, light.cold);
  shared.uFlame.value.set(CANDLE.x, CANDLE.y, CANDLE.z);
  const maps = Object.fromEntries(names.map((n, i) => [n, { map: colors[i], shape: shapes[i], grain: SETS[n][2], relief: SETS[n][3] }]));
  maps.ember = maps.bark;
  maps.misc = { map: pixel(255, 255, 255), shape: pixel(128, 128, 255) };

  const object = new Group(), food = new Map();
  for (const mesh of [...model.children]) {
    if (mesh.name === "shadow") { object.add(mesh); continue; }
    mesh.material = roomMaterial(maps[mesh.name]);
    // The fire's light stands right among its own logs.
    // Small and flat things only cost there: their contact shade is baked.
    mesh.castShadow = ["plaster", "brick", "wood", "bark", "end", "sack", "goods", "chest"].includes(mesh.name);
    mesh.receiveShadow = true;
    object.add(mesh);
  }
  for (const { name, at } of FOOD) {
    const piece = new Group(), mesh = meals.getObjectByName(name);
    mesh.material = roomMaterial({ ...(name.startsWith("crust") ? maps.bread : maps.food), fill: light.food[name] });
    mesh.castShadow = mesh.receiveShadow = true;
    piece.name = name;
    piece.add(mesh);
    piece.position.set(...at);
    food.set(name, piece);
    object.add(piece);
  }
  const night = nightSky();
  const candle = candleFlame();
  object.add(night.object, candle.object);
  object.traverse((o) => { o.updateMatrixWorld(); });

  let time = 0;
  const room = {
    object, food, lamps: LAMPS, maps, fill: [0, 1].map((i) => [0, 1, 2].map((c) => FOOD.reduce((s, f) => s + light.food[f.name][i][c], 0) / FOOD.length)), fireGlow: (value) => (shared.uGlow.value = value),
    burns: 1, // 0: the candle on the table is out
    candle: 1, // how bright the candle is now, for its live light
    update(dt, fire) {
      time += dt;
      shared.uTime.value = time;
      night.update(time);
      shared.uFire.value = fire;
      shared.uGlow.value = 0.55 + 0.45 * fire;
      room.candle = shared.uCandle.value = candle.update(time) * room.burns;
      candle.object.visible = room.burns > 0.05;
    },
  };
  return room;
}
