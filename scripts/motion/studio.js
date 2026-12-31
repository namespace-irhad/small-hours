import { walkControls } from "../../src/walker/stride.js";
import { sleepMotion } from "../../src/monster/motion.js";
import { thiefMotion } from "../../src/figure/motion.js";
import { stage } from "./stage.js";
import { clips } from "./clips.js";
import { walkerActor, sleeperActor } from "./actors.js";

import { thiefActor } from "./thief.js";
const canvas = document.querySelector("canvas");
const view = stage(canvas);
let actor, frame, fps, generation = 0;
globalThis.studio = {
  get actor() { return actor; },
  async select(id, rate = 60, rig, take = clips[id]) {
    const token = ++generation;
    const next = await ({ walker: walkerActor, sleeper: sleeperActor, thief: thiefActor })[take.actor](take, rig);
    if (token !== generation) return false;
    actor = next;
    frame = 0;
    fps = rate;
    view.set(actor);
    return true;
  },
  sample(t, options) {
    const to = Math.round(t * fps);
    if (frame > to) throw Error("Select the clip before rewinding");
    while (frame < to) {
      actor.step(1 / fps);
      frame++;
    }
    view.draw(actor, options);
    return { time: frame / fps, root: actor.root(), act: actor.figure ? actor.state.player.act?.kind ?? "thief" : actor.walker?.act ?? actor.state?.monster?.phase ?? actor.state?.monster?.state, steps: actor.walker?.steps };
  },
};

// The JSON fields are the inputs used above, so an edited take can go
// straight back into its source file. No save, game or server is involved.
const byId = id => document.getElementById(id);
const menu = byId("clip"), seek = byId("seek"), stamp = byId("time");
const play = byId("play"), angle = byId("angle");
const controls = { walker: walkControls, sleeper: sleepMotion, thief: thiefMotion };
const studio = globalThis.studio;
let take, rig, ready = false, playing = false, time = 0, last = 0;
for (const [id, clip] of Object.entries(clips))
  menu.add(new Option(clip.actor + " · " + clip.name, id));

function pause() {
  playing = false;
  play.textContent = "Play";
}

function prepare() {
  pause();
  ++generation;
  take = clips[menu.value];
  ready = false;
  rig = Object.fromEntries(Object.entries(controls[take.actor]).map(([key, values]) =>
    [key, values[take.actor === "walker" ? 3 : 0]]));
  byId("take").value = JSON.stringify(take, null, 2);
  byId("rig").value = JSON.stringify(rig, null, 2);
  seek.max = take.duration;
  seek.value = time = 0;
  if (angle.value === "eye" && take.actor !== "thief") angle.value = "three";
  angle.querySelector('[value="eye"]').disabled = take.actor !== "thief";
}

function show(seconds) {
  time = Math.min(take.duration, Math.max(0, seconds));
  const pose = studio.sample(time, { mode: angle.value });
  seek.value = time;
  stamp.textContent = pose.time.toFixed(3) + " s / " + take.duration + " s";
  if (time >= take.duration) pause();
}

function error(e) {
  pause();
  ready = false;
  stamp.textContent = e.message;
}

async function jump(seconds, run = false) {
  pause();
  try {
    if (!ready || seconds < time) {
      ready = false;
      stamp.textContent = "Loading…";
      if (!await studio.select(menu.value, 60, rig, take)) return;
      ready = true;
    }
    show(seconds);
    if (run && time < take.duration) {
      playing = true;
      play.textContent = "Pause";
      last = performance.now();
      requestAnimationFrame(advance);
    }
  } catch (e) { error(e); }
}

function advance(now) {
  if (!playing) return;
  try {
    show(time + Math.min(0.1, (now - last) / 1000) * Number(byId("speed").value));
    last = now;
    if (playing) requestAnimationFrame(advance);
  } catch (e) { error(e); }
}

menu.onchange = () => { prepare(); jump(0); };
angle.onchange = () => jump(time);
seek.onchange = () => jump(Number(seek.value));
seek.onpointerdown = pause;
play.onclick = () => playing ? pause() : jump(time >= take.duration ? 0 : time, true);
byId("step").onclick = () => jump((Math.round(time * 60) + 1) / 60);
byId("apply").onclick = () => {
  try {
    const edit = JSON.parse(byId("take").value), values = JSON.parse(byId("rig").value);
    if (edit.actor !== clips[menu.value].actor || !(edit.duration > 0 && edit.duration <= 120) ||
        !Number.isFinite(edit.duration) || !Object.values(values).every(Number.isFinite))
      throw Error("Keep the actor, use numeric parameters and a duration of 0–120 seconds.");
    take = edit;
    rig = values;
    ready = false;
    seek.max = take.duration;
    jump(0);
  } catch (e) { error(e); }
};
prepare();
