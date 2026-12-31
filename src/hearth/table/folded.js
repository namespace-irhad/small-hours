import { drawPlan } from "../plan.js";
import { where } from "../chalk.js";

// A quick look at the drawing. Its needle can follow your turning head,
// but there is no player dot. The return thread is still the only record
// of the route you have taken tonight.
export function folded(state, model) {
  let casework, sheet, stamp, needle, labels;
  function show() {
    casework = document.createElement("aside");
    casework.id = "folded";
    casework.setAttribute("aria-label", "The House plan. Your bearing is on the little compass.");
    casework.innerHTML = `<style>
      #folded{position:fixed;pointer-events:none;left:2vw;top:53%;width:min(44vw,69vh,645px);
        transform:translateY(-50%) rotate(-2deg);filter:drop-shadow(.2em .46em .5em #160901b8);
        color:#562e1c;font:clamp(12px,1.9vh,23px)/1.2 Georgia,serif;}
      #folded canvas{width:100%;height:auto;display:block}
      #folded .rose{position:absolute;top:-2%;right:-9%;width:21%;aspect-ratio:1;border-radius:50%;
        background:repeating-conic-gradient(#763e1f 0 1.5deg,#f8dd99 1.5deg 15deg);
        box-shadow:0 0 0 2px #9b603a,0 0 0 3px #471e0d,.08em .24em .66em #3f1b02bc;
        border:.25em solid #e7ad69;box-sizing:border-box}
      #folded .rose:before{content:"N";position:absolute;inset:6%;background:
        radial-gradient(circle at 24% 38%,#fff6c9,#edc57e 48%,#c4884e);
        box-shadow:inset 0 0 0 1px #7b4423b3,inset 0 0 .36em #532400a1;
        font-size:.86em;border-radius:50%;text-align:center}
      #folded .rose i{position:absolute;inset:19% 38%;background:linear-gradient(#ce4122 49.5%,#692e19 50%,#534a3d 50.5%);
        clip-path:polygon(50% 0,86% 52%,50% 100%,14% 52%)}
      #folded .rose:after{content:"";position:absolute;inset:45%;background:#f6ca72;
        border-radius:50%;box-shadow:0 0 0 1px #6d351b}
      #folded .edges{display:flex;flex-wrap:wrap;justify-content:center;gap:.3em 1.1em;
        margin:-.38em auto 0;position:relative;width:max-content;max-width:90%;
        font-style:italic;padding:.37em .92em;background:linear-gradient(#bf9054,#efd092 34%,#dab065);
        border:1px solid #6e4424;box-shadow:inset 0 0 0 1px #ffeba3}
      #folded .edges small{font-size:inherit;font-weight:bold}
      #folded .edges small:last-child{color:#144149}
      #folded .edges small:empty{display:none}
    </style><canvas></canvas><div class="rose"><i></i></div>
    <div class="edges"><span>Release M to fold</span><small></small><small></small></div>`;
    document.body.append(casework);
    sheet = casework.querySelector("canvas");
    needle = casework.querySelector("i");
    labels = casework.querySelectorAll("small");
  }
  function close() {
    if (casework && !casework.hidden) casework.hidden = true;
  }
  function possible() {
    return state.title.mode === "play" && !state.title.stopped && model.mode === "house" &&
      !model.menu && state.game.mode === "play" && !state.input.look &&
      document.pointerLockElement === state.renderer.domElement;
  }
  function update() {
    if (!casework || casework.hidden) return;
    if (!possible()) return close();
    if (stamp !== model.planMarks) {
      stamp = model.planMarks;
      drawPlan(sheet, null, 0, .75, stamp);
      labels[0].textContent = stamp.a ? "× " + where(stamp.a) : "";
      labels[1].textContent = stamp.b ? "○ " + where(stamp.b) : "";
    }
    needle.style.transform = "rotate(" + -state.input.yaw + "rad)";
  }
  addEventListener("keydown", e => {
    if (e.code !== "KeyM" || e.repeat || e.altKey || e.metaKey || e.ctrlKey || !possible()) return;
    e.preventDefault();
    if (!casework) show();
    casework.hidden = false;
    update();
  });
  addEventListener("keyup", e => { if (e.code === "KeyM") close(); });
  addEventListener("blur", close);
  document.addEventListener("pointerlockchange", close);
  return { update, close };
}
