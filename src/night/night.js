// The night as one sees and hears it: how late it is, the glass, what is different tonight, and the
// morning at home. The rules are night/night.blood; everything here only reads them.
import * as T from "three";
import { shared } from "../room/material.js";
import { dawn } from "../room/night.js";
import { CHANGES } from "../rules.js";
import { CHANGES as KINDS } from "./changes.js";
import { record, save } from "../record.js";
import { loadThings } from "./things.js";
import { drawWall } from "./charcoal.js";

const { clamp, lerp, smoothstep } = T.MathUtils, bit = (mask, i) => (mask >>> i) & 1;
export const JAR = new T.Vector3(-0.88, 0.82, -0.2), EDGE = -0.62;
const other = (last) => { let k; do k = (Math.random() * CHANGES) | 0; while (k === last); return k; };
/// Which night it is when the page opens. The first one of all has nothing that is different.
export function tonight(ask) {
  const n = (name, or) => (ask.has(name) ? +ask.get(name) : or);
  return { seed: n("seed", (Math.random() * 1e9) | 0), change: n("change", record.nights ? other(record.last?.change) : 0) };
}

export async function createNight({ game, scene, camera, room, house, picture, walker, items }) {
  const things = await loadThings({ scene, room, house }), n = game.night, sky = new T.AmbientLight(0xffffff, 0);
  scene.add(sky);
  let saved = false, white = 0, glass = 0, breath = 0, breathAt = 0, tip = 0, lowered = 0, air = 0, fell = 9, asked = 0;
  const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), w = new T.Vector3(), OUT = new T.Vector3(0, 0, 1);
  const lean = new T.Quaternion(), eye = new T.Vector3(), top = new T.Vector3();
  const spent = () => n.how !== null, index = (name) => (items[name] ??= game.items.findIndex((i) => i.name === name));

  // What is different: the things of this night are there, the others are not.
  function furnish() {
    const kind = KINDS[game.change] ?? KINDS[0];
    things.show(kind.name);
    house.lampOn = kind.dark === "LAMP" ? 0 : 1;
    state.candle = kind.dark === "CANDLE" ? 0 : 1;
    for (const l of house.lamps) l.drawn = 0;
  }
  // Everybody begins a night with game.begin; without a kind it is another one than last time.
  const start = game.begin;
  function begin(seed, change = other(game.change)) {
    start(seed, change);
    game.remember(record.precious, record.belt);
    saved = false, white = glass = breath = tip = lowered = 0, fell = 9;
    things.wall(drawWall(record, false));
    furnish();
    walker.place(game.walker);
    picture.forget();
    state.begun++;
  }
  // Once, at the moment the night is over. Nobody can take it back by closing the page.
  function write() {
    saved = true;
    const path = n.path.slice(0, n.steps).flatMap(({ x, z }) => [+x.toFixed(2), +z.toFixed(2)]);
    record.nights++, (record.safe += n.safe), (record.last = { seed: game.seed, change: game.change });
    Object.assign(record, game.memory());
    if (n.safe) {
      record.most = Math.max(record.most, n.safe);
      if (!n.seen && !n.grabs) record.unseen++;
      if (!n.broke) record.whole++;
    }
    record.routes.push({ path, cross: n.crossed ? [+n.cross.x.toFixed(2), +n.cross.z.toFixed(2)] : null, how: n.how });
    save();
    things.wall(drawWall(record, true));
  }

  game.begin = begin;
  const state = {
    things, begin, begun: 0, candle: 1, record,
    /// The food is eaten, tied up in a cloth and gone, or lost in the morning.
    gone: (it) => it.home && (bit(n.eaten | n.wrapped, index(it.name)) || (game.mode === "over" && n.how !== "slept" && game.keep.kept[index(it.name)].value !== 1)),
    /// Which way he looks when he is put somewhere.
    get yaw() { return game.mode === "jar" ? Math.atan2(JAR.x - game.walker.x, JAR.z - game.walker.z) : game.mode === "over" ? 1.45 : 0; },
    get under() { return game.mode === "jar"; },
    get day() { return n.day; },
    /// How much of the fire is left. It never goes out before it is light, but at the end it is a glow.
    get fuel() { return 0.16 + 0.84 * n.fuel; },
    /// Darkness of the picture, or undefined where the night has nothing to say.
    dark() {
      if (game.mode === "caught") return game.since < 0.62 ? 1 : clamp((game.since - 2.05) / 0.5, 0, 1);
      if (game.mode === "home") return clamp((game.since - 2.5) / 0.8, 0, 1);
      if (game.mode === "jar" && game.since < 0.12) return 1;
      if (game.mode === "over" && game.since < 0.1) return 1;
    },
    hint(known) {
      if (game.mode === "jar") return known.push < 1.5 && game.since > 9 ? "W    S" : "";
      if (game.mode !== "over") return undefined;
      return game.since > 6 && known.again < 1 ? "E" : "";
    },
    /// What the walker's body gets on top of what the rules say.
    body(m, dt) {
      m.fist = n.hauling && game.walker.mood === "carry" && game.walker.act !== "peer";
      if (game.walker.mood !== "table" || game.walker.act !== "peer") return;
      m.depth = 0.56;
      if (game.mode !== "jar") return;
      // First on the jar, then beside it on the table.
      things.jarTop(top), m.prop = top.lerp(v.set(-0.79, 0.835, -0.46), smoothstep(game.since, 1.7, 2.5));
      m.prop.y += 0.05 * Math.sin(Math.PI * smoothstep(game.since, 1.7, 2.5));
      m.look = state.eye;
    },
    eye,
    /// After the rules, also where no picture is made.
    think(dt) {
      if (spent() && !saved) write();
      if (game.mode === "over" && n.ask && !asked) (asked = n.ask), (air = 0);
      if (asked) {
        // The new candle catches, or the old one once more, and it is night again.
        if ((air += dt) > 0.45) { const same = asked === 1; asked = 0; same ? begin(game.seed, game.change) : begin((Math.random() * 1e9) | 0, other(game.change)); }
      }
    },
    /// Before the picture.
    update(dt, clock) {
      const mode = game.mode, since = game.since;
      // The sack hangs from his real hand, by its neck.
      if (n.hauling) walker.palm(v), Object.assign(game.body.sack, { x: v.x, y: Math.max(0, v.y - 0.075), z: v.z });
      // Light.
      const day = n.day, soft = day * day;
      dawn.value = day;
      shared.uDay.value.set(0.62, 0.8, 1).lerp(v.set(1, 0.93, 0.84), soft).multiplyScalar(state.power * soft + 0.05 * day);
      shared.uStill.value.set(1 - 0.85 * day, state.candle * (n.grabs ? 0 : 1));
      const lit = state.candle && !n.grabs && mode !== "over" ? 1 : 0;
      room.burns += clamp(lit - room.burns, -dt * 4, dt * 4);
      sky.color.setRGB(shared.uDay.value.x, shared.uDay.value.y, shared.uDay.value.z);
      sky.intensity = { bedroom: 0.16, kitchen: 0.12, hall: 0.06, pantry: 0.03, walls: 0.012 }[house.room] ?? 0.05;
      picture.haze.moonLight.value.set(0.4, 0.62, 1).multiplyScalar(0.006 * (1 - day)).add(v.set(1, 0.9, 0.78).multiplyScalar(0.03 * soft));
      house.stopsMore = -0.5 * soft;

      // The glass: down over him, rocking on its rim, over the edge.
      const under = mode === "jar";
      if (under) {
        const t = clamp(since / 1.4, 0, 1);
        lowered = t < 1 ? 0.46 * (1 - t * t * (3 - 2 * t)) ** 1.15 : 0.006 * Math.max(0, 1 - (since - 1.4) / 0.16) * Math.abs(Math.sin((since - 1.4) * 40));
        tip = n.swing, fell = 9;
      } else if (n.escaped && fell > 8 && mode === "play" && since < 0.2) fell = 0;
      if (fell < 9) fell += dt;
      things.jar(under || (n.escaped && fell < 0.56), lowered, tip, fell);
      things.shards(n.escaped && fell >= 0.52);
      glass = under ? smoothstep(since, 0.55, 1.35) : 0;
      picture.uniforms.glass.value = glass;
      if (glass) {
        lean.setFromAxisAngle(OUT, -tip);
        m4.makeRotationFromQuaternion(q.copy(lean).invert().multiply(camera.quaternion));
        picture.uniforms.ray.value.multiplyMatrices(m4, camera.projectionMatrixInverse);
        // What shines through the glass: his lantern while he is here, else the fire.
        const near = walker.light.position.distanceTo(camera.position) < 2.4, lamp = near ? walker.light.position : w.set(0.3, 0.4, -2.1);
        picture.uniforms.lampWay.value.subVectors(lamp, camera.position).normalize().applyQuaternion(q.copy(lean).invert());
        const power = near ? 0.05 : 0.02 * n.fuel;
        picture.uniforms.lampTone.value.set(1, 0.52, 0.2).multiplyScalar(power).add(v.set(0.6, 0.8, 1).multiplyScalar(0.05 * soft));
        // Breath on the glass before his mouth. It goes again slowly.
        const p = game.player, out = Math.max(0, Math.sin(clock * 3.1)) * (0.3 + p.fear);
        breath = clamp(breath + dt * (out * 0.55 - 0.16), 0, 0.85);
        w.set(0, 0, -1).applyQuaternion(camera.quaternion);
        let off = Math.atan2(w.z, w.x) - breathAt; off = Math.atan2(Math.sin(off), Math.cos(off));
        breathAt += off * (1 - Math.exp(-dt * 0.9));
        picture.uniforms.breath.value = breath, picture.uniforms.breathAt.value = breathAt;
      }
      white = mode === "day" ? smoothstep(since, 0.1, 2.3) : mode === "over" && n.how === "light" ? Math.max(0, white - dt / 2.2) : 0;
      picture.uniforms.white.value = white;
      things.home(n, mode, asked, clock, dt);
      things.update(dt, clock);
    },
    power: 2.6,
    /// He sits on the wood, his back against the glass, and leans the way he pushes.
    sit(camera, input, clock) {
      const p = game.player, k = 1 - smoothstep(game.since, 0, 1.2), s = n.swing;
      camera.position.set(JAR.x + 0.07 * s - 0.012 * k, JAR.y + 0.135 + 0.03 * Math.abs(s) - 0.055 * k + 0.0012 * Math.sin(clock * 3.1), JAR.z + 0.002 * Math.sin(clock * 1.3));
      const shake = p.fear * 0.004 + 0.02 * Math.min(1, Math.abs(n.rate)) * (Math.abs(s) < 0.02 ? 1 : 0);
      camera.rotation.set(input.pitch + 0.22 * k - 0.4 * s * Math.cos(input.yaw) + shake * Math.sin(clock * 33), input.yaw + shake * Math.sin(clock * 27 + 1), -0.7 * s * Math.sin(-input.yaw) + 0.1 * k);
      eye.copy(camera.position);
      eye.y -= 0.02;
    },
  };
  game.remember(record.precious, record.belt);
  things.wall(drawWall(record, false));
  furnish();
  return state;
}
