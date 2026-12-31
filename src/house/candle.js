// The candle's lamp burns on the kitchen table, or beside his bed while he is in the wall and
// near it. Never both: from neither place can one see the light of the other.
import { CANDLE } from "../layout.js";
import home from "../walls/light.json";
export function homeCandle(house, light, table) {
  const lamp = house.lamps.find((l) => l.light === light), eye = light.shadow.camera;
  const [x, y, z] = home.candle.at, PLACES = {
    table: { at: [CANDLE.x, CANDLE.y + 0.03, CANDLE.z], to: [CANDLE.x + 0.55, CANDLE.y - 0.42, CANDLE.z + 0.45], color: table.color, power: 1.6 * table.intensity, near: 0.06, bias: [-0.0008, 0.002] },
    home: { at: [x, y + 0.004, z], to: [x + 0.14, y - 0.06, z + 0.3], color: home.candle.color, power: home.candle.intensity, near: 0.012, bias: [-0.0015, 0.0015] },
  };
  let now = null, level = 1;
  function put(name) {
    const p = PLACES[(now = name)];
    light.position.set(...p.at);
    light.target.position.set(...p.to);
    light.color.setRGB(...p.color);
    eye.near = p.near;
    eye.updateProjectionMatrix();
    [light.shadow.bias, light.shadow.normalBias] = p.bias;
    lamp.drawn = 0;
    house.reach(lamp);
  }
  put("table");
  return { get at() { return now; }, update(dt, p, onTable, atHome) {
    const inside = house.room === "walls", want = inside && p.z > 2.1 && p.x > -0.3 && !(p.x > 1.24 && p.z < 2.3) ? "home" : "table";
    if (want !== now && (level = Math.max(0, level - dt / 0.2)) === 0) put(want);
    else if (want === now) level = Math.min(1, level + dt / 0.2);
    light.intensity = PLACES[now].power * level * (now === "home" ? atHome : onTable);
  } };
}
