import model from "../../assets/models/monster.glb.gz";
import { asset } from "../render/load.js";
import { dress } from "./look.js";
import { makeSleeper } from "./pose.js";

export async function loadMonster(options) {
  const object = await asset(model);
  const look = await dress(object);
  return makeSleeper(object, look, options);
}
