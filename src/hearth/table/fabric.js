// A single offscreen weave. No network fonts, extra asset fetches or new
// textures on the WebGL context. Lay it over the tray, under its ink.
export function weave() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 160;
  const brush = canvas.getContext("2d"), grain = brush.createImageData(160, 160);
  let seed = 73;
  for (let i = 0; i < 160 * 160; i++) {
    seed = Math.imul(seed, 1103515245) + 12345 | 0;
    const n = seed >>> 25;
    grain.data.set([n + 72, n + 62, n + 53, 255], i * 4);
  }
  brush.putImageData(grain, 0, 0);
  return 'url("' + canvas.toDataURL() + '")';
}

export const style = `
:host{
  --u:clamp(28px,min(4.67vw,8.5vh),67px);
  --pt:clamp(13px,calc(.335*var(--u)),23px);
  --brass:#e5b476;
  --cream:#f8e3bc;
  --dim:#ceb490;
  --red:#a74525;
  --edge:#a77b4f85;
  --oak:#281814;
  position:fixed;z-index:3;inset:0;
  color:var(--cream);font:var(--pt)/1.25 Georgia,"Times New Roman",serif;
  font-variant-numeric:tabular-nums;letter-spacing:.008em;
  text-align:left;user-select:none;overflow:auto;
}
:host([hidden]),[hidden]{display:none!important}
*{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#be8b5b transparent}
h1,h2,h3,h4,p,ol{margin:0;font-weight:normal}
h1{color:#efce9a;font-size:1.47em;letter-spacing:.02em;white-space:nowrap}
h2{font-size:1.32em;text-align:center;letter-spacing:.01em}
h3{font-size:1.1em;margin-bottom:.55em}
h3,h4,.quick{display:flex;justify-content:space-between;align-items:baseline}
h4{color:var(--brass);border-bottom:1px solid var(--edge);padding-bottom:.33em}
p{margin:.6em 0}
small{font-size:max(11px,.82em);color:var(--dim)}
button,input,a{font:inherit;line-height:1.1;color:inherit;touch-action:manipulation;cursor:pointer}
button{
  background:linear-gradient(174deg,#f0a86821,#14060045);
  border:1px solid var(--edge);padding:.34em .48em;
  box-shadow:0 2px 3px #0802003b,inset 0 1px #ffe6c920;
  border-radius:3px;
}
button:enabled:hover{border-color:currentColor;background-color:#e9ab562e}
button:enabled:active{transform:translateY(1px);box-shadow:inset 0 2px 7px #1f0f0491}
:focus-visible{outline:2px solid #ffdc84;outline-offset:2px;z-index:4}
.bench:focus{outline:0}
button:disabled{opacity:.55;cursor:default}
[data-action=close]{font-size:max(12px,.75em)}
.cover{
  width:100%;min-height:100%;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(ellipse at 51% 41%,#32110759,#110900c4);
}
.bench{
  position:relative;isolation:isolate;width:calc(20.65*var(--u));margin:.4em auto;
  background:
    radial-gradient(ellipse 52% 98% at 25% 9%,#af5b222f 2%,transparent 90%),
    repeating-linear-gradient(178deg,#f6b67d08 0px,#3319150a 1px,#71452f0a 4px),
    linear-gradient(126deg,#41291c,#261613 36%,#352016 80%,#231611);
  border:2px solid #654128;
  padding:calc(.48*var(--u)) calc(.63*var(--u)) calc(.31*var(--u));
  box-shadow:0 .55em 2.4em #140801dc,0 .12em #23160f,0 0 0 2px #160e0a,inset 0 0 .17em #e8ad6844,inset 0 0 2.7em #0006;
  border-radius:.3em;
}
.bench:before{
  content:"";position:absolute;inset:.32em;border:1px solid #cc986a53;
  outline:1px solid #10000070;pointer-events:none;
}
.bench:after,.paper:after,.grid:before{
  content:"";background:var(--grain);mix-blend-mode:soft-light;opacity:.26;
  position:absolute;inset:0;z-index:-1;pointer-events:none;
}
header,.balance,.balance > span,nav,.quick,.operations,footer,.quantity,.rack button,.part,.loops button,.part,.ledgers li{
  display:flex;align-items:center;gap:.56em;
}
header{
  position:relative;justify-content:space-between;gap:.75em;min-height:calc(1.07*var(--u));
  border-bottom:1px solid var(--edge);padding-bottom:calc(.26*var(--u));margin-bottom:calc(.44*var(--u));
}
header:after{content:"";position:absolute;bottom:-3px;left:0;right:0;border-bottom:1px solid #06040194}
nav{justify-content:center}
nav button{background:transparent;border-color:transparent;box-shadow:none;color:var(--dim);padding-block:.25em}
nav [aria-pressed=true]{color:#ffdb8e;border-bottom:2px solid #edaa5c;border-radius:0;background:linear-gradient(0deg,#f6ab502a,transparent)}
.balance{gap:.75em;font-size:1.01em}
.balance > span{gap:.24em}
.mark{display:inline-flex;flex:none;width:1.72em;height:1.6em;align-items:center;justify-content:center;pointer-events:none}
svg{display:block;width:100%;height:100%;pointer-events:none;filter:drop-shadow(.03em .09em .05em #160b04a1)}
.tray,.ledgers{
  display:grid;align-items:start;justify-content:space-between;gap:calc(.43*var(--u));
  grid-template-columns:calc(5*var(--u)) calc(7*var(--u)) calc(6.3*var(--u));
  min-height:calc(7.1*var(--u));
}
.tray > div:first-child{min-width:0}
.scale{position:relative;min-width:4.9em;text-align:right}
.scale:after{
  position:absolute;left:0;right:0;bottom:-.22em;height:2px;content:"";
  background:linear-gradient(to right,var(--brass) var(--mass),#bfa16c38 var(--mass));
}
.scale.heavy{--brass:#f19054;color:#ffc389}
.seam{
  position:relative;box-shadow:0 0 0 2px #130905,0 0 0 3px #785331ab,0 .24em .45em #09030191;
}
.grid{
  --tint:#813b2a;position:relative;isolation:isolate;display:grid;touch-action:none;
  grid-template-columns:repeat(var(--cols),var(--u));grid-template-rows:repeat(var(--rows),var(--u));
  background:
    linear-gradient(160deg,#e39c5a16,transparent 50%),
    repeating-linear-gradient(67deg,#0002 0px,transparent 1px,transparent 3px),
    repeating-linear-gradient(103deg,#faeab416 0px,transparent 1px,transparent 3px),
    linear-gradient(152deg,#54281c,#431e17 50%,#55281c);
  box-shadow:inset .22em .35em .5em #0c030db3,inset 0 0 1.1em #120703b5;
}
.grid.drawer{
  --tint:#917054;
  background:
    linear-gradient(120deg,#ffd18c12,transparent),
    repeating-linear-gradient(94deg,#ffc47105 1px,#15060406 2px,#06010013 4px),
    linear-gradient(73deg,#32271b,#362719 62%,#291d14);
}
.cell{
  padding:0;position:relative;background:none;border:none;box-shadow:none;border-radius:2px;
  border-right:1px dashed #efba8338;border-bottom:1px dashed #efba8347;
}
.cell:before{
  content:"";position:absolute;inset:2px;border:1px solid transparent;
  box-shadow:0 0 0 1px transparent;pointer-events:none;border-radius:2px;
}
.cell:enabled:hover{background-color:#f3bd751b;border-color:#fcd8a48a}
.cell.stack{cursor:grab;background:#1b0d0554}
.cell.stack:before{border-color:#c696633f}
.cell[aria-pressed=true]:before{background:#edb45c24;border-color:#ffe395;box-shadow:0 0 .7em #f5b35f2b}
.cell.kept:after{
  content:"";position:absolute;top:.18em;left:.19em;width:.45em;height:.45em;
  border-radius:50%;background:radial-gradient(circle at 31% 27%,#fff8d8,#b61718 39%,#740905);
  border:1px solid #face80;box-shadow:0 2px 5px #1c0000;
}
.cell.padded:after{
  content:"";position:absolute;left:38%;top:45%;width:.6em;height:.49em;
  border-radius:55% 39% 61% 40%;background:radial-gradient(ellipse at 30% 27%,#fff9dd,#efc263 64%,#b97820);
  box-shadow:.08em .17em .13em #40140099;transform:rotate(-22deg);pointer-events:none;
}
.cell b{position:absolute;bottom:.08em;right:.17em;font:normal max(11px,.8em)/1.1 Georgia,serif;
  text-shadow:0 0 4px #130400,0 0 3px #130400,0 0 3px #130400}
.item{position:absolute;inset:10%;display:flex;align-items:center;justify-content:center;pointer-events:none}
.item svg{transform:rotate(-5deg);filter:drop-shadow(.08em .12em .1em #07040be6)}
.item.tall{height:82%;width:calc(var(--u)*.82);inset:9% auto auto 9%}
.tall svg{position:absolute;height:calc(var(--u)*.86);width:calc(var(--length)*var(--u)*.86);transform:rotate(87deg)}
.cell.hit:before{background:#e2b46233;border-color:#f2d597}
.cell.refused:before{background:#a3201b52;border-color:#fc8164}
.ghost{
  position:fixed;z-index:6;pointer-events:none;transform:translate(-50%,-50%);
  width:calc(.93*var(--u));height:calc(.93*var(--u));filter:drop-shadow(.23em .38em .23em #260c04);
}
.ghost.upright svg{transform:rotate(90deg)}
.ghost b{position:absolute;right:0;bottom:.08em;font-size:.85em;text-shadow:0 0 4px #130400}
.stack.lifted .item{opacity:.35}
.cell.exchange:before{border-color:#e5ddae;background:#60c69830}
.cell.exchange:not(.kept):after{content:"↔";position:absolute;right:.07em;top:.01em;color:#fcf3c3;text-shadow:1px 1px 3px #140b00}
.quick{margin-top:.72em;justify-content:space-between}
.quick button{white-space:nowrap}
.loops{margin-top:.98em}
.loops h3{margin-bottom:.25em}
.loops button{
  font-size:max(12px,.91em);padding:.12em .25em;width:100%;border:0;border-radius:0;
  box-shadow:none;background:none;border-top:1px solid var(--edge);min-height:1.89em;
}
.empty-loop{margin:0 .24em;display:inline-block;width:1.15em;height:1em;border:2px solid #bc935c85;border-radius:50%}
.paper{
  position:relative;isolation:isolate;min-height:calc(6.83*var(--u));align-self:stretch;
  color:#3c2117;padding:calc(.5*var(--u)) calc(.37*var(--u)) calc(.3*var(--u));
  font-size:max(12px,.95em);background:
    repeating-linear-gradient(0deg,#7b390817 0px,transparent 1px,transparent 1.58em),
    radial-gradient(ellipse at 28% 34%,#f9e1a8,#e2be81 73%,#c79b61);
  box-shadow:.21em .28em .6em #080305aa,inset 0 0 1em #71410b69;
  border:1px solid #64311e;border-radius:1% 2% 4% 2%;
  transform:rotate(.46deg);
}
.paper:before{
  content:"";position:absolute;inset:.34em;border:1px solid #8c553941;pointer-events:none;
}
.paper:after{opacity:.39}
.topseal{
  position:absolute;top:-.3em;left:calc(50% - .4em);width:.8em;height:.8em;border-radius:50%;
  border:1px solid #310d07;background:radial-gradient(circle at 28% 22%,#ffd4a1,#a7271b 28%,#5d1410);
  box-shadow:.05em .12em .19em #3e140ea1;
}
.paper small{display:block;color:#622f1a}
.paper p{font-size:.95em}
.paper .ink{font-style:italic;color:#672f24}
.paper .spec{font-size:.91em;line-height:1.55em;text-align:center;border-bottom:1px solid #79502860;padding:.15em 0 .34em}
.paper button{border-color:#5f301c9e;color:#4d2312;background:#8747161a}
.paper button:enabled:hover{background:#9351282c}
.paper button:focus-visible{outline-color:#4b230d}
.paper .pattern-link{
  text-align:left;background:none;box-shadow:none;border:0;padding:0;line-height:1.22;
  font-size:.95em;text-decoration:underline dotted #82361494;text-underline-offset:.17em;
}
.slip{text-align:center;transform:rotate(-1.7deg)}
.slip .mark{display:block;margin:0 auto .22em;width:3.5em;height:2.45em}
.slip strong{
  display:inline-block;text-transform:uppercase;color:#98311b;letter-spacing:.17em;
  border:.14em double #98311bde;outline:1px solid #98311ba6;outline-offset:.08em;
  font-size:1.24em;padding:.15em .42em .12em .56em;
  transform:rotate(-11deg);mix-blend-mode:multiply;opacity:.83;
}
.paper .trade{
  color:#ffe6ad;border-color:#370f04;background:linear-gradient(162deg,#8f371e,#742319);
  padding:.49em;width:100%;margin-top:.47em;
}
.paper .trade:enabled:hover{background:#8d2c19;color:#fff}
.quantity{justify-content:center;gap:.61em;font-size:.93em;margin:.5em 0}
.quantity button{padding:0;width:1.57em;height:1.48em}
.operations{justify-content:center;gap:.3em;flex-wrap:wrap;font-size:.92em}
hr{border:0;border-bottom:1px solid #67341d82;margin:.72em auto;width:75%}
.empty .mark,.offer > .mark{display:block;margin:0 auto .6em;width:3.95em;height:3.4em}
.rack button{
  width:100%;text-align:left;gap:.7em;font-size:.97em;border:1px solid transparent;
  border-bottom-color:var(--edge);border-radius:0;box-shadow:none;padding:.39em .22em;
}
.rack button[aria-pressed=true]{background:#bd703633;border-color:#e2aa75ab}
.rack small{display:block;margin-top:.15em;color:var(--brass)}
.rack .mark{width:2.74em;height:2.57em}
.rack button[data-id=cord]{border-top:1px dashed var(--brass);margin-top:.15em}
.part{gap:.5em;margin:.54em 0}
.part b,.ledgers li b,.paper p b{margin-left:auto;font-weight:normal}
.part:not(.ready) b{color:#e09b77}
.ready b{color:#c6da9a}
.offer{text-align:center}
.offer label{font-size:max(11px,.92em);cursor:pointer}
.offer small{margin-top:.4em}
input[type=checkbox]{accent-color:var(--red);margin:0;vertical-align:middle}
.ledgers{grid-template-columns:calc(12.24*var(--u)) calc(6.3*var(--u))}
.ledgers ol{padding:0;list-style:none;max-height:calc(6.22*var(--u));overflow:auto}
.ledgers li{border-bottom:1px solid var(--edge);padding:.37em .61em .37em 0}
.ledgers li small{display:block}
.ledgers li b{color:#ffd17b}
.ledgers .paper p b{float:right}
.cargo{display:flex;margin-left:auto}
.atlas{display:grid;grid-template-columns:calc(8.53*var(--u)) 1fr;gap:calc(.85*var(--u));align-items:center}
.atlas .sheet{position:relative;padding:0;border:0;background:none;box-shadow:none;transform:rotate(-1deg);
  filter:drop-shadow(.08em .4em .3em #120301ba);cursor:zoom-in;isolation:isolate}
.atlas .sheet:hover{background:none}
.atlas .sheet[aria-pressed=true]{cursor:zoom-out;touch-action:none}
.atlas canvas{display:block;width:100%;pointer-events:none}
.loupe{position:absolute;transform:translate(-50%,-50%);width:44%;border-radius:50%;
  background:linear-gradient(155deg,#723015,#ffc467 13%,#704523 30%,#340f04 56%,#db9657 83%,#441c07);
  box-shadow:0 0 0 1px #421e07,.13em .33em .58em #1a0708ad;pointer-events:none;padding:.26em;overflow:hidden}
.loupe canvas{border-radius:50%;border:1px solid #341508}
.sheet.aiming[aria-pressed=true]{cursor:crosshair}
.sheet.aiming .loupe:before{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
  width:10%;aspect-ratio:1;border-radius:100%;border:2px solid #382015;box-shadow:0 0 0 1px #fff7b4,inset 0 0 0 1px #fff7b4}
.loupe:after{content:"";position:absolute;inset:0;
  background:radial-gradient(ellipse at 26% 11%,#fff6b893,transparent 37%),radial-gradient(circle,#77c3be0a 33%,#27130955 62%,transparent 66%)}
.atlas section{padding-right:calc(.55*var(--u))}
.chalk,.signs{display:flex;gap:.55em;align-items:center}
.chalk [data-action=crossings]{margin-left:auto}
.chalk .write,.signs small:first-child{color:#ffdf95}
.chalk .write[data-seat=b],.signs small:last-child{color:#9debee}
.chalk .write[aria-pressed=true]{background:#5d2e17;box-shadow:inset 0 0 0 1px}
.signs{margin-top:.45em}
.signs small:empty{display:none}
.unwind,.knots button{display:flex;align-items:center;gap:.6em}
.unwind input{accent-color:#c4492c;min-width:0;width:100%;height:1.7em}
.unwind button{background:#9b3624;flex:none;width:5.3em}
.unwind output{color:#f9ca80;min-width:3.3em;text-align:right}
.knots{margin:.76em 0;max-height:calc(3.44*var(--u));overflow:auto}
.knots button{width:100%;border:0;border-bottom:1px solid var(--edge);border-radius:0;
  background:transparent;box-shadow:none;outline-offset:-3px;padding-block:.2em}
.knots button small{margin-left:auto}
.knots button .mark{width:1.46em;height:1.25em;margin-left:.1em}
.knots button[aria-current]{background:#d79f5123;color:#ffe097}
.knot{width:.66em;height:.66em;border-radius:50%;box-shadow:0 0 0 2px #211508;background:#ad3020}
.k1{background:#ffcb50}.k2{background:#f6dca1}
.k3{background:transparent;box-shadow:none;line-height:.55em;color:#ffdfab}
.k3:before{content:"×";font-size:1.4em;font-style:normal}
.k4{background:#a6d3cd;border:.16em solid #315858}.k5{background:#dc662b}
footer{min-height:calc(.72*var(--u));justify-content:center;font-size:max(11px,.84em);
  color:var(--dim);padding-top:calc(.26*var(--u));margin-top:calc(.2*var(--u))}
footer strong{font-weight:normal;color:#ffdc8b}
footer [role=alert]{color:#ffd189}
@media(max-width:800px),(max-height:440px) {
  nav,header,.balance{gap:.3em}
  nav button{padding-inline:.27em}
  h3{font-size:1em}h2{font-size:1.13em}
  .paper p{margin:.38em 0}
  .quantity{margin:.35em 0}
  .paper{line-height:1.14}
  .operations,.paper button{font-size:12px}
  .operations button{padding:.3em}
  .quick{gap:.26em;font-size:12px}
  .quick button{padding:.35em .37em}
  .tray,.ledgers{gap:.3em}
}
@media(max-width:580px){
  :host{--u:clamp(30px,6.3vw,38px)}
  .bench{width:calc(9*var(--u))}
  h1{font-size:1.25em}
  .tray,.ledgers{display:flex;flex-direction:column;align-items:center;gap:1.3em}
  .tray > div,.ledgers section,.tray > aside,.ledgers aside{width:calc(7*var(--u))}
  .tray > div:first-child .pocket{width:calc(5*var(--u))}
  header{flex-wrap:wrap}
  nav{order:3;width:100%}
  .balance{margin-left:auto}
  .paper{min-height:auto}
  .atlas{display:block}
  .atlas .sheet{width:100%}
  .atlas section{padding:1em 0 0}
  .ledgers li{flex-wrap:wrap}
}
`;
