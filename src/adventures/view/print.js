// Small, physical impressions. These are textures on worn metal and paper.
// The same stamp is on the wall way, the return arches and the little signs.
import { CanvasTexture, SRGBColorSpace } from "three";
import { random } from "../measure.js";

const turn = Math.PI * 2;
export function print(w, h, draw, seed = 7, wear = 1) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d"), roll = random(seed);
  g.lineJoin = g.lineCap = "round";
  const ink = {
    g, roll,
    paper(colour) {
      g.fillStyle = colour;
      g.fillRect(0, 0, w, h);
    },
    line(pts, colour, size = 2) {
      g.strokeStyle = colour;
      g.lineWidth = size;
      g.beginPath();
      for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.stroke();
    },
    circle(x, y, r, colour, size = 0, a = 0, b = turn) {
      g.beginPath();
      g.arc(x, y, r, a, b);
      if (size) { g.lineWidth = size; g.strokeStyle = colour; g.stroke(); }
      else { g.fillStyle = colour; g.fill(); }
    },
    letters(text, x, y, height, colour, spacing = 1.8, font = "Georgia,serif") {
      g.save();
      g.font = "bold " + height + "px " + font;
      g.fillStyle = colour;
      const width = (s) => g.measureText(s).width + spacing;
      x -= ([...text].reduce((n, s) => n + width(s), 0) - spacing) * 0.5;
      for (const ch of text) {
        g.save();
        g.translate(x, y + (roll() - 0.5) * height * 0.05);
        g.rotate((roll() - 0.5) * 0.062);
        g.fillText(ch, 0, 0);
        g.restore();
        x += width(ch);
      }
      g.restore();
    },
  };
  draw(ink);
  if (wear) {
    const bits = g.getImageData(0, 0, w, h), p = bits.data;
    for (let i = 0; i < p.length; i += 4) {
      const scruff = ((roll() - 0.48) * 27 - (roll() < 0.023 ? 54 : 0)) * wear;
      p[i] += scruff;
      p[i + 1] += scruff * 0.84;
      p[i + 2] += scruff * 0.73;
    }
    g.putImageData(bits, 0, 0);
    for (let i = 0; i < w * h / 120; i++) {
      const x = w * roll(), y = h * roll();
      ink.line([x, y, x + roll() * w * 0.14, y + (roll() - 0.5) * 14],
        roll() < 0.54 ? "#10080029" : "#ffedd319", 0.3 + roll() * 1.1);
    }
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Stamp the same device onto both ends of a trip. Its centre is (192, 135).
export function device({ g, line, circle, roll }, sea, gold) {
  if (sea) {
    for (let k = 0; k < 4; k++) {
      const pts = [];
      for (let i = 0; i < 53; i++) {
        const y = 62 + i * 2.6, x = 176 - 13 * k + Math.sin(y * 0.115 + k * 0.65) * 6;
        pts.push(x + roll() * 3, y + 5 * k);
      }
      line(pts, k ? "#70acab" : gold, 6 - k);
    }
    g.save();
    g.translate(236, 132);
    g.rotate(0.22);
    line([-30, 34, -30, -35, 30, -35, 30, 34, -30, 34], gold, 9);
    line([-30, -3, 30, -3], gold, 6);
    line([0, -35, 0, 34], gold, 5);
    g.restore();
    line([100, 201, 284, 201], "#75bab9", 5);
    for (let k = 0; k < 9; k++) {
      const x = 155 + roll() * 110;
      line([x, 207 + 7 * roll(), x + 8 + roll() * 19, 208], gold, 2);
    }
  } else {
    circle(188, 144, 39, "#f5b157");
    circle(188, 144, 27, gold, 4);
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.45;
      line([188 + Math.sin(a) * 49, 144 - Math.cos(a) * 49,
        188 + Math.sin(a) * 78, 144 - Math.cos(a) * 78], gold, 7);
    }
    line([103, 157, 129, 186, 177, 196, 209, 196, 248, 180, 283, 151], gold, 10);
    line([123, 185, 104, 200], gold, 14);
    circle(265, 200, 7, "#ff9842");
    circle(282, 181, 4, "#ff9842");
  }
}

