import { yarn } from "./home/yarn.js";
import { twine } from "./twine.js";

// No guide inside a save. One deliberate use can spend a wound cord. Its
// ticket survives a reload and its private knots live only in the tab.
export function returnThread(state, model, apply, note, cue) {
  let trail, string, token, game, last;
  const prepared = ticket => model.profile.cord === true || model.profile.cord === ticket.token;
  function clear() {
    string?.dispose();
    trail?.forget();
    trail = string = token = game = last = undefined;
    model.cord = "";
  }
  function begin(ticket) {
    clear();
    if (!prepared(ticket)) return;
    token = ticket.token;
    trail = twine(ticket, model.online);
    model.cord = model.profile.cord === token ? "lit" : "wound";
  }
  function step(g, dt, confirmed) {
    if (!trail) return;
    game = g;
    last = confirmed;
    trail.follow(g, confirmed);
    const house = model.mode === "house";
    if (!string && model.cord === "lit") {
      const scene = house ? state.scene : state.adventures?.root;
      if (scene) string = yarn(scene);
    }
    string?.show(trail, model.cord === "lit" && g.mode === "play", dt);
  }
  addEventListener("pagehide", () => trail?.keep());
  addEventListener("keydown", e => {
    if (!trail || e.code !== "KeyF" || e.repeat || e.altKey || e.metaKey || e.ctrlKey ||
        model.menu || state.title.mode !== "play" || state.title.stopped ||
        document.pointerLockElement !== state.renderer.domElement || game?.mode !== "play") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (model.cord === "wound") {
      if (trail.length < .135) return note("A few more steps before you light the thread.");
      const result = apply({ type: "unwind", token, revision: model.profile.revision });
      if (!result.ok) return;
      trail.keep();
      note("Follow the light back along your thread.");
      cue("unwind");
    }
    model.cord = model.cord === "lit" ? "dark" : "lit";
    step(game, 0, last);
  }, true);
  return { begin, clear, step, prepared };
}
