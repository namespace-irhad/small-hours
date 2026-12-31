import { FINDS, GEAR, ROUTES } from "./catalog.js";
import { atHome, atWick, clatter, nearFind } from "./house-run.js";
import { brace, canKnock, finger, myPush, pushBeat } from "./glass.js";
import { notes, TINES, TUNE, PULSE } from "./ferry.js";

const stations = { hatch: "Brass hatch", line: "Speaking line", drawer: "Open the drawer",
  bed: "Pack for the night", chart: "Read the notches", plan: "Unfold the House plan" };

export function company(model) {
  const { status, other } = model.line;
  if (status === "apart") return "H   Company";
  if (status === "connecting") return "H   Calling…";
  if (status !== "online") return "H   Line interrupted";
  if (!other) return "H   Waiting for company";
  if (!other.online) return "H   Companion disconnected";
  if (other.vote) return "Other pin · " + ROUTES[other.vote].title;
  if (model.mode === "home") {
    if (model.pull) return "A tap at the desk · " + ROUTES[model.pull.id].title;
    return other.away ? "H   Companion still out" : "H   Two at home";
  }
  if (model.other?.mode === "caught") return model.other.night.grabs > 1 ?
    "H   Companion lost" : "H   Companion caught · To the table";
  if (model.other?.mode === "jar") return "H   Companion under glass";
  return other.away ? "H   Out together" : "H   Companion back home";
}

