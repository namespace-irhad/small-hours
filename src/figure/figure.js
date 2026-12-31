// The rest of him below arms and hands: trunk, legs, feet, and a head that only others and the lamps see.
// Shape and clothes come from Blender (art/body.py), how he moves from pose.js and gait.js. Drawn on bones
// that lie in the world, not one inside the other.
import { MeshStandardMaterial, Sphere, Vector3, DoubleSide } from "three";
import model from "../../assets/figure/figure.glb.gz";
import { hide, turnshoes } from "../character/turnshoes.js";
import { asset } from "../render/load.js";
import { groomCap, locks } from "../character/locks.js";
import { lightSkin } from "../character/skin.js";
import { portrait } from "../character/portrait.js";
import { closeArmholes, dyeShirt, fitShoulders } from "../character/workshirt.js";
import { BOXES } from "../layout.js";
import { createGround } from "./ground.js";
import { NAMES, createPose, nod as normalNod } from "./pose.js";
import { AT, HOOKS } from "./rest.js";

export async function loadFigure(hands) {
  const [object, leather] = await Promise.all([asset(model), hide()]), of = (n) => { let m = null; hands.object.traverse((o) => o.name === n && (m = o)); return m; };
  // The tube that stood for his shirt, open at both ends.
  of("shirt").visible = false;
  // The look into the sack already has its own measured arc from the
  // ears. Hand over to it as he leans, keeping the normal nod for play.
  function nod(pitch, out, low) {
    normalNod(pitch, out, low);
    const pack = hands.inspector;
    if (pack?.open && pack.inspection) {
      out.multiplyScalar(1 - pack.open);
      out.y -= pack.inspection.dip;
    }
    return out;
  }
  const coat = object.getObjectByName("cloth").geometry;
  dyeShirt(coat);
  closeArmholes(coat);
  const linen = of("shirt").material;
  // Every piece has its own colour and its own shade in the points; the linen gives the threads.
  const cloth = new MeshStandardMaterial({ map: linen.map, normalMap: linen.normalMap, vertexColors: true, roughness: 0.96, metalness: 0, side: DoubleSide });
  cloth.normalScale.set(0.55, -0.55);
  cloth.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLies;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLies = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vLies;
      float h3(vec3 p) { p = fract(p * vec3(.3183099, .3678794, .2716) + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z) * 3.7); }
      float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace("#include <map_fragment>", `
      vec3 woven = texture2D(map, vMapUv).rgb / max(textureLod(map, vMapUv, 7.).rgb, .02);
      float hair = n3(vLies * vec3(2400., 700., 2400.)) * .5 + n3(vLies * 900.) * .5;
      diffuseColor.rgb = diffuse * mix(vec3(1.), woven, .8) * (.62 + .76 * hair);`)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nif (!gl_FrontFacing) { reflectedLight.directDiffuse *= .3; reflectedLight.indirectDiffuse *= .25; }\nreflectedLight.indirectDiffuse *= vec3(1.05, 1.3, 1.6);");
  };
  cloth.customProgramCacheKey = () => "thief-wool";
  // The face inherits the wrap light of the hands and gets its own bake.
  const skin = new MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: 0 });
  skin.normalScale.set(0.7, 0.7);
  skin.onBeforeCompile = s => lightSkin(s);
  skin.customProgramCacheKey = () => "thief-legs";
  const hidden = [], bones = {}, round = new Sphere(), darkness = new MeshStandardMaterial({ colorWrite: false, depthWrite: false, side: DoubleSide });
  object.traverse((o) => {
    if (o.isBone) return void (bones[o.name] = o);
    if (!o.isMesh) return;
    // A lamp shines six ways and draws him each way he can be seen: with fewer faces, and only there.
    o.boundingSphere = round;
    if (o.name.endsWith("_dark")) return void ((o.castShadow = o.userData.unseen = true), (o.material = darkness));
    o.receiveShadow = true; o.material = o.name.endsWith("skin") ? skin : cloth;
    if (o.name.startsWith("head")) { o.material = o.material.clone(); o.material.onBeforeCompile = (o.name === "headskin" ? skin : cloth).onBeforeCompile; o.material.customProgramCacheKey = (o.name === "headskin" ? skin : cloth).customProgramCacheKey; hidden.push(o); }
  });
  const feet = object.getObjectByName("skin");
  feet.geometry = turnshoes(feet.skeleton);
  feet.material = leather;
  fitShoulders(of("sleeves"), bones.chest);
  groomCap(object.getObjectByName("headcloth").geometry);
  const hair = locks(bones.head);
  hidden.push(hair.mesh);
  const glance = await portrait(object.getObjectByName("headskin"));
  hands.object.add(object);
  // What hangs on him beside arms and clothes (sack, stick): not with him under the glass.
  const gear = hands.object.children.filter((c) => { let own = c === object; c.traverse((o) => (own ||= ["arms", "sleeves"].includes(o.name))); return !own; });
  const pose = createPose(createGround(BOXES)), eye = new Vector3(), seen = new Vector3(), bow = new Vector3(), far = { x: 0, y: -9, z: 0, vx: 0, vz: 0, speed: 0, foot: 1, grounded: false, climbing: null }, out = new Vector3();
  let last = "", bent = 0, seat = null;
  // His front, for the strap of the sack: how far forward the wool is, in fields of 5 mm.
  const chest = (() => {
    const g = object.getObjectByName("cloth").geometry, p = g.attributes.position, m = new Vector3(), grid = new Map(), mesh = object.getObjectByName("cloth"), key = (x, y) => Math.round(x / 0.005) + "," + Math.round(y / 0.005);
    for (let i = 0; i < p.count; i++) { m.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); if (m.y > 0.1 && m.y < 0.15 && m.z < 0.004) { const k = key(m.x, m.y - 0.12); grid.set(k, Math.min(grid.get(k) ?? 9, m.z)); } }
    return (x, y, to) => { let z = grid.get(key(x, y)); for (let r = 1; z === undefined && r < 5; r++) z = grid.get(key(x * (1 - r / 6), y)); return to.set(x - AT.chest[0], y + 0.12 - AT.chest[1], (z ?? -0.004) - 0.001 - AT.chest[2]).applyQuaternion(pose.q.chest).add(pose.at.chest); };
  })();
  const api = {
    object, pose, at: pose.at, q: pose.q, eye, chest, gait: pose.gait,
    get want() { return pose.want; }, set want(w) { Object.assign(pose.want, w); },
    /// The loops of the belt, left 0 and right 1.
    hook: (i, to) => to.set(...HOOKS[i]).sub(out.set(...AT.hips)).applyQuaternion(pose.q.hips).add(pose.at.hips),
    /// Others see his head, he does not.
    faceless(yes) { for (const o of hidden) (o.userData.unseen = yes), (o.visible = !yes); },
    /// He sits or kneels somewhere the rules do not have him (under the glass): the floor there.
    place(at) { seat = at; },
    forget: () => pose.forget(),
    dip: () => pose.dip,
    /// After his hands: the body to the eye, then the eye down to where one really has it when one looks down.
    update(dt, camera, game, input, calm = 1) {
      const p = game.player, held = game.mode === "caught", who = held ? far : seat ? { ...far, ...seat, vx: 0, vz: 0, grounded: true } : p;
      if (game.mode !== last) (last = game.mode), pose.forget();
      eye.copy(camera.position);
      const yaw = held ? Math.atan2(-camera.getWorldDirection(out).x, -out.z) : hands.yaw?.() ?? p.yaw, pitch = camera.rotation.x;
      bent += ((held ? 0 : calm * (p.climbing ? 0.4 : 1)) - bent) * (1 - Math.exp(-dt * 7));
      nod(pitch, bow, game.body.low).multiplyScalar(bent); const c = Math.cos(yaw), s = Math.sin(yaw); seen.set(eye.x + bow.z * s, eye.y + bow.y, eye.z + bow.z * c);
      pose.update(dt, { eye, seen, yaw, head: camera.quaternion, player: who, stride: game.stride, low: seat || held ? 0 : game.body.low, run: !!input.run && !game.body.roof });
      for (const n of NAMES) bones[n].position.copy(pose.at[n]), bones[n].quaternion.copy(pose.q[n]);
      camera.position.copy(seen); round.center.lerpVectors(seen, pose.at.hips, 0.6); round.radius = 0.16;
      hands.tight = seat ? 1 : 0; if (seat) for (const o of gear) o.visible = false;
      hands.tuck?.copy(pose.tuck); seat = null;
    },
  };
  // The body owns movement and ground contact. Resolve attachments only
  // after it has finished. The inspection nod already includes its ease.
  const move = api.update;
  api.update = (dt, camera, game, input, calm) => {
    const pick = hands.inspector?.open && hands.inspector.inspection;
    move(dt, camera, game, input, pick ? 1 : calm);
    const p = game.player, yaw = hands.yaw?.() ?? p.yaw, pitch = camera.rotation.x;
    hair.settle(dt, yaw, pitch);
    glance(dt, yaw, pitch, p.fear ?? 0, p.act || pick ? 1 : 0);
    hands.wear?.(pose);
  };
  api.faceless(true);
  return api;
}