// The ocean breaks against the *side* of this window. The other die is
// stamped with seven rays coming out of a pouring spoon.
export function seal(sea) {
  return print(384, 384, ({ g, line, circle, paper, letters, roll }) => {
    const gold = "#f4d399", shadow = "#492710", ground = sea ? "#14323a" : "#4a231d";
    paper("#966137");
    circle(192, 192, 186, shadow, 6);
    circle(192, 192, 180, "#ecd093", 5);
    circle(192, 192, 174, ground);
    circle(192, 192, 162, "#d8a25c", 3);
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * turn;
      circle(192 + 168 * Math.cos(a), 192 + 168 * Math.sin(a), i % 4 ? 1.4 : 2, gold);
    }
    device({ g, line, circle, roll }, sea, gold);
    letters(sea ? "STANDING" : "NOON", 192, 254, 32, gold);
    letters(sea ? "SEA" : "FOUNDRY", 192, 290, sea ? 36 : 30, gold);
    line([169, 310, 214, 310], "#bc8543", 4);
  }, sea ? 22 : 17);
}

export function warning(sea) {
  return print(768, 384, ({ g, line, circle, paper, letters, roll }) => {
    const ink = "#3e271d", red = "#892b1c", pale = "#e3c18e";
    paper("#bf935b");
    g.fillStyle = pale;
    g.fillRect(11, 11, 746, 362);
    g.strokeStyle = "#704824";
    g.lineWidth = 4;
    g.strokeRect(22, 22, 724, 340);
    if (sea) {
      for (let j = 0; j < 6; j++) {
        const x = 150 + j * 45, y = 103 + (j % 2 ? 14 : -14);
        g.fillStyle = j > 2 ? ink : red;
        g.beginPath();
        g.ellipse(x, y, 14, 10, -0.2, 0, turn);
        g.fill();
        circle(x - 19, y, 5, g.fillStyle);
      }
      line([103, 124, 100, 85, 117, 61, 113, 98, 130, 130, 116, 122, 100, 161], red, 7);
      for (let i = 0; i < 6; i++) line([410 + i * 7, 52, 433 + i * 7, 162], ink, 3);
      line([520, 78, 554, 89, 592, 79, 602, 97, 607, 116, 566, 127, 518, 116, 520, 78], ink, 6);
      line([536, 73, 545, 60, 564, 60, 580, 73], ink, 6);
      line([496, 131, 525, 137, 541, 124, 564, 146, 596, 136, 622, 146, 661, 133], red, 7);
      circle(629,77,29,ink,5,Math.PI*1.075,Math.PI*1.5);
      circle(629,77,29,red,7,Math.PI*1.5,Math.PI*1.925);
      line([629,77,645,57],ink,5);
      circle(629,77,4,ink);
    } else {
      const shadow = [95, 75, 355, 75, 329, 140, 70, 140, 95, 75];
      line(shadow, ink, 5);
      for (let x = 100; x < 350; x += 8) line([x, 81, x - 21, 134], ink, 6);
      for (const x of [129, 202, 275]) {
        circle(x, 107, 23, pale, 7);
        circle(x - 3, 104, 14, red, 12);
      }
      line([387, 106, 431, 106, 414, 89, 431, 106, 414, 122], red, 7);
      circle(560, 100, 31, red, 7);
      for (let i = 0; i < 11; i++) {
        const a = turn * i / 11, c = Math.cos(a), s = Math.sin(a);
        line([560 + c * 39, 100 + s * 39, 560 + c * 56, 100 + s * 56], red, 6);
      }
      for (let x = 0; x < 8; x++) for (const a of [489, 690])
        line([a - x * 6, 75, a - x * 6 - 10, 135], ink, 5);
    }
    for (let i = 0; i < 7; i++) circle(374 + (roll() - 0.5) * 616, 184, 1, ink);
    line([65, 184, 708, 184], ink, 3);
    letters(sea ? "Wet salt keeps your prints." : "Dents follow the shadow.", 384, 246, 43, ink, 0.4);
    letters(sea ? "Iron breaks the trail." : "Cut it with light.", 384, 312, 44, red, 0.4);
  }, sea ? 753 : 734, 1.3);
}
