// loadWalker(): the body, its skin and clothes, the lantern and its light, ready for the scene.
import { Group, PointLight, Vector3 } from "three";
import model from "../../assets/walker/walker.glb.gz";
import lanternModel from "../../assets/walker/lantern.glb.gz";
import { asset } from "../render/load.js";
import { makeBody } from "./body.js";
import { dress } from "./look.js";
import { drift, min } from "./maths.js";
export { LIMITS, makeSteer } from "./steer.js";
export async function loadWalker(options) {
  const [him, lantern] = await Promise.all([asset(model), asset(lanternModel)]), object = new Group(), body = makeBody(him, options), look = await dress(him, lantern), light = new PointLight(0xff9a4a, 1, 0, 2), flame = lantern.getObjectByName("flame");
  object.add(him, lantern, light); object.traverse((o) => (o.userData.moves = true)); light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.camera.near = 0.24 /* the hand that holds it would black out his own face */; light.shadow.camera.far = 7; light.shadow.bias = -0.002; light.shadow.normalBias = 0.012; light.shadow.radius = 4;
  const move = body.update, place = body.place, at = new Vector3(), was = new Vector3();
  let t = 0, low = 1;
  body.object = object;
  body.lantern = lantern;
  body.light = light;
  body.look = look;
  body.power = 1.1;

  function illuminate(dt) {
    body.hangLamp(lantern);
    lantern.updateMatrixWorld(true);
    body.lamp(at);
    // A draught when it swings. Tallow burns uneasily even at rest.
    const wind = dt ? min(1, at.distanceTo(was) / dt / 1.2) : 0;
    was.copy(at);
    low += (1 - 0.3 * wind - low) * min(1, dt * 7);
    const glow = low * (0.93 + 0.05 * drift(t * 7, 1) + 0.035 * drift(t * 17, 4));
    light.position.copy(at);
    light.intensity = body.power * glow;
    flame.scale.set(1, 1, 1);
    flame.position.y = 0;
    look.lamp(at, glow);
    look.shine(0.6);
  }
  body.place = m => {
    t = 0;
    low = 1;
    place(m);
    illuminate(0);
  };
  body.update = (dt, m) => {
    move(dt, m);
    t += dt;
    illuminate(dt);
    return body;
  };
  return body;
}
