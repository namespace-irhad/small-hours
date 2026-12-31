// The models of the night (art/build.py), where they stand and what light falls on them.
import * as T from "three";
import model from "../../assets/night/night.glb.gz";
import linenColor from "../../assets/night/linen-color.webp";
import linenShape from "../../assets/night/linen-shape.webp";
import { FOOD } from "../layout.js";
import { asset, loadAll } from "../render/load.js";
import { roomMaterial } from "../room/material.js";
import { candleFlame } from "../room/fire.js";
import home from "../walls/light.json";
import { LAYER } from "../house/house.js";
import { WASH } from "./changes.js";

const JAR = [-0.88, 0.82, -0.2], TALL = 0.2775, EDGE = -0.6, UP = new T.Vector3(0, 1, 0);
// Where the cloths lie at home, and how they are turned. The candle that has not burned yet.
const CLOTHS = [[[0.735, 0.0075, 2.69], 0.16], [[0.868, 0.0075, 2.68], -0.2]], NEW = [0.652, 0, 2.425], NEW_TURN = 0.25, WICK = [0.7, 0.009, 2.413], TIED = [[0.985, 0.16, 2.53], [0.99, 0.16, 2.63]], PANEL = [0.388, 0.176, 2.605];
const GONE = 0.042;

export async function loadThings({ scene, room, house }) {
  const [glb, [map], [shape]] = await Promise.all([asset(model), loadAll([linenColor]), loadAll([linenShape])]), all = {}, bag = new T.Group();
  map.colorSpace = T.SRGBColorSpace;
  for (const t of [map, shape]) (t.wrapS = t.wrapT = T.RepeatWrapping), (t.anisotropy = 8);
  const sets = { ...room.maps, linen: { map, shape } };
  // Old bottle glass: nearly nothing where one looks straight through it, green where it is thick,
  // and at its edges the room once more.
  const glass = (solid) => {
    const m = new T.MeshStandardMaterial({ color: 0x0a120d, roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, vertexColors: true, side: T.DoubleSide, envMapIntensity: 1.6 });
    m.customProgramCacheKey = () => "night-glass";
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "float thick = vColor.r;").replace("#include <opaque_fragment>", `
        float turned = abs(dot(normal, normalize(vViewPosition))), rim = pow(1. - turned, 3.);
        float body = clamp(${solid ? ".16" : ".05"} + .5 * thick * thick + .55 * rim, 0., .92);
        vec3 shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
        outgoingLight = shine / max(body, .08) + reflectedLight.indirectDiffuse * vec3(.5, .9, .65) * 2.;
        diffuseColor.a = body;
        #include <opaque_fragment>`);
    };
    return m;
  };
  for (const mesh of [...glb.children]) {
    const [thing, set] = mesh.name.includes(".") ? mesh.name.split(".") : (mesh.userData.name ?? mesh.name).split("."), g = (all[thing] ??= new T.Group());
    mesh.material = set === "glass" ? glass(thing === "shards") : roomMaterial({ ...(sets[set] ?? sets.misc), fill: [[0, 0, 0], [0, 0, 0]] });
    mesh.castShadow = mesh.receiveShadow = set !== "glass";
    mesh.userData.moves = true;
    g.name = thing;
    g.userData.moves = true;
    g.add(mesh);
  }
  const put = (thing, room_, at, turn = 0, lit = at) => {
    const g = all[thing];
    g.position.set(...at), (g.rotation.y = turn), scene.add(g);
    g.traverse((o) => o.layers.set(LAYER[room_]));
    house.carry(g, thing, [0, -9, 0]);
    g.userData.lit.fixed = [room_, lit];
    g.userData.home = room_ === "walls";
    g.visible = false;
    return g;
  };
  const jar = put("jar", "kitchen", JAR), shards = put("shards", "kitchen", [0, 0, 0], 0, [-0.5, 0.05, -0.2]);
  const cloths = CLOTHS.map(([at, turn], i) => put(i ? "cloth-b" : "cloth-a", "walls", at, turn));
  const bundles = [all.bundle, all.bundle.clone()].map((b, i) => ((all["bundle" + i] = b), put("bundle" + i, "walls", TIED[i], i * 1.3)));
  const stitches = FOOD.map((f) => all["stitch-" + f.name]);
  for (const [i, s] of stitches.entries()) if (s) put("stitch-" + FOOD[i].name, "walls", [0, 0, 0]);
  const fresh = put("candle-new", "walls", NEW, NEW_TURN), panel = put("panel", "walls", PANEL);
  fresh.visible = panel.visible = true;
  bundles.forEach((b) => b.scale.setScalar(0.72)), panel.scale.set(1, 1, 0.84);
  const wash = put("washing", "hall", [0, 0, 0], 0, [WASH.x, 0.8, 0.5]), leaf = put("pantry", "hall", [0, 0, 0], 0, [-3.7, 0.9, 2.55]), chair = put("chair", "kitchen", [0, 0, 0], 0, [0.8, 0.4, 1.5]);
  leaf.traverse((o) => o.layers.enable(LAYER.pantry)), wash.traverse((o) => o.layers.enable(LAYER.bedroom)), chair.traverse((o) => o.layers.enable(LAYER.walls));
  const kinds = { washing: wash, pantry: leaf, chair };
  // What he has drawn on the wall lies on the plaster as a second skin.
  const skin = panel.children[0], coal = new T.Mesh(skin.geometry.clone(), new T.MeshStandardMaterial({ color: 0x050505, roughness: 1, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
  { const p = coal.geometry.attributes.position, uv = new Float32Array(p.count * 2), v = new T.Vector3(); skin.updateMatrix(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(skin.matrix), (uv[i * 2] = 0.5 - v.z / 0.32), (uv[i * 2 + 1] = 0.5 + v.y / 0.16); coal.geometry.setAttribute("uv", new T.BufferAttribute(uv, 2)); }
  coal.position.copy(skin.position), coal.quaternion.copy(skin.quaternion), coal.scale.copy(skin.scale), coal.layers.mask = skin.layers.mask, (coal.position.x += 0.0004), panel.add(coal);
  // The flame of the new candle, only in the moment in which it catches.
  const flame = candleFlame(), at = flame.object.geometry.attributes;
  at.place.array.set([...WICK, 0.024]), (at.kind.array[1] = 0.04);
  flame.object.traverse((o) => o.layers.set(LAYER.walls)), scene.add(flame.object), (flame.object.visible = false);

  const spot = new T.Vector3(), fakes = new T.Vector3(), q = new T.Quaternion(), axis = new T.Vector3(0, 0, 1);
  const shade = (g, dt) => { const was = spot.copy(g.position).clone(); g.position.set(...g.userData.lit.fixed[1]); house.shade(g, dt); g.position.copy(was); };
  const lit = [jar, ...cloths, ...bundles, ...stitches.filter(Boolean), fresh, panel, wash, leaf, chair];
  let first = 60;
  return {
    all, leaf, wash, chair,
    show(name) { for (const [k, g] of Object.entries(kinds)) g.visible = k === name; for (const g of Object.values(kinds)) g.userData.mask = undefined; first = 60; },
    // seen: it is there. up: how far above the table. tip: how far it leans on its rim. fell: seconds since it went over.
    jar(seen, up, tip, fell) {
      jar.visible = seen;
      if (!seen) return;
      if (fell < 9) {
        // Over the edge of the table, turning, onto the stones.
        const roll = Math.min(1, fell / 0.2), t = Math.max(0, fell - 0.16), a = 0.42 + 1.15 * roll * roll + 3 * t;
        jar.position.set(JAR[0] + 0.105 + 0.2 * roll + 1.0 * t, Math.max(0.05, JAR[1] + 0.06 * roll - 4.9 * t * t), JAR[2]);
        jar.quaternion.setFromAxisAngle(axis, -a);
        return;
      }
      const s = Math.sign(tip) * 0.105, a = Math.abs(tip);
      jar.quaternion.setFromAxisAngle(axis, -tip);
      // It turns about the point of the rim that stays on the wood.
      jar.position.set(JAR[0] + s - s * Math.cos(a), JAR[1] + up + Math.abs(s) * Math.sin(a), JAR[2]);
    },
    jarTop: (v) => v.set(0.02, TALL + 0.012, 0.015).applyQuaternion(jar.quaternion).add(jar.position),
    shards(seen) { shards.visible = seen; },
    wall(canvas) {
      const t = new T.CanvasTexture(canvas); t.anisotropy = 8;
      coal.material.alphaMap?.dispose(), (coal.material.alphaMap = t), (coal.material.needsUpdate = true);
    },
    /// The cloths with what they wait for, or tied up.
    home(n, mode, asked, clock, dt) {
      for (const s of stitches) if (s) s.visible = false;
      n.orders.forEach((o, i) => {
        // Full, it is tied up at once. In the morning it is gone: somebody has come for it.
        cloths[i].visible = !o.done, (bundles[i].visible = o.done && mode !== "over");
        const [at_, turn] = CLOTHS[i];
        if (!o.done) for (const [k, food] of [o.one, o.two].entries()) {
          const s = stitches[food], dx = k ? 0.027 : -0.027, dz = k ? 0.012 : -0.012;
          if (!s) continue;
          s.position.set(at_[0] + dx * Math.cos(turn) + dz * Math.sin(turn), at_[1] + 0.0024, at_[2] - dx * Math.sin(turn) + dz * Math.cos(turn));
          s.rotation.y = turn + (k ? 0.12 : -0.08), (s.visible = true);
        }
      });
      // The old one has burnt down in the morning. Asked for, one of the two catches.
      const want = mode === "over" ? (asked === 1 ? 1 : 0) : n.pinch > 0 ? 1 - 0.75 * n.pinch : 1;
      house.burrow.y += (want - house.burrow.y) * Math.min(1, dt * 9);
      house.burrow.x = 1 + 5 * n.day * n.day;
      if ((flame.object.visible = asked === 2)) flame.update(clock);
    },
    update(dt) {
      // Bodies near them throw their light away only slowly: once a moment is enough for what stands.
      for (const g of lit) if (g.visible) shade(g, first > 0 ? 9 : dt);
      if (first > 0) first--;
    },
  };
}
