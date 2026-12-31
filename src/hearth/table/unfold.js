import { chalkSpot, drawPlan } from "../plan.js";
import { sameMark, where } from "../chalk.js";
import { FINDS } from "../catalog.js";
import { LAY } from "../tracing.js";
import { mark } from "./marks.js";

const knots = ["By the wick", "Picked up a find", "Set a find down", "Caught in a hand", "Under the glass", "Food put by"];
const face = t => Math.floor(t / 600) + "∶" + String(Math.floor(t / 10) % 60).padStart(2, "0") + "." + t % 10;

export function sheet(entry, outcome) {
  const trace = entry?.trace;
  const end = trace?.at(-1)[2];
  const steps = trace?.map(([, , t, type, itemId], i) => {
    if (i && !type) return "";
    const label = itemId ? `<span class="mark">${mark(itemId)}</span>${type === LAY ? "Left · " : ""}${FINDS[itemId].title}` : knots[type];
    return `<button data-time="${t}"><i class="knot k${type}"></i>${label}<small>${face(t)}</small></button>`;
  }).join("");
  return `<div class="atlas">
    <button class="sheet" aria-pressed="false" aria-label="Magnify the House plan. Use arrow keys to move the glass.">
      <canvas aria-label="Blue passages connect the wick, Kitchen and Hall. A second passage forks from the Hall to the Bedchamber and Pantry."></canvas>
      <span class="loupe" hidden><canvas width="320" height="320"></canvas></span>
    </button>
    <section>
      <h3>${trace ? "Your thread" : "Along the skirting"}<small>${trace ? outcome : "The House"}</small></h3>
      ${trace ? `<div class="unwind">
        <button class="follow" ${end ? "" : "disabled"}>Retrace</button>
        <input type="range" aria-label="Follow your thread" min="0" max="${end}" value="${end}">
        <output>${face(end)}</output></div>
        <div class="knots">${steps}</div>` :
        `<p>The blue cuts fit a thief. Keep low under the beams.</p>
        <p>Right to the Kitchen. Left to the long Hall. Look for a fork in the far wall.</p>
        <p>Come back to the wick. After your first night here, follow the red thread to see where you went.</p>`}
      <div class="chalk"><button class="write" aria-pressed="false"></button>
        <button class="rub" hidden>Rub out</button>
        <button data-action="crossings">History</button></div>
      <div class="signs" aria-live="polite"><small></small><small></small></div>
      <small class="busy"></small>
    </section></div>`;
}

// A piece of the old watch. Sample the actual ink behind the glass.
// Playing the thread carries the glass along with the point of the pin.
function magnify(canvas, cue, commit) {
  const button = canvas.parentNode, lens = button.querySelector(".loupe");
  const c = lens.firstChild.getContext("2d");
  let x = 825, y = 699, chalk = false;
  function place([u, v] = [x, y]) {
    x = Math.max(44, Math.min(980, u));
    y = Math.max(35, Math.min(853, v));
    if (lens.hidden) return;
    lens.style.left = x / 10.24 + "%";
    lens.style.top = y / 8.88 + "%";
    c.fillStyle = "#82451f"; c.fillRect(0, 0, 320, 320);
    c.drawImage(canvas, x - 85, y - 85, 170, 170, 0, 0, 320, 320);
  }
  const under = e => [canvas.width * e.offsetX / canvas.clientWidth, canvas.height * e.offsetY / canvas.clientHeight];
  button.onclick = e => {
    if (chalk) return commit(chalkSpot(e.detail ? under(e) : [x, y]));
    lens.hidden = !lens.hidden;
    button.setAttribute("aria-pressed", String(!lens.hidden));
    place(e.detail ? under(e) : undefined);
    cue("turn");
  };
  button.onpointermove = e => { if (!lens.hidden) place(under(e)); };
  button.onkeydown = e => {
    if (lens.hidden || !e.code.startsWith("Arrow")) return;
    e.preventDefault();
    const dx = (e.code === "ArrowRight") - (e.code === "ArrowLeft");
    const dy = (e.code === "ArrowDown") - (e.code === "ArrowUp");
    const step = e.shiftKey ? 5 : chalk ? 20 : 35;
    place([x + step * dx, y + step * dy]);
  };
  function arm(on) {
    chalk = on;
    button.classList.toggle("aiming", chalk);
    button.setAttribute("aria-label", chalk ? "Mark a place with Enter. Move with arrows. Shift for a small step." :
      "Magnify the House plan. Use arrow keys to move the glass.");
    lens.hidden = !chalk;
    button.setAttribute("aria-pressed", String(chalk));
    if (chalk) {
      button.focus({ preventScroll: true });
      place();
    }
  }
  return { place, arm };
}

