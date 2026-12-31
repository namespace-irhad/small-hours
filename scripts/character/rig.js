// Shared actor for the turntable and the measurement script. Run the real
// rig, cloth and packing code against the checked-in game rules. No save.
import { Group, PerspectiveCamera, Scene } from "three";
import { createGame } from "../../src/rules.js";
import { loadHands } from "../../src/hands/hands.js";
import { loadFigure } from "../../src/figure/figure.js";
import { createBody } from "../../src/body.js";
import { createStash, loadThings } from "../../src/stash.js";
import { loadGoods } from "../../src/goods.js";
import { kitchen } from "./kitchen.js";
import { THIEF } from "../../src/layout.js";

export async function rig(seed = 137) {
  const [hands, things, goods, meals] = await Promise.all([loadHands(), loadThings(), loadGoods(), kitchen()]);
  const figure = await loadFigure(hands), body = createBody();
  const scene = new Scene(), game = createGame(seed), player = game.player;
  const camera = new PerspectiveCamera(68, 16 / 9, .006, 14);
  camera.rotation.order = "YXZ";
  const input = { yaw: .1, pitch: -.02, x: 0, z: 0, handX: 0, handY: 0, look: false };
  const food = new Map([...meals, ...goods, ...things]);
  things.dress(food);
  const props = new Group();
  for (const model of food.values()) model.visible = false;
  props.add(...food.values());
  const stash = createStash({ things, food, hands, input, scene: new Scene(), house: {} });
  game.smooth = true;
  Object.assign(player, { x: .76, y: 0, z: 2.735 });
  game.fresh = false;
  game.body.hasSack = true;
  scene.add(hands.object, props);
  let time = 0;

  function step(dt, wish = {}) {
    time += dt;
    if (wish.look && !input.look && !stash.room(player)) throw Error("No place to open the sack");
    Object.assign(input, wish);
    input.over = input.look ? stash.pick : -1;
    game.update(dt, input);
    input.take = input.drop = input.toss = false;
    const b = body.update(dt, game, input.yaw), lean = hands.lean(game, input);
    camera.position.set(player.x, player.y + THIEF.eye + figure.dip(), player.z);
    camera.position.add(b.offset).add(lean.offset);
    camera.rotation.set(input.pitch + b.pitch + lean.pitch, input.yaw + b.yaw + lean.yaw, b.roll);
    stash.lean(camera, game, dt);
    for (const item of game.items) {
      const m = food.get(item.name);
      if (!m) continue;
      m.visible = item.inHand || (!item.bagged && !item.home && m.position.distanceTo(camera.position) < .35);
      if (!item.inHand && !item.bagged) {
        m.position.set(item.x, item.y, item.z);
        m.rotation.set(0, item.turn, 0);
      }
    }
    goods.update(dt, game, time);
    stash.update(dt, game, time);
    hands.update(dt, camera, game, time, food);
    figure.update(dt, camera, game, input, 1 - stash.open);
    camera.updateMatrixWorld();
    hands.object.updateMatrixWorld(true);
  }
  return { scene, game, input, hands, figure, stash, camera, step, food, props, get time() { return time; } };
}
