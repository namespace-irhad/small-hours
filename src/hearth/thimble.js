// A short, directional call from a real spot on the floor. It marks where
// the other thief tapped, never their current position through a wall.
import * as T from "three";
import { LAYER } from "./home/workshop.js";

const linked = line => line.status === "online" && !!line.other?.online;
const split = line => line.self?.away !== line.other?.away;
const rings = () => {
  const wave = new T.Group();
  wave.name = "Two brass notes";
  const geometry = new T.RingGeometry(.959, 1, 42, 1, 0, 5.94);
  for (let i = 0; i < 2; ++i) {
    const ring = new T.Mesh(geometry, new T.MeshBasicMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false,
    }));
    ring.rotation.set(-Math.PI / 2, 0, i * 3.16);
    wave.add(ring);
  }
  return wave;
};

function label() {
  const el = document.createElement("div");
  el.id = "thimble";
  el.hidden = true;
  el.setAttribute("role", "status");
  el.innerHTML = `<style>
    #thimble{position:fixed;top:16%;left:50%;transform:translateX(-50%);pointer-events:none;
      display:flex;flex-direction:column;align-items:center;gap:.18em;color:#ffe8b9;
      font:clamp(13px,2.1vh,21px)/1.2 Georgia,serif;letter-spacing:.022em;text-shadow:0 1px 4px #180b01,0 0 7px #190b04}
    #thimble[hidden]{display:none}
    #thimble svg{width:2.3em;height:2.3em;filter:drop-shadow(0 1px 3px #180b01)}
    #thimble .arrow{transform-origin:22px 22px}
    </style><svg aria-hidden="true" viewBox="0 0 44 44">
      <circle cx="22" cy="22" r="12" fill="#251608b2" stroke="#dfb36f" stroke-width="1.3"/>
      <path d="M15 28h14l-1.9-11a5 4 0 0 0-10.2 0Z" stroke="#e7b667" fill="#a8682d"/>
      <path d="M16 25h12m-9-7h6m-7 3h8" stroke="#ffde93" fill="none" stroke-dasharray="1.25 1.4"/>
      <path class="arrow" d="M22 1 16 9 22 7 28 9Z" stroke="#ffeabe"/>
    </svg><span></span>`;
  document.body.append(el);
  return el;
}

export function thimble(state, model, mix) {
  const { line } = model;
  let wave, compass, source, span = 2.75, age = span;
  const playing = () => !model.menu && state.title.mode === "play" && !state.title.stopped && !model.projection;
  const base = () => state.adventures?.game?.player ?? state.game.player;

  addEventListener("keydown", (e) => {
    if (e.code !== "KeyQ" || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !playing() || !linked(line)) return;
    if (split(line) && !line.self?.away) return;
    if (document.pointerLockElement !== state.renderer.domElement) return;
    e.preventDefault();
    line.tap();
  }, true);

  function clear() {
    if (compass) compass.hidden = true;
    wave?.removeFromParent();
    source = null;
  }

  function hear(e) {
    if (![e.x, e.y, e.z].every(Number.isFinite) || !linked(line) || !!e.thread !== split(line)) return;
    mix.ring(e, base());
    if (e.from === line.id) {
      if (e.thread === "out") clear();
      return;
    }
    const home = model.mode === "home", house = model.mode === "house";
    const scene = (home || house) ? state.scene : state.adventures?.root;
    if (!scene) return;
    source = e;
    span = e.thread === "out" ? 6.4 : e.thread || e.glass ? 4 : 2.75;
    age = 0;
    const keeper = e.from === "a";
    wave ??= rings();
    scene.add(wave);
    wave.position.set(e.x, e.y + .006, e.z);
    for (const ring of wave.children) ring.material.color.setHex(keeper ? 0xff9f61 : 0x95e6ea);
    if (house) {
      wave.userData.mask = null;
      state.house.follow(wave, e.x, e.y + .05, e.z, .25);
    } else wave.traverse((o) => o.layers.set(home ? LAYER : 0));
    compass ??= label();
    compass.querySelector(".arrow").setAttribute("fill", keeper ? "#d34d31" : "#5ea9a9");
    const dy = e.y - base().y;
    compass.querySelector("span").textContent = e.glass ? "Glass on the kitchen table" : e.thread === "out" ? "Towards home" :
      e.thread === "in" ? "A knock at the desk" : Math.abs(dy) < .22 ? "A tap" : dy > 0 ? "Above you" : "Below you";
    update(0);
  }

  function update(dt) {
    if (!source) return;
    age += dt;
    if (age >= span || !linked(line) || !!source.thread !== split(line)) return clear();
    for (let i = 0; i < 2; i++) {
      const beat = source.thread ? age % 2.26 : age;
      const t = Math.max(0, Math.min(1, (beat - i * .18) / 1.28));
      const ring = wave.children[i];
      const radius = source.thread === "in" ? .058 : .186;
      ring.scale.setScalar(.025 + (1 - (1 - t) ** 2) * radius);
      ring.material.opacity = .82 * Math.sin(Math.PI * t) * (1 - .65 * t);
      ring.visible = t > 0 && t < 1;
    }
    const p = base(), x = source.x - p.x, z = source.z - p.z;
    const distance = Math.hypot(x, z);
    // A traveller standing face to face already has a ring at their feet.
    // Keep the compass away from their expression.
    const inView = !source.thread && distance < .32 && aheadOf(state.input.yaw, x, z) > .72 * distance;
    compass.hidden = !playing() || distance < .128 || inView;
    if (compass.hidden) return;
    const yaw = state.input.yaw, right = x * Math.cos(yaw) - z * Math.sin(yaw);
    const ahead = aheadOf(yaw, x, z);
    compass.querySelector(".arrow").style.transform = "rotate(" + Math.atan2(right, ahead) + "rad)";
    compass.style.opacity = Math.min(1, age * 9, (span - age) * 2.3);
  }
  return { hear, update, clear };
}

function aheadOf(yaw, x, z) {
  return -x * Math.sin(yaw) - z * Math.cos(yaw);
}
