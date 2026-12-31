// What burns and what one sees through the windows: not in the files of the rooms.
import { DoubleSide, Group } from "three";
import { LAMP, MOON2, WINDOW2 } from "../layout.js";
import { candleFlame } from "../room/fire.js";
import { nightSky } from "../room/night.js";
import home from "../walls/light.json";
import { LAYER } from "./house.js";

const put = (flame, x, y, z, size, tall) => {
  const { place, kind } = flame.object.geometry.attributes;
  place.array.set([x, y, z, size]);
  if (tall) kind.array[1] = tall;
};
export function furnish(house) {
  const hall = candleFlame(), burrow = candleFlame(), [x, y, z] = home.candle.at;
  put(hall, LAMP.x + 0.001, LAMP.y - 0.027, LAMP.z, 0.034);
  put(burrow, x, y - 0.018, z, 0.028, 0.046);
  // The same night as over the kitchen, seen the other way.
  const west = nightSky(), north = nightSky();
  const turned = (sky, to, moon) => {
    const m = sky.object.material;
    m.side = DoubleSide;
    m.vertexShader = m.vertexShader.replace("vWay = p.xyz - cameraPosition", `vWay = ${to}(p.xyz - cameraPosition)`);
    m.uniforms.uMoon.value.set(...moon).normalize();
  };
  turned(west, "vec3(-1., 1., 1.) * ", [MOON2.x, -MOON2.y, -MOON2.z]);
  west.object.position.set(-8.9, 2.4, (WINDOW2.z[0] + WINDOW2.z[1]) / 2);
  turned(north, "mat3(0., 0., -1., 0., 1., 0., 1., 0., 0.) * ", [0.85, 0.52, -0.075]);
  north.object.position.set(-3, 2.4, 5.6);
  north.object.rotation.y = Math.PI;
  const all = { hall: new Group().add(hall.object, north.object), walls: burrow.object, bedroom: west.object };
  for (const [room, o] of Object.entries(all)) o.traverse((k) => k.layers.set(LAYER[room])), house.scene.add(o);
  const state = { home: 1, update(t) {
    west.update(t + 30);
    north.update(t + 60);
    house.flicker.hall.value = hall.update(t * 0.8 + 40) * house.lampOn;
    hall.object.visible = !!house.lampOn;
    house.flicker.home.value = state.home = burrow.update(t + 40) * house.burrow.y;
    burrow.object.visible = house.burrow.y > 0.05;
  } };
  return state;
}
