// Ink on the back of an atlas, crooked type, fibres pulled out by a pin.
// The shore and its faded drawing share contours, even the two small coats.
import * as T from "three";
import { random, PI, TURN } from "./workshop.js";
import { FINDS, ROUTES } from "../catalog.js";

function engraving(width, height, make, seed = 11) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d"), r = random(seed);
  ctx.lineCap = ctx.lineJoin = "round";
  const path = (points, shade, w = 1, fill) => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    if (shade) { ctx.lineWidth = w; ctx.strokeStyle = shade; ctx.stroke(); }
  };
  function circle(x, y, rad, fill, stroke, w = 1) {
    ctx.beginPath(); ctx.arc(x, y, rad, 0, TURN);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function text(word, x, y, size, color, limit) {
    ctx.font = "bold " + size + "px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(word, x, y, limit);
  }
  function sheet(color, edge = 5) {
    const border = [[edge, edge]];
    for (let i = edge; i < width - edge; i += 6) border.push([i, edge + 3 * r()]);
    for (let i = edge; i < height - edge; i += 4) border.push([width - edge - 7 * r(), i]);
    for (let i = width - edge; i > edge; i -= 5) border.push([i, height - edge - 4 * r()]);
    for (let i = height - edge; i > edge; i -= 4) border.push([edge + 5 * r(), i]);
    path(border, "#6b4425", 3, color);
    ctx.clip();
    for (let i = 0; i < 210; i++) {
      circle(r() * width, r() * height, 1 + 0.06 * height * r(), "rgba(64,21,9,.035)");
    }
    const shade = ctx.createRadialGradient(width * 0.45, height * 0.4, 0, width * 0.46, height * 0.5, width * 0.65);
    shade.addColorStop(0, "#e29d5500"); shade.addColorStop(1, "#60250063");
    ctx.fillStyle = shade; ctx.fillRect(0, 0, width, height);
  }
  make({ ctx, r, width, height, path, circle, text, sheet });
  const pixels = ctx.getImageData(0, 0, width, height);
  for (let j = 0; j < pixels.data.length; j += 4) {
    const grit = Math.floor((r() - 0.54) * 36);
    pixels.data[j] += grit;
    pixels.data[j + 1] += grit;
    pixels.data[j + 2] += grit;
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export function paper(map, glow = 0.052) {
  return new T.MeshStandardMaterial({
    map, alphaTest: 0.39, roughness: 0.88, side: T.DoubleSide,
    emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow,
  });
}

// Slate polished by a sleeve. Keep the centres of all three lines bare.
// The scored strokes which fall across them are separate, real geometry.
export function slate() {
  return engraving(896, 448, ({ ctx, path, circle, r }) => {
    const field = ctx.createLinearGradient(33, 0, 853, 453);
    field.addColorStop(0, "#443d34");
    field.addColorStop(.52, "#2c3332");
    field.addColorStop(1, "#272224");
    ctx.fillStyle = field;
    ctx.fillRect(0, 0, 896, 448);
    for (let i = 0; i < 210; ++i) {
      const x = r() * 828, y = 422 * r();
      path([[x, y], [x + 58, y + 6], [x + 142 * r(), y + 18 * r()]], "#fff6dd06", 6 + 19 * r());
    }
    const edge = "#edcf9586";
    for (const y of [26, 422]) {
      path([[36, y], [390, y - 4], [663, y], [848, y - 3]], edge, 3.8);
      path([[290, y - 6], [850, y + 3]], edge, 1.7);
    }
    for (const x of [36, 860]) {
      path([[x, 26], [x - 4, 308], [x + 1, 423]], edge, 3);
      for (const y of [26, 422]) circle(x, y, 9, edge, "#2b1b16", 1);
    }
    for (const y of [160, 288])
      for (let x = 61; x < 840; x += 37) path([[x, y + 3 * r()], [x + 10 + 6 * r(), y - r()]], "#fff0c452", 3.3);
    // A broken chalk line with powder falling out of the broad side.
    function chalk(points, colour, weight = 5) {
      path(points, colour, weight);
      for (let i = 0; i < 3; ++i)
        path(points.map(([x, y]) => [x + 10*r() - 5, y + 9*r() - 4]), colour + "72", weight * .35);
    }
    const sea = "#97e0dd", coal = "#f9d6a5", gold = "#ffc661";
    // An upright wave, the sheet of a tiny boat bellying towards it.
    chalk([[59, 119], [73, 125], [90, 114], [126, 115], [112, 131], [82, 130], [77, 119]], sea);
    chalk([[94, 112], [96, 65], [119, 103], [99, 103]], sea);
    chalk([[89, 79], [71, 105], [88, 105]], sea, 3.7);
    chalk([[139, 129], [142, 62], [127, 51], [112, 54], [110, 67], [122, 67]], sea);
    path([[130, 103], [133, 75], [129, 64]], sea, 2);
    for (const [x, y] of [[62, 72], [72, 62], [52, 87]]) circle(x, y, 3.6, sea);
    // The roof, an open window and a second thread of smoke.
    chalk([[59, 215], [98, 181], [146, 220], [59, 215]], coal, 6);
    chalk([[73, 223], [74, 258], [128, 257], [129, 219]], coal, 5);
    for (const x of [101, 114]) path([[x, 230], [x + 1, 242]], coal, 8);
    chalk([[81, 255], [82, 232], [93, 231], [94, 256]], coal, 3);
    chalk([[117, 194], [116, 183], [127, 182], [128, 204]], coal, 4);
    path([[122, 176], [137, 171], [136, 164], [154, 157]], coal + "9d", 3.5);
    // A pinned wheel of daylight just above the mould.
    circle(103, 341, 16, "#ffce652f", gold, 6);
    for (let i = 0; i < 12; i++) {
      const a = i * TURN / 12;
      const at = n => [103 + n * Math.sin(a), 341 + n * Math.cos(a)];
      chalk([at(25), at(i % 2 ? 32 : 39)], gold, 3.9);
    }
    chalk([[56, 367], [75, 398], [128, 395], [146, 364], [127, 381], [74, 383], [56, 367]], gold, 4.6);
    // Three tools drawn in the margin, all rubbed away at the same edge.
    for (const [y, colour] of [[95, sea], [223, coal], [351, gold]]) {
      circle(803, y, 30, "#141b1c5e", colour + "71", 2);
      circle(801, y - 1, 29, null, colour + "58", 3);
      for (let i = 0; i < 255; ++i) {
        const x = 43 + 803 * r();
        circle(x, y + 96 * r() - 42, 2.5 * r(), colour + "55");
      }
    }
    circle(802, 95, 14, null, sea, 6);
    path([[793, 77], [796, 84], [807, 80], [819, 86]], sea, 3);
    circle(792, 218, 9, null, coal, 5);
    chalk([[797, 224], [816, 240], [819, 235], [814, 231]], coal, 4);
    chalk([[790, 352], [799, 336], [818, 345], [807, 367], [790, 352]], gold, 4);
    path([[790, 352], [818, 345]], gold, 2);
  }, 48);
}

// A torn strip of the same atlas stock used at the route desk. The serial,
// negative in the stamp, and number of coins come from the real receipt.
export function voucher(slip) {
  const ink = "#422a18", red = "#982e19";
  const { itemId: id, paid, number, quantity } = slip;
  return engraving(256, 320, ({ ctx, sheet, path, circle, text }) => {
    sheet("#f8dfa1", 2);
    for (const y of [65, 73, 208]) path([[19, y], [237, y]], "#805831", 2);
    for (let x = 17; x < 241; x += 14) circle(x, 2, 5, "#311709");
    text("No. " + String(number).padStart(3, "0"), 128, 39, 32, ink, 223);
    text(FINDS[id].title, 128, 102, 31, ink, 217);
    ctx.save();
    ctx.translate(125, 151);
    ctx.rotate(-.16);
    if (id === "brass_key") {
      circle(-52, 0, 23, null, ink, 8);
      path([[-28, 0], [75, 0]], ink, 9);
      path([[45, 3], [45, 27], [37, 25]], ink, 10);
      path([[64, 3], [64, 22], [75, 31]], ink, 10);
      path([[-63, -6], [-82, -13], [-94, 4]], red, 4);
    } else if (id === "silver_spoon") {
      path([[-26, 0], [76, 0]], ink, 9);
      ctx.scale(1.35, 1);
      circle(-37, 0, 20, ink);
      path([[-46, -7], [-40, -11], [-33, -12]], "#f6cd82", 4);
    } else if (id === "mirror_shard") {
      path([[-48, -23], [40, -27], [58, 21], [-27, 32], [-48, -23]], ink, 7);
      path([[-14, -24], [3, -9], [-8, 3], [12, 22]], ink, 5);
      path([[3, -9], [26, -3]], ink, 3);
    } else if (id === "red_thread") {
      for (const x of [-34, 34]) path([[x, -28], [x, 28]], ink, 8);
      for (let y = -15; y <= 16; y += 6) path([[-32, y - 3], [29, y + 4]], red, 6);
      path([[24, 11], [51, 25], [77, 17]], red, 4);
    } else if (id === "copper_wire") {
      for (let i = -2; i <= 2; ++i) circle(i * 15, 0, 23, null, ink, 4);
      path([[39, 20], [76, 1]], ink, 5);
    } else {
      circle(0, 2, 30, null, ink, 7);
      circle(0, 2, 17, null, ink, 5);
      path([[-2, -3], [8, 8], [22, -3], [56, 12]], ink, 5);
    }
    ctx.restore();
    text(quantity + " × " + FINDS[id].price, 64, 242, 26, ink);
    text("+" + paid, 64, 279, 42, ink);
    ctx.translate(178, 257);
    ctx.rotate(-.19);
    circle(0, 0, 42, null, red, 6);
    circle(0, 0, 36, null, red, 2);
    text("PAID", 0, 0, 27, red, 62);
  }, number + 78);
}

export function tag(id) {
  return paper(engraving(640, 124, ({ ctx, sheet, text, path }) => {
    sheet("#e5c989");
    for (const y of [16, 106]) path([[33, y], [607, y]], "#875835", 2);
    ctx.translate(319, 63);
    ctx.rotate(-0.009);
    text(ROUTES[id].title, 0, 2, 65, "#331c15", 539);
  }, id.length + 5), 0.12);
}

export function atlas() {
  return paper(engraving(1440, 514, ({ ctx, r, path, circle, sheet }) => {
    sheet("#c59a60", 10);
    for (let i = 40; i < 1430; i += 42) {
      path([[i, 0], [i, 514]], "#5c351f2f", 1.5);
      if (i < 514) path([[0, i], [1440, i]], "#5c351f2f", 1.5);
    }
    for (let band = 0; band < 14; band++) {
      const line = [];
      for (let x = -2; x <= 1450; x += 7) {
        const y = 152 + 108 * Math.cos(x * 0.007 + 1) + 13 * Math.sin(0.032 * x) +
          6 * Math.cos(0.068 * x + band * 0.45) + (band - 5) * (9 + 6 * Math.cos(0.024 * x)) + 3 * r();
        line.push([x, y]);
      }
      path(line, band === 5 ? "#543425aa" : "#5434255e", band === 5 ? 4 : 1.9);
    }
    for (let i = 0; i < 120; i++) {
      const x = 36 + r() * 1330, y = 25 + r() * 454;
      const s = 15 * r();
      path([[x, y], [x + s * 0.65, y - s], [x + s, y]], "#693b267a", 2);
    }
    for (let i = 0; i < 24; i++) {
      const a = i * PI / 12, l = i % 3 === 0 ? 192 : 118;
      const c = Math.cos(a), s = Math.sin(a);
      path([[720 + 12 * s, 242 - 12 * c], [720 + l * c, 242 + l * s], [720, 242]], null, 0, i % 2 ? "#5841323f" : "#dda0454b");
    }
    for (const radius of [26, 138, 143, 167, 185, 193]) circle(720, 242, radius, null, "#77472d84", 2);
    ctx.setLineDash([11, 9]);
    path([[102, 442], [290, 135], [551, 420], [712, 126], [1196, 187], [999, 343], [1243, 430]], "#7b291a", 5);
    ctx.setLineDash([]);
    for (const x of [146, 487, 706, 951, 1267]) {
      path([[x, 3], [x + 12, 506]], "#53231326", 7);
      path([[x + 4, 3], [x + 15, 512]], "#f7e0b138", 3);
    }
  }), 0.021);
}

function coast({ ctx, r, path, circle, width, height }, faded) {
  const ink = faded ? "#61453694" : "#20303f", near = faded ? "#6641298c" : "#101d2e";
  if (!faded) {
    const sky = ctx.createLinearGradient(0, 16, 0, 410);
    sky.addColorStop(0, "#173847"); sky.addColorStop(0.31, "#558a8e");
    sky.addColorStop(0.54, "#ffbd71"); sky.addColorStop(0.55, "#3d827f"); sky.addColorStop(1, "#102738");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
  }
  const x = 552, y = 151;
  for (let i = 0; i < 34; i++) {
    const a = TURN * i / 34, d = (i % 2 ? 72 : 90) + 10 * r();
    path([[x + 52 * Math.cos(a), y + 52 * Math.sin(a)], [x + d * Math.cos(a), y + d * Math.sin(a)]],
      faded ? "#835a3670" : "#fff8af93", 2);
  }
  circle(x, y, 46, faded ? "#ffeda538" : "#fff9ce", faded ? ink : "#fff89a", 3);
  for (let i = 0; i < 14; i++) {
    const y = 38 + 17 * r() + 9 * i;
    path([[88, y], [154, y + 1], [210 + r() * 132, y - 5]], faded ? "#78442134" : "#b6d8c852", 2);
  }
  path([[0, 146], [158, 167], [196, 152], [250, 190], [338, 203], [345, 216], [0, 225]], ink, 3, ink);
  path([[640, 225], [654, 212], [692, 196], [715, 190], [726, 173], [798, 173], [820, 230]], ink, 3, ink);
  path([[0, 225], [820, 225]], ink, 3);
  for (let i = 0; i < 146; i++) {
    const x = r() * 820, y = 231 + r() * 123;
    const l = 7 + r() * 25;
    const glint = Math.abs(x - 536) < (y - 188) * 0.65;
    path([[x, y], [x + 0.68 * l, y - 3 * r()], [x + l, y]], faded ? "#532b204d" : glint ? "#ffd886b8" : "#aad5c788", 0.8 + 2.7 * r());
  }
  // A roughly hacked doorway. Far apart, they are still just two pairs of
  // boots on a threshold. The second is barely there until the light catches.
  path([[0, 0], [820, 0], [820, 420], [724, 420], [712, 67], [104, 76], [118, 420], [0, 420]], null, 0, near);
  path([[0, 336], [236, 341], [289, 330], [596, 341], [801, 324], [810, 420], [0, 420]], ink, 4, near);
  function shadow(cx, cy, h, coat) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(h, h);
    circle(0, -94, 18, coat, ink, 3);
    path([[-16, -75], [-20, -56], [-32, -19], [-15, -18], [-12, 0], [-6, 0], [-2, -18],
      [7, -19], [10, 0], [16, 0], [16, -18], [28, -20], [14, -78], [3, -83]], ink, 3, coat);
    path([[-9, -76], [17, -71], [33, -69], [55, -80]], faded ? "#88522f94" : "#f59653", 6);
    ctx.restore();
  }
  shadow(334, 352, 1, faded ? "#49301faf" : "#172034");
  ctx.save();
  if (faded) ctx.globalAlpha = 0.59;
  shadow(442, 347, 0.79, faded ? "#694027a3" : "#933f2a");
  ctx.restore();
  path([[348, 283], [388, 310], [430, 294]], faded ? "#553e2c3a" : "#1c2831", 8);
  for (let i = 0; i < 110; i++) {
    const x = r() * 820, y = r() * 410;
    path([[x, y], [x + 12, y + 0.9]], "#ffedba23", 1.5);
  }
}

export function shore(faded) {
  return engraving(810, 410, (b) => {
    if (faded) b.sheet("#d2ae70");
    coast(b, faded);
  }, 761);
}

export function tide() {
  return paper(engraving(480, 480, ({ ctx, path, circle, r }) => {
    circle(240, 240, 239, "#183440");
    ctx.clip();
    circle(277, 150, 44, "#d3ddc4");
    for (let i = 0; i < 65; i++) {
      const a = r() * TURN, d = 118 + 97 * r();
      circle(240 + Math.sin(a) * d, 240 + Math.cos(a) * d, r() * 3, "#b5d7cc");
    }
    const wave = [[-2, 12], [101, 17], [154, 88], [180, 97], [166, 164], [179, 240],
      [169, 255], [193, 307], [178, 336], [237, 354], [385, 315], [481, 330], [481, 480], [-2, 480]];
    path(wave, "#b9ddc9", 12, "#2d7e8b");
    for (let i = 0; i < 26; i++) {
      const u = [];
      for (let v = 0; v < 27; v++) u.push([142 - i * 8 + 14 * Math.sin(v * 0.72 + i * 0.24) + r() * 3, 65 + 18 * v]);
      path(u, i % 4 ? "#e5f1bb75" : "#293634a0", 2.1);
    }
    for (let i = 0; i < 87; i++) {
      const x = 188 + r() * 270, y = 347 + 94 * r() + 20 * Math.sin(x * 0.023);
      path([[x, y], [x + 27 * r(), y + r() * 3]], "#cbe9c8aa", 1.7);
    }
    circle(305, 299, 19, null, "#f8db81", 7);
  }), 0.43);
}

export function slit() {
  const map = engraving(480, 480, ({ ctx, path, circle, r }) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 480);
    sky.addColorStop(0, "#112436"); sky.addColorStop(0.7, "#507583"); sky.addColorStop(1, "#d3bf95");
    circle(240, 240, 239, sky); ctx.clip();
    for (let i = 0; i < 130; i++) circle(480 * r(), 480 * r(), 1.3 * r(), "#c7e0db");
    circle(260, 158, 40, "#e2ede1");
    for (let k = 0; k < 2; k++) for (let i = 0; i < 15; i++) {
      const x = i * 36 - 20, y = 230 + 75 * k + 70 * r();
      path([[x, 488], [x + 5, y], [x + 52, y + 15], [x + 45, 500]], null, 0, k ? "#172b32" : "#2b4047");
    }
    for (let i = 0; i < 22; i++) {
      const x = 35 + 430 * r(), y = 312 + 121 * r();
      path([[x, y], [x, y + 11]], "#fabf85", 3.7);
    }
  });
  return new T.MeshBasicMaterial({ map, alphaTest: 0.5, color: 0xcde7ff });
}

