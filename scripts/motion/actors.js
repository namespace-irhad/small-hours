// These are the same high-level inputs and public rig entry points as play.js.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Plane, Vector3 } from "three";
import { asset } from "../../src/render/load.js";
import roomFile from "../../assets/models/room.glb.gz";
import nightFile from "../../assets/night/night.glb.gz";
import { loadMonster } from "../../src/monster/body.js";
import { sleeperDriver } from "./sleeper-clips.js";
import { loadWalker } from "../../src/walker/walker.js";
import { walkerDriver, houseSolids } from "./clips.js";

export async function walkerActor(clip, rig = {}) {
  const walker = await loadWalker({ seed: rig.seed ?? 4711, solids: clip.rules ? houseSolids : [], motion: rig });
  const drive = walkerDriver(clip);
  let state = drive(0);
  walker.light.removeFromParent();
  walker.place(state);
  let jar;
  if (clip.glass) {
    const night = await asset(nightFile);
    const glass = night.children.find(o => o.userData.name === "jar.glass" || o.name === "jarglass");
    jar = new Group();
    jar.add(glass);
    glass.material = new MeshStandardMaterial({ color: 0xacc5ba, roughness: 0.22, transparent: true, opacity: 0.47 });
    const board = new Mesh(new BoxGeometry(0.92, 0.07, 1.68), new MeshStandardMaterial({ color: 0x77563a }));
    board.position.set(-1.16, 0.785, -0.26);
    board.receiveShadow = true;
    jar.position.set(-0.88, state.glass.base, -0.2);
    walker.object.add(jar, board);
  }
  const feet = new Vector3();
  const landmarks = walker.bones;
  return {
    walker, object: walker.object, height: 1.985, forward: 0.102, span: 0.64,
    step(dt) {
      state = drive(dt);
      walker.update(dt, state);
      if (jar) jar.position.y = state.glass.base;
    },
    root() {
      return { x: state.x, y: 0, z: state.z, heading: state.heading };
    },
    target(aim) {
      if (aim === "feet") return feet.lerpVectors(landmarks.foot_L, landmarks.foot_R, 0.5);
      if (aim === "head") return landmarks.head;
      if (aim === "left") return walker.lantern.position;
      if (aim === "right") return walker.palm(feet);
    },
  };
}

// Simple proxies at the authored support locations. These can be hidden
// while fitting contact or inspecting a pose from below the tabletop.
export async function sleeperActor(clip, rig = {}) {
  const [sleeper, room] = await Promise.all([loadMonster({ motion: rig }), asset(roomFile)]);
  const object = new Group(), floor = room.getObjectByName("floor");
  const board = clip.player?.[0] < -0.55;
  floor.material = new MeshStandardMaterial({ color: 0x484c4c, roughness: 0.9, flatShading: true });
  // The arch above the hearth is fused to the flagstone mesh. Cut it
  // away on the inspection stage so a level front view can see his face.
  floor.material.clippingPlanes = [new Plane(new Vector3(0, -1, 0), 0.07)];
  floor.receiveShadow = true;
  const drive = sleeperDriver(clip), supports = new Group();
  let state = drive(0);
  object.add(sleeper.object, supports, floor);
  for (const box of houseSolids) {
    if (box.name !== "seat" && !(board && ["tabletop", "leg-a", "leg-b", "leg-c", "leg-d"].includes(box.name))) continue;
    const a = new Vector3().fromArray(box.min), b = new Vector3().fromArray(box.max);
    const size = b.clone().sub(a);
    const mesh = new Mesh(new BoxGeometry(size.x, size.y, size.z),
      new MeshStandardMaterial({ color: 0x614730, transparent: true, opacity: box.name === "seat" ? 0.92 : 0.67 }));
    mesh.position.lerpVectors(a, b, 0.5);
    mesh.receiveShadow = true;
    supports.add(mesh);
  }
  const mark = new Vector3();
  return {
    sleeper, object, supports, floor, height: 1.62, forward: 0.22, span: board ? 1.38 : 1.09,
    get state() { return state; },
    step(dt) {
      state = drive(dt);
      sleeper.update(dt, state.monster);
    },
    root: () => ({ x: board ? 0.08 : clip.player?.[0] < -0.12 ? 0.18 : clip.player?.[0] > 0.72 ? 0.42 : 0.3, y: 0, z: -0.3, heading: 0 }),
    target(aim) {
      if (aim === "feet") return mark.set(0.3, 0.08, -0.845);
      if (aim === "head") return sleeper.headWorld(mark);
      if (aim === "left" || aim === "right") return sleeper.palmWorld(aim, mark);
    },
  };
}
