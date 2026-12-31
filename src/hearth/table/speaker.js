import { INVITE, key } from "../wire.js";
import { ROUTES } from "../catalog.js";
import { mark } from "./marks.js";

const button = (name, caption, kind = "") =>
  `<button type="button" data-action="${name}" class="${kind}">${caption}</button>`;
const style = `
.bench:has(.line){width:calc(13.9*var(--u))}
.line{display:grid;grid-template-columns:1fr 1fr;gap:calc(.81*var(--u));line-height:1.38}
.line article{padding:.34em}
.line p{margin-bottom:1em}
.line label{display:block;text-align:center}
.line .mark{width:3.8em;height:3.8em;transform:rotate(-21deg)}
.line .paper{min-height:0}
.line input[type=text],.line output{
  display:block;user-select:text;width:100%;max-width:100%;padding:.34em;
  color:#4b2114;border:none;border-bottom:1px dashed #764633;
  font:1.48em Georgia,serif;letter-spacing:.23em;text-align:center;text-transform:uppercase;
  background:#97512614;margin:.45em auto;
}
.line input[type=text]:focus-visible{outline:2px solid #944019}
.line input[type=url]{display:block;cursor:text;width:100%;margin:1.4em 0 .55em;background:#61300613;
  border:1px solid #774f2a80;padding:.41em;font:12px Georgia,serif;user-select:all}
.line button{width:100%;margin-top:.5em}
.line button.host{background:#81351d}
.line .pin{color:#ffb383}
.line .visitor{color:#a9d4cb}
.line output{font-weight:bold}
.line hr{margin:1.1em auto}
.line .guide{text-align:center}
@media(max-width:580px){
  .bench:has(.line){width:min(94vw,388px)}
  .line{display:block}
}
`;

export function speakingLine(model, prepare, invitation) {
  const line = model.line;
  function hint() {
    if (line.status === "online") return "H · Put down the receiver and keep playing";
    if (line.status === "apart") return "Solo works with the line put away.";
    return "No word yet.";
  }
  function draw(header, main) {
    header.innerHTML = `<h1 id="hearth-title">Speaking line</h1>${button("close", "Esc")}`;
    const field = `<form class="paper"><i class="topseal"></i>
      <label>Six-character code<input autocomplete="off" spellcheck="false" data-code type="text" maxlength="6"
        value="${invitation}" placeholder="······" aria-label="Room code"></label>
      <button type="submit" class="trade">Join by code</button><hr>
      <p>Your goods, coins and fittings stay yours. You visit the keeper’s burrow.</p></form>`;
    let content;
    if (line.status === "online") {
      const other = line.other, guest = line.id === "b", role = guest ? "Visitor" : "Keeper";
      const companion = guest ? "Keeper" : "Visitor";
      const place = other?.away ? ROUTES[line.room.route]?.title : "Home";
      const state = other?.online ? companion + " · " + place : other ? "The line went quiet." : "One spare thimble";
      const label = model.mode !== "home" ? "Leaving costs the finds you carry." :
        "Look at a model and press E. Matching pins start a crossing. E again lifts your pin.";
      const brass = other?.online ? "<p>Q rings your thimble. A companion can follow the note. So can anything listening.</p>" : "";
      content = `<article><h3 class="${guest ? "visitor" : "pin"}">${role} · ${guest ? "blue" : "red"} pin</h3>
        <p>${state}</p><p>${label}</p>${brass}${button("leave", "Play alone…")}</article>
        <section class="paper"><i class="topseal"></i><h2>Room code</h2>
          <output data-room>${line.code}</output><p class="guide">Share the code or send the invitation.</p>
          ${button("copy", "Copy invitation", "trade")}<input type="url" data-link aria-label="Invitation link" readonly></section>`;
    } else if (line.status !== "apart") {
      content = `<article><h3>${line.status === "stalled" ? "No answer" : "Following the thread…"}</h3>
        <p>${line.code ? "Room " + line.code : "Looking for the relay."}</p></article>
        <section class="paper"><i class="topseal"></i>
        ${line.status === "stalled" ? button("retry", "Try once more", "trade") : ""}
        ${button("leave", "Put the line away")}</section>`;
    } else {
      const home = model.mode === "home";
      const explain = !line.available ? "Open the game from its local relay to play together." :
        home ? "Invite one other thief. Use the same game address on both devices." :
        "Come home to share a night with another thief.";
      content = `<article><span class="mark">${mark("red_thread")}</span><p>${explain}</p>
        ${line.available && home ? button("host", "Host a night", "host") : ""}</article>
        ${line.available && home ? field :
        '<section class="paper"><i class="topseal"></i><p>Solo needs no connection. The local game keeps all your finds.</p>' +
          button("close", "Keep playing", "trade") + '</section>'}`;
    }
    main.innerHTML = '<div class="line">' + content + "</div>";
    const link = main.querySelector("[data-link]");
    if (link) link.value = line.link;
  }

  function act(action, element, { root, hint, close }) {
    if (action === "host" || action === "join") {
      if (model.mode !== "home") return;
      if (line.status !== "apart") return;
      const code = key(root.querySelector("[data-code]")?.value);
      if (action === "join" && !INVITE.test(code)) return hint("Check the six characters on the other thimble.");
      const problem = prepare();
      if (problem) return hint(problem);
      if (action === "host") line.host();
      else if (line.join(code)) close();
    } else if (action === "leave") {
      if (line.status === "connecting") { line.leave(); return; }
      element.dataset.action = "confirm-leave";
      element.textContent = model.mode === "home" ? "Leave the room" : "Leave without the sack";
    } else if (action === "confirm-leave") {
      close();
      line.leave();
    } else if (action === "retry") line.retry();
    else if (action === "copy" && line.link) {
      const link = root.querySelector("[data-link]");
      link?.select();
      const manual = () => hint("Select and copy the link below the code.");
      if (!navigator.clipboard?.writeText) manual();
      else navigator.clipboard.writeText(line.link).then(() => hint("Invitation copied."), manual);
    }
  }
  return { draw, hint, act, style };
}