// The front of an old match sleeve. A scrap of the same lighthouse can be
// recognised in the drawing even after its water has rubbed away.
export function matchPaper() {
  return paper(engraving(736, 112, ({ ctx, path, circle, sheet, r }) => {
    sheet("#c7914e", 2);
    ctx.fillStyle = "#78402a";
    ctx.fillRect(11, 10, 712, 92);
    const leading = "#dfac62", sky = "#334850";
    for (const y of [15, 97]) path([[14, y], [718, y]], leading, 3);
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(368, 56); ctx.scale(s, 1);
      for (let i = 0; i < 6; i++) {
        const x = i * 44 + 96, y = i % 2 ? -11 : 13;
        path([[x - 17, y - 9], [x + 1, y + 4], [x + 21, y + 3]], "#b2663a", 3);
        path([[x - 7, y], [x, y - 14], [x + 7, y], [x, y + 12]], leading, 2, i % 2 ? "#904029" : sky);
        circle(x, y, 3.8, leading);
      }
      for (const y of [-30, 33]) path([[99, y], [339, y]], "#c08145", 2);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(368, 56); ctx.scale(1.72, 1);
    circle(0, 0, 51, sky, leading, 5); ctx.clip();
    for (let i = 0; i < 38; i++) circle(-46 + 92 * r(), -47 + 61 * r(), 1.3 * r(), "#dfc883");
    circle(-19, -15, 13, "#eeb365");
    path([[4, 18], [10, -22], [16, -22], [20, 18]], leading, 2, leading);
    path([[5, -24], [13, -34], [22, -24]], leading, 1, leading);
    path([[14, -20], [11, -18], [-55, 12]], "#f7d388", 2);
    for (let i = 0; i < 5; i++) {
      const y = 17 + 6 * i;
      path(Array.from({ length: 42 }, (_, j) => [j * 3 - 58, y + 2 * Math.sin(j * 0.83 + 1.5 * i)]), leading, 2);
    }
    ctx.restore();
    for (let i = 0; i < 122; i++) {
      const x = r() * 736, y = r() * 112;
      path([[x, y], [x + r() * 18, y + 1]], "#ffd38d34", 0.4 + 2 * r());
    }
  }, 521));
}
