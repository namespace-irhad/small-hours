// The view follows a floor reach a little in translation. Inspect the
// displacement separately from the game's established lean and player
// input. In a dense pass, ray-test the actual shirt against the coin.
import { Raycaster, Vector3 } from "three";
import { degrees } from "./measure.js";

export const sightLimits = {
  extraTravelMM: [0, 61], extraSpeed: [0, 0.345], extraAcceleration: [0, 4.6],
  tokenX: [0, 0.9], tokenY: [0, 0.9], shirtInView: [0, 0],
};

export function sightReader(actor, dense) {
  const { figure, camera, item } = actor;
  const shirt = figure.object.getObjectByName("cloth");
  const last = new Vector3(), velocity = new Vector3(), previous = new Vector3();
  const direction = new Vector3(), spot = new Vector3();
  const look = camera.quaternion.clone(), ray = new Raycaster();
  let prev = 0;

  return (m, dt, p, frame) => {
    const by = figure.viewOffset;
    if (by) {
      m.row("extraTravelMM", by.length() * 1000);
      if (dt > 0 && frame > 1) {
        velocity.subVectors(by, last).divideScalar(dt);
        m.row("extraSpeed", velocity.length());
        m.row("extraAcceleration", velocity.distanceTo(previous) / ((prev + dt) * 0.5));
        previous.copy(velocity);
      }
      prev = dt;
      last.copy(by);
    }
    if (dt > 0) m.row("gazeRate", look.angleTo(camera.quaternion) * degrees / dt);
    look.copy(camera.quaternion);
    if (p.act?.item?.name !== "coin" || p.act.kind !== "loot" || p.act.t < 0.258 || p.act.t > 0.765 || !item) return;
    camera.updateMatrixWorld();
    spot.set(0, 0.0013, 0).applyMatrix4(item.matrixWorld);
    direction.subVectors(spot, camera.position);
    const distance = direction.length();
    const f = spot.project(camera);
    // 16:9, with the actual gameplay field of view.
    m.row("tokenX", Math.abs(f.x) * camera.aspect * 9 / 16);
    m.row("tokenY", Math.abs(f.y));
    if (!dense || frame % 4) return;
    ray.set(camera.position, direction.normalize());
    ray.near = camera.near;
    ray.far = distance - 0.001;
    m.row("shirtInView", +(ray.intersectObject(shirt, false).length > 0));
  };
}