// Redraw on demand. The thread only moves when its owner asks it to.
// A full night takes fourteen seconds. Short sorties keep more detail.
export function unfold(root, trace, cue, model, hint) {
  const canvas = root.querySelector(".atlas canvas");
  const { place, arm } = magnify(canvas, cue, commit);
  const write = root.querySelector(".write"), rub = root.querySelector(".rub");
  const signs = [...root.querySelectorAll(".signs small")];
  const busy = root.querySelector(".busy");
  const button = root.querySelector(".follow");
  const slider = root.querySelector(".unwind input"), time = root.querySelector(".unwind output");
  const stops = [...root.querySelectorAll(".knots button")];
  const end = slider ? +slider.max : 0;
  let job, at = end, current, armed = false, seen;
  const mine = () => model.line.id || "a";
  const live = () => model.line.status === "apart" || model.line.status === "online";
  const frozen = () => model.online && !!model.line.room?.route;
  const stamp = id => id === "a" ? "×" : "○";
  function repin() {
    write.disabled = rub.disabled = !live() || frozen();
    busy.textContent = !live() ? "Wait for the speaking line." : frozen() ? "The plan is out with your companion." : "";
    const id = mine();
    write.textContent = stamp(id) + " " + (armed ? "Cancel" : model.online ? "Share mark" : "Mark a place");
    write.setAttribute("aria-pressed", String(armed));
    write.dataset.seat = id;
    rub.hidden = !model.planMarks[id];
    if (seen === model.planMarks) return;
    seen = model.planMarks;
    ["a", "b"].forEach((seat, i) => {
      const name = where(seen[seat]);
      signs[i].textContent = name ? stamp(seat) + " " + name + (model.online && seat === id ? " (you)" : "") : "";
    });
    drawPlan(canvas, trace, at, 1, seen);
    place();
  }
  function mark(on) {
    hold();
    armed = on;
    arm(on);
    repin();
    if (on) hint("Click the paper or use the arrows and Enter." + (model.online ? " Only this mark is shared." : ""));
    else hint();
  }
  function commit(point) {
    if (!live()) return hint("Wait for the speaking line.");
    if (frozen()) return hint("The plan is out with your companion.");
    if (point && !where(point)) return hint("Choose a room or a passage on the plan.");
    if (!sameMark(model.planMarks[mine()], point)) {
      if (model.online) {
        if (!model.line.chalk(point)) return hint("Wait for the speaking line.");
      } else model.planMarks = point ? { a: point } : {};
    }
    cue("turn");
    mark(false);
    write.focus({ preventScroll: true });
  }
  write.onclick = () => mark(!armed);
  rub.onclick = () => commit(null);
  repin();
  if (!trace) return { repin, close: hold };
  function slide(t) {
    at = t;
    slider.value = t;
    slider.setAttribute("aria-valuetext", t / 10 + " seconds");
    time.textContent = face(t);
    const next = stops.findLast(node => +node.dataset.time <= t);
    if (next !== current) {
      current?.removeAttribute("aria-current");
      current = next;
      current?.setAttribute("aria-current", "step");
    }
    place(drawPlan(canvas, trace, t, 1, model.planMarks));
  }
  function hold() {
    cancelAnimationFrame(job);
    job = undefined;
    if (button) button.textContent = at === end || at === 0 ? "Retrace" : "Follow";
  }
  slider.oninput = () => { slide(+slider.value); hold(); };
  for (const node of stops) node.onclick = () => { slide(+node.dataset.time); hold(); cue("turn"); };
  button.onclick = () => {
    if (armed) mark(false);
    cue("page");
    if (job !== undefined) return hold();
    if (at === end) slide(0);
    button.textContent = "Hold";
    const start = at, began = performance.now(), duration = Math.min(14000, Math.max(3800, end * 25));
    function unwind(now) {
      const t = Math.max(start, Math.min(end, Math.round(start + end * (now - began) / duration)));
      if (t !== at) slide(t);
      if (at < end) job = requestAnimationFrame(unwind);
      else hold();
    }
    job = requestAnimationFrame(unwind);
  };
  slide(end);
  return { repin, close: hold };
}