export function prompt(model, state) {
  if (model.mode === "home") {
    const at = model.focus, route = ROUTES[at];
    if (route) {
      if (model.pull?.id === at) return ["E", "Tug the thread", "Point your companion towards home."];
      if (!model.routes.includes(at)) return ["", route.title, "The rope is tied on the other side."];
      if (model.line.other?.away) return ["", "A companion is still out."];
      if (model.online && model.line.self?.vote === at) {
        const when = model.countdown > 0 ? "Leaving together · " + Math.ceil(model.countdown) : "Waiting for a matching pin";
        return ["E", "Lift your pin", when + " · " + route.title];
      }
      const detail = model.equipped.includes("false_bottom") ?
        "Caught · keep one small find and all gear" : "Caught · lose only tonight’s finds";
      return ["E", (model.online ? "Pin " : "Leave for ") + route.title, route.detail + "   ·   " + detail];
    }
    if (at === "winder") return model.profile.cord === true ?
      ["E", "Thread wound", "F on a heist · light the path home"] :
      ["E", "Wind a return thread", "A meal or loose thread and wax"];
    if (at === "ferry" && !model.projection && !model.countdown) {
      const tune = model.ferry, mask = notes(model.profile);
      const keys = TINES.filter((id, i) => mask & 1 << i).length;
      const more = keys === TINES.length ? "All six notes" : keys + " of six notes  ·  Pin finds in I to add a note";
      if (!tune) return ["E", "Wind the paper ferry", more];
      if (tune[model.line.id || "a"] === undefined && tune.elapsed < TUNE - 2 * PULSE)
        return ["E", "Send a second boat", more];
      return [];
    }
    if (at === "lens") {
      const { clues, seated } = model.home;
      if (seated.length === 2) return ["E", "Lift the shutter"];
      if (seated.length < clues.length) return ["E", "Fit the " + (clues.find((v) => !seated.includes(v)) === "tide_ring" ? "tide ring" : "crumb of sun")];
      return ["", seated.length ? "One empty setting" : "Two empty settings"];
    }
    if (at === "ticket" && model.aim?.receipt) {
      const sale = model.aim.receipt;
      return ["E", "Read the receipt", FINDS[sale.itemId].title + " ×" + sale.quantity + "   ·   No. " + String(sale.number).padStart(3, "0")];
    }
    if (at === "drawer" && model.aim) {
      const { itemId, from, fitting } = model.aim;
      if (fitting) return ["E", GEAR[fitting].title, model.equipped.includes(fitting) ? "Worn" : "On the hook"];
      return ["E", "Inspect " + FINDS[itemId].title.toLowerCase(), from === "drawer" ? "In the drawer" : "In the lining"];
    }
    if (at === "plan") return ["E", stations.plan, model.line.other?.online ?
      "Share a mark with your companion. Your route stays private." : "Mark a place before you leave."];
    if (stations[at] && (at !== "line" || model.line)) return ["E", stations[at]];
  }
  if (model.mode === "house") {
    const { game: g, input } = state, p = g.player;
    const side = model.line.other?.online && myPush(g, model.other, model.line.id, model.help);
    if (side) {
      if (finger(g)) return ["", "His finger is on the glass"];
      return [side > 0 ? "W" : "S", model.other.mode === "jar" ? "Under the same glass" : "Push with the swing",
        "Push when the key lights up. Let your companion take the return.", pushBeat(g, side)];
    }
    if (g.mode === "play" && p.purse.looking && !p.act && model.patch) {
      const { itemId, quantity } = model.patch;
      const { title, grams, price } = FINDS[itemId];
      return ["click", "Inspect " + title.toLowerCase(),
        quantity * grams + " g   ·   " + quantity * price + (quantity * price === 1 ? " coin" : " coins")];
    }
    if (g.mode !== "play" || p.purse.looking || p.act) return [];
    if (brace(g, model.other, input)) return model.help ?
      ["hold E", "Braced against the rim", finger(g) ? "Wait for his finger to lift." : "Hold steady. Your companion can push back.", true] :
      ["hold E", "Push on the glass", "Let your companion take the other swing."];
    const near = nearFind(g, model.finds, input.yaw);
    if (near) {
      const item = FINDS[near.itemId];
      const risk = near.padded ? "   ·   Waxed" : clatter(near) ? "   ·   Rattles when running" : near.loud > .05 ? "   ·   Clinks" : "";
      return ["E", item.title, item.grams + " g   ·   " + item.price + (item.price === 1 ? " coin" : " coins") + " at the hatch" + risk];
    }
    if (atHome(p) && atWick(p, input.yaw)) {
      if (model.other?.player && !atHome(model.other.player))
        return ["", "The wick stays lit for your companion.", model.line.other?.online ? "Q · Tap to guide them back" : "Waiting for the speaking line."];
      return ["hold E", "Pinch the wick", "Go home with the sack"];
    }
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
    #stitch kbd.press{color:#221004;background:#ffda81;box-shadow:0 0 .9em #fda338a6;text-shadow:none;transform:scale(1.14)}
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
    const crossing = !["title", "home", "house"].includes(model.mode);
    const spool = !atHome && model.cord && (model.cord === "lit" ? "F   Hide thread" :
      model.cord === "dark" ? "F   Show thread" : "F   Use return thread");
    if (coal) coal.style.visibility = atHome ? "hidden" : "";
    root.hidden = state.title.mode !== "play" || model.mode === "title" || model.menu ||
      (atHome && model.projection > 0) || (crossing && !spool && (!model.online || !model.line.other?.online));
    if (root.hidden) { say.style.visibility = model.menu || atHome ? "hidden" : ""; return; }
    if (crossing) {
      say.style.visibility = "";
      point.hidden = key.hidden = title.hidden = sub.hidden = true;
      put(message, model.note);
      const signal = model.line.other?.online && (model.line.other.away ? "Q   Tap (audible)" : "Q   Call home (audible)");
      put(fine, [signal, spool].filter(Boolean).join("     ·     "));
      return;
    }
    const [k, text, detail, beat] = prompt(model, state);
    key.classList.toggle("press", !!beat);
    put(key, k); put(title, text); put(sub, detail);
    put(message, model.note);
    const line = company(model);
    const near = model.line.other?.online && model.line.self?.away === model.line.other.away;
    const drawer = model.waiting ? "I   Retry return" : model.profile.parcel?.length ? "I   Open parcel" : "I   Drawer";
    const tap = near && canKnock(state.game, model.other) && !atHome ? "Q   Knock on glass (audible)" :
      !atHome && state.game.mode !== "play" ? "" : near ? (atHome ? "Q   Tap" : "Q   Tap (audible)") :
        !atHome && model.line.other?.online && "Q   Call home (audible)";
    const hem = model.mode === "house" && state.game.player.purse.looking && model.cargo.length && !model.patch;
    const map = model.mode === "house" && !state.input.look && (model.planMarks?.a || model.planMarks?.b);
    put(fine, [atHome && drawer, (atHome || model.online) && line, tap, spool, map && "M   Plan", hem && "Move up to the blue stitches",
      !atHome && model.cargo.length && "I   Lining   ·   " + model.cargo.length].filter(Boolean).join("     ·     "));
    point.hidden = !text || !!model.patch;
    say.style.visibility = text || model.mode === "home" ? "hidden" : "";
  };
}
