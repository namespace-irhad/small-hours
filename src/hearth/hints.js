import { FINDS, ROUTES } from "./catalog.js";
import { atHome, atWick, nearFind } from "./house-run.js";

const stations = { hatch: "Brass hatch", line: "Speaking line", drawer: "Open the drawer", bed: "Pack for the night", chart: "Read the notches" };
export function prompt(model, state) {
  if (model.mode === "home") {
    const at = model.focus, route = ROUTES[at];
    if (route) {
      if (!model.routes.includes(at)) return ["", route.title, "The rope is tied on the other side."];
      const detail = model.equipped.includes("false_bottom") ?
        "Caught · one small find stays safe" : "Caught · lose tonight’s finds";
      return ["E", "Leave for " + route.title, detail + "   ·   Stored goods and gear stay home"];
    }
    if (at === "lens") {
      const { clues, seated } = model.home;
      if (seated.length === 2) return ["E", "Lift the shutter"];
      if (seated.length < clues.length) return ["E", "Fit the " + (clues.find((v) => !seated.includes(v)) === "tide_ring" ? "tide ring" : "crumb of sun")];
      return ["", seated.length ? "One empty setting" : "Two empty settings"];
    }
    if (stations[at] && (at !== "line" || model.line)) return ["E", stations[at]];
  }
  if (model.mode === "house") {
    const { game: g, input } = state, p = g.player;
    if (g.mode !== "play" || p.purse.looking || p.act) return [];
    const near = nearFind(g, model.finds, input.yaw);
    if (near) {
      const item = FINDS[near.itemId];
      return ["E", item.title, item.grams + " g   ·   " + item.price + (item.price === 1 ? " coin" : " coins") + " at the hatch"];
    }
    if (atHome(p) && atWick(p, input.yaw)) return ["hold E", "Pinch the wick", "Go home with the sack"];
    if (atHome(p) && model.cargo.length) return ["", "Take your finds to the wick"];
  }
  return [];
}

export function hints(state) {
  const root = document.createElement("div");
  root.id = "stitch";
  root.innerHTML = `<style>
    #stitch{position:fixed;inset:0;pointer-events:none;color:#f2d9aa;font:16px/1.25 Georgia,serif;
      font-size:clamp(14px,min(2vw,2.6vh),23px);text-shadow:0 1px 3px #160a01,0 0 8px #170c04}
    #stitch [hidden]{display:none}
    #stitch .ask{position:absolute;bottom:5.2%;left:50%;transform:translateX(-50%);width:95%;text-align:center}
    #stitch .ask b{font-weight:400;letter-spacing:.035em}
    #stitch kbd{font:inherit;font-size:.75em;letter-spacing:.05em;color:#ffdf96;
      border:1px solid #dbb26c94;border-radius:4px;display:inline-block;margin-right:.62em;padding:.08em .38em;background:#210e0673}
    #stitch small{display:block;color:#cebaa1;margin-top:.41em;font-size:max(.68em,11px);letter-spacing:.016em}
    #stitch .say{position:absolute;top:8%;left:15%;right:15%;text-align:center;color:#f9d695;font-size:.91em}
    #stitch .fine{position:absolute;left:2.1%;bottom:2.7%;font-size:max(11px,.64em);color:#d1b48a}
    #stitch i{position:absolute;width:4px;height:4px;border:1px solid #fcd384c7;left:50%;top:50%;
      transform:translate(-50%,-50%) rotate(45deg);box-shadow:0 0 5px #130a00}
    @media(max-width:820px){#stitch .fine{top:3%;left:3%;bottom:auto}}
  </style>
  <i></i><div class="fine"></div><div class="say" aria-live="polite"></div>
  <div class="ask"><kbd></kbd><b></b><small></small></div>`;
  document.body.append(root);
  const by = (name) => root.querySelector(name), say = document.getElementById("say");
  const coal = document.querySelector("canvas[data-coal]");
  const point = by("i"), key = by("kbd"), title = by("b"), sub = by("small"), fine = by(".fine"), message = by(".say");
  function put(o, value = "") {
    if (o.textContent !== value) o.textContent = value;
    o.hidden = !value;
  }
  return (model) => {
    const atHome = model.mode === "home";
    if (coal) coal.style.visibility = atHome ? "hidden" : "";
    root.hidden = state.title.mode !== "play" || !["home", "house"].includes(model.mode) || model.menu ||
      (atHome && model.projection > 0);
    if (root.hidden) { say.style.visibility = model.menu || atHome ? "hidden" : ""; return; }
    const [k, text, detail] = prompt(model, state);
    put(key, k); put(title, text); put(sub, detail);
    put(message, model.note);
    put(fine, model.mode === "home" ? "I   Drawer" + (model.line ? "     ·     H   Company" : "") : model.cargo.length ? "I   Lining   ·   " + model.cargo.length : "");
    point.hidden = !text;
    say.style.visibility = text || model.mode === "home" ? "hidden" : "";
  };
}
