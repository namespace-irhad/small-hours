// Optional look development build. This entry is never imported by the game.
// One real actor, one rehearsal clock. Light in linear space and expose with
// the renderer's AgX view. House performance must be checked in the House.
import * as T from "three";
import { rig } from "./rig.js";
import { dress } from "./hauls.js";
import { contact } from "./contact.js";
import { section } from "./section.js";
import { EXITS, NECK, U } from "../../src/character/pattern.js";

const arg = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({ antialias: true, stencil: false, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.AgXToneMapping;
renderer.toneMappingExposure = 1.35;
document.body.prepend(renderer.domElement);
rig(Number(arg.get("seed") || 137)).then(start);

function start(actor) {
  const { game, scene, figure, hands, input, camera } = actor;
  const check = contact(hands);
  dress(game, arg.get("load") || "empty");
  // The tables and room light textures stay out of the fitting room.
  // Use the original albedo and the same geometry under this stage key.
  for (const piece of actor.food.values()) piece.traverse(m => {
    if (!m.isMesh) return;
    m.material = new T.MeshStandardMaterial({ map: m.material.map, roughness: .84 });
  });
  const observer = new T.PerspectiveCamera(31, innerWidth / innerHeight, .002, 5);
  camera.aspect = observer.aspect;
  camera.updateProjectionMatrix();
  scene.background = new T.Color(0x242632);
  const origin = new T.Vector3(game.player.x, 0, game.player.z);
  const floor = new T.Mesh(new T.PlaneGeometry(6, 6), new T.MeshStandardMaterial({ color: 0x453934, roughness: .83 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.copy(origin);
  floor.receiveShadow = true;
  scene.add(floor);

  const key = new T.SpotLight(0xffd7ab, .68, 1.25, .66, .52);
  key.position.set(.24, .36, -.29).add(origin);
  key.target.position.set(0, .103, 0).add(origin);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { near: .045, far: .82 });
  key.shadow.bias = -.00015;
  key.shadow.normalBias = .00026;
  key.shadow.radius = 2;
  const rim = new T.DirectionalLight(0xbacfff, 2.3);
  rim.position.set(-.15, .27, .32).add(origin);
  rim.target.position.copy(origin);
  scene.add(key, key.target, rim, rim.target, new T.HemisphereLight(0xf7f5ee, 0xd8ab94, .89));

  const views = {
    front: [0, .097, .422, .035],
    side: [-Math.PI / 2, .097, .422, .04],
    rear: [Math.PI, .097, .422, .035],
    face: [-.28, .162, .105, .02],
    identity: [0, .168, .084, .04],
    pin: [.384, .148, .051, -.076],
    profile: [.93, .17, .092, .043],
    blink: [-.07, .17, .052, 0],
    boots: [-.4, .018, .157, .33],
    hands: [-.54, .086, .176, .31],
    heel: [2.4, .035, .156, .53],
    grip: [2.02, .086, .088, .76],
    fingers: [-.56, .086, .063, .04],
    thumb: [1.35, .086, .061, -.04],
    dorsum: [-.24, .09, .068, 1.39],
    knot: [-.37, .086, .121, .5],
    palms: [.61, .086, .151, .68],
    sideGrip: [-1.46, .097, .198, .23],
    throat: [3.03, .079, .045, .34],
    lacing: [.18, .079, .072, .17],
    pinch: [-.88, .092, .064, .92],
    working: [1.86, .092, .096, 1.02],
    rightCuff: [-2.91, .086, .082, .22],
    eye: [0, 0, 0, 0],
  };
  let view = "front", lift = 0, orbit = 0, zoom = 1;
  function draw(name) {
    if (name !== undefined) {
      if (!views[name]) throw Error("Unknown view " + name);
      view = name;
      orbit = lift = 0;
      zoom = 1;
    }
    const [a, y, d, pitch] = views[view], p = game.player;
    const yaw = a + orbit - hands.yaw();
    const focus = new T.Vector3(p.x, p.y + y, p.z);
    if (["front", "rear", "side"].includes(view)) {
      focus.x -= .012 * Math.cos(hands.yaw());
      focus.z += .012 * Math.sin(hands.yaw());
    }
    if (view === "face") focus.copy(figure.at.head).add(new T.Vector3(0, -.003, -.004));
    if (view === "pin") {
      focus.copy(figure.at.chest).add(new T.Vector3(.005, .041, -.016).applyQuaternion(figure.q.chest));
    }
    if (["identity", "profile", "blink"].includes(view)) {
      focus.copy(figure.at.head).add(new T.Vector3(0, .0036, -.009).applyQuaternion(figure.q.head));
    }
    if (view === "boots") focus.lerpVectors(figure.at.foot_L, figure.at.foot_R, .5);
    if (view === "grip" || view === "thumb" || view === "fingers") focus.copy(hands.stash.right);
    if (view === "dorsum") focus.copy(hands.hands.right.palm)
      .applyQuaternion(hands.turns.hand_R).add(hands.bones.hand_R);
    if (view === "rightCuff") focus.copy(hands.bones.hand_R);
    if ((view === "pinch" || view === "working") && actor.stash.out) {
      const { pose, mid } = actor.stash.out;
      focus.copy(mid).multiplyScalar(pose.s).applyQuaternion(pose.q).add(pose.p);
    }
    if (view === "knot") hands.bagHem(-2.3, focus);
    if (view === "lacing" || view === "throat") {
      const wall = section(hands.object.getObjectByName("sack"), "sack");
      focus.fromBufferAttribute(wall, NECK * (U + 1) + EXITS[8] % U);
    }
    if (["hands", "palms", "sideGrip"].includes(view)) focus.lerpVectors(hands.bones.hand_L, hands.bones.hand_R, .5);
    const tilt = T.MathUtils.clamp(pitch + lift, -1.48, 1.48);
    const depth = Math.cos(tilt);
    observer.position.set(Math.sin(yaw) * depth, Math.sin(tilt), -Math.cos(yaw) * depth);
    observer.position.multiplyScalar(d * zoom).add(focus);
    observer.lookAt(focus);
    const own = view === "eye";
    figure.faceless(own);
    renderer.render(scene, own ? camera : observer);
    for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", b.dataset.view === view);
    return { ...renderer.info.render, ...renderer.info.memory };
  }
  function advance(frames, controls = {}, dt = 1 / 60) {
    for (let i = 0; i < frames; i++) actor.step(dt, controls);
  }
  // Advance the real Out action to a requested fraction. Useful for
  // placing a key on each side of the transfer without changing the rules.
  function take(fraction) {
    const dt = 1 / 120, p = game.player;
    if (!input.look || fraction < 0 || fraction >= 1) throw Error("Open the bag and give a fraction in [0,1)");
    if (!p.act) actor.step(dt, { take: true });
    if (p.act?.kind !== "out") throw Error("No visible piece under the pointer");
    if (p.act.t > fraction + .02) throw Error("Capture lifts in increasing phase order");
    let guard = 240;
    while (guard-- && p.act?.t < fraction - dt / (2 * p.act.time)) actor.step(dt);
    if (!p.act || guard <= 0) throw Error("Transfer missed");
    return { name: p.act.item.name, phase: p.act.t, fitted: !!actor.stash.out?.purchase };
  }
  let drag = null;
  const canvas = renderer.domElement;
  canvas.onpointerdown = e => { drag = e.pointerId; canvas.setPointerCapture(drag); };
  canvas.onpointerup = canvas.onlostpointercapture = () => drag = null;
  canvas.onpointermove = e => {
    if (drag !== e.pointerId) return;
    orbit += e.movementX * .009;
    lift += e.movementY * .006;
    draw();
  };
  canvas.onwheel = e => { zoom = T.MathUtils.clamp(zoom * Math.exp(e.deltaY * .001), .28, 2); draw(); };
  function toggle() {
    advance(49, { look: !input.look });
    draw();
  }
  document.querySelector("#open").onclick = toggle;
  document.querySelectorAll("[data-view]").forEach(b => b.onclick = () => draw(b.dataset.view));
  window.onkeydown = e => { if (e.key === "Tab" && e.target === document.body) { e.preventDefault(); toggle(); } };
  window.onresize = () => {
    for (const cam of [observer, camera]) { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
    renderer.setSize(innerWidth, innerHeight);
    draw();
  };
  advance(23);
  draw(arg.get("view") ?? "front");
  globalThis.thief = { ...actor, renderer, draw, advance, take, check, ready: true };
}
