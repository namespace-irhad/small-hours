import * as T from "three";
import { seal } from "./print.js";

// In the front way outside the burrow. Two little enamel badges on the wall
// flanking the path to the kitchen. Hearth can take over all departures by
// setting bridge.standalone = false. The original title is always unaltered.
export function handbills(state, destinations, local) {
  const wall = state.house.rooms.get("walls").object;
  const group = new T.Group(), mask = wall.children[0].layers.mask;
  group.name = "Ways out";
  group.visible = false;
  wall.add(group);
  const pin = new T.MeshBasicMaterial({ color: 0x885734 });
  const thread = new T.MeshBasicMaterial({ color: 0x912619 });
  const circle = new T.CircleGeometry(0.062, 48), eye = new T.SphereGeometry(0.0033, 8, 6);
  const panels = destinations.slice(1).map((d, i) => {
    const sea = i === 0;
    const at = new T.Group();
    // Below the existing cuts for walk, take and crouch. Leave the path
    // through the hole completely clear, even when standing at the sill.
    at.position.set(sea ? 0.584 : 0.855, 0.088, 2.226);
    at.scale.setScalar(0.75);
    at.rotation.z = sea ? 0.06 : -0.05;
    const face = new T.Mesh(circle, new T.MeshBasicMaterial({ map: seal(sea) }));
    const rim = new T.Mesh(new T.CylinderGeometry(0.063, 0.065, 0.017, 44), pin);
    rim.rotation.x = Math.PI / 2;
    rim.position.z = -0.009;
    const nail = new T.Mesh(eye, pin);
    nail.position.set(0, 0.051, 0.001);
    const mark = new T.Mesh(new T.TorusGeometry(0.009, 0.002, 7, 24),
      new T.MeshBasicMaterial({ color: sea ? 0x70f1e3 : 0xf4b45c }));
    mark.position.set(0, -0.057, 0.003);
    at.add(face, rim, nail, mark);
    group.add(at);
    return { ...d, at, face, mark, clue: sea ? "tide_ring" : "sun_crumb" };
  });
  const points = [[0.582, 0.126], [0.599, 0.127], [0.627, 0.119], [0.639, 0.067], [0.669, 0.034],
    [0.709, 0.026], [0.758, 0.028], [0.804, 0.061], [0.823, 0.12], [0.841, 0.132],
    [0.856, 0.126], [0.884, 0.14], [0.897, 0.121]];
  const cord = new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(x, y, 2.228)));
  group.add(new T.Mesh(new T.TubeGeometry(cord, 52, 0.0013, 5), thread));
  group.traverse((o) => (o.layers.mask = mask));
  function close() {
    const g = state.game, p = g.player;
    if (!api.enabled || state.title.mode !== "play" || g.mode !== "play" || state.night.under ||
        !g.body.hasSack || p.purse.looking || p.bag.length || p.carrying || p.climbing || p.act ||
        p.y > 0.05 || p.z > 2.42 || p.z < 2.244 || p.pitch > 0.55) return null;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    let best = null, most = -Infinity;
    for (const panel of panels) {
      const x = p.x - panel.at.position.x, z = p.z - panel.at.position.z;
      const d = Math.hypot(x, z), face = (x * s + z * c) / (d || 1);
      if (d < 0.218 && face > 0.57 && face - 2.2 * d > most) {
        most = face - 2.2 * d;
        best = panel;
      }
    }
    return best;
  }
  const api = {
    enabled: true, close,
    show(m) { for (const p of panels) p.mark.visible = m.clues.includes(p.clue); },
    hide() { group.visible = false; },
    update() {
      const seen = api.enabled && state.title.mode === "play" && !state.night.under;
      group.visible = seen;
      if (!seen) return null;
      const door = close(), light = 0.34 / Math.max(1, 2 ** (state.house.stops + state.house.stopsMore));
      for (const p of panels) p.face.material.color.setScalar(light * (door === p ? 2.05 : 1));
      pin.color.setRGB(light * 0.24, light * 0.09, light * 0.044);
      thread.color.setRGB(light * 0.66, light * 0.049, light * 0.014);
      return door;
    },
  };
  api.show(local);
  return api;
}
