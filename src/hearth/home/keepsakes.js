import * as T from "three";
import { project } from "./optics.js";
import { workshop, HALF, PI, TURN, brass, bronze, iron, silver, cord, linen, tar } from "./workshop.js";
import { button, coin, find, key, spool } from "./pieces.js";
import { paper, shore } from "./prints.js";
import { teacup } from "./salvage.js";

function buyer(shop, coat) {
  const b = shop.sub([1.69, 0, 3.878], [0, -HALF]);
  const c = b.sub([0, 0.211, 0.077]);
  c.box([0, 0, -0.031], [0.327, 0.328, 0.053], 0x79513b, "wood", 0.008);
  c.box([0, -0.022, -0.005], [0.266, 0.287, 0.019], bronze, "metal", 0.01);
  c.disc([0, 0, 0.011], 0.118, 0.016, brass, "metal", [HALF], 40);
  c.disc([0, 0, 0.021], 0.095, 0.006, 0x21120d, "metal", [HALF], 40);
  c.ring([0, 0, 0.022], 0.119, 0.007, bronze, "metal", [], 40);
  c.ring([0, 0, 0.029], 0.099, 0.005, 0xe0af60, "metal", [], 40);
  for (let i = 0; i < 14; i++) {
    const a = TURN * i / 14;
    c.knob([0.109 * Math.sin(a), 0.109 * Math.cos(a), 0.023], [0.0037, 0.0037, 0.0027], iron);
  }
  // A grille sunk behind the slot. Just enough light for an unexpected tooth.
  const coals = new T.MeshBasicMaterial({ color: 0xbd481e });
  for (let i = -4; i < 5; i++) {
    const h = Math.sqrt(0.096 ** 2 - (i * 0.019) ** 2);
    c.rod([i * 0.019, -h, 0.039], [i * 0.019, h, 0.039], 0.0019, 0x805134);
    c.rod([i * 0.019 + 0.006, -h * 0.81, 0.025], [i * 0.019 + 0.006, h * 0.81, 0.025], 0.0007, 0xffffff, coals, 0.00065, 5);
  }
  c.ring([0, 0, 0.036], 0.096, 0.004, bronze, "metal", [], 40);
  const copy = workshop(coat, 93);
  key(copy);
  copy.wire([[-0.029, 0, 0.011], [-0.021, 0.008, 0.012], [-0.028, 0.009, 0.009],
    [-0.043, 0.009, -0.026], [-0.049, 0.005, -0.044]], 0.0014, cord);
  const loop = c.sub([0.002, 0.032, 0.0258], [0, 0, -0.096]);
  const echo = loop.add(copy.assemble("the wrong side"), [0, 0, 0], [HALF]);
  c.box([0, -0.027, 0.047], [0.184, 0.06, 0.013], 0xb98743, "metal", 0.006);
  c.box([0, -0.02, 0.054], [0.144, 0.012, 0.003], tar, "metal");
  c.box([0, -0.012, 0.058], [0.155, 0.005, 0.009], 0xd29c53, "metal");
  c.ring([0, 0.137, 0.01], 0.0188, 0.0029, brass, "metal", [], 23);
  c.rod([-0.011, 0.137, 0.01], [0.008, 0.147, 0.01], 0.0031, brass);
  c.rod([-0.011, 0.137, 0.01], [0.008, 0.127, 0.01], 0.0031, brass);
  b.box([0, 0.09, 0.116], [0.354, 0.02, 0.157], 0xe1bb8a);
  for (const sign of [-1, 1]) {
    b.box([sign * 0.155, 0.063, 0.095], [0.024, 0.086, 0.13], 0xb7936d, "plank", 0.003);
    b.rod([sign * 0.101, 0.103, 0.096], [sign * 0.101, 0.103, 0.181], 0.003, bronze);
  }
  b.box([0, 0.103, 0.147], [0.208, 0.005, 0.078], 0xc29960, "metal");
  for (let i = 0; i < 4; i++) coin(b, [-0.077 + 0.011 * i, 0.107 + 0.0018 * i, 0.142 + Math.sin(i * 2.4) * 0.011], i * 0.13);
  b.wire([[0.151, 0.145, 0.106], [0.161, 0.126, 0.161], [0.138, 0.106, 0.189], [0.132, 0.057, 0.212]], 0.002, cord);
  const record = workshop(coat, 56);
  record.box([0, 0.002, 0], [0.055, 0.003, 0.073], linen, "plaster", 0.001);
  record.disc([0.012, 0.004, 0.02], 0.009, 0.001, cord, "paint", [], 8);
  for (let i = 0; i < 5; i++) record.box([-0.004, 0.0038, -0.024 + i * 0.007], [0.032 - 0.007 * Math.cos(i), 0.0004, 0.0014], tar, "paint", 0);
  const stub = b.add(record.assemble("last receipt"));
  let count, press = -10, print = false;
  return (model, clock) => {
    if (count !== undefined && count !== model.profile.sales) print = true;
    count = model.profile.sales;
    if (print && !model.menu) { press = clock; print = false; }
    // First the card creeps out of the slot. Then it tips over the lip,
    // lands on the tray and springs once on its folded edge.
    const t = clock - press;
    const feed = T.MathUtils.smoothstep(t, 0, .26), drop = T.MathUtils.smoothstep(t, .205, .53);
    const bounce = t < .5 ? 0 : Math.max(0, Math.sin((t - .5) * 33)) * .012 * Math.exp(-13 * (t - .5));
    const tip = Math.sin(Math.PI * drop);
    stub.position.set(.036 + .004 * drop, .191 - .085 * drop + bounce, .131 + .032 * feed - .012 * drop);
    stub.rotation.set(.76 * tip + .04 * drop, -.21 * drop, -.06 * tip, "YXZ");
    stub.scale.z = Math.max(.02, feed);
    echo.visible = model.home.soldIds.includes("brass_key");
    stub.visible = model.profile.sales > 0;
    const heat = 1.03 + .18 * Math.sin(clock * 2.3) * Math.sin(clock * 6.7) + .78 * (1 - drop);
    coals.color.setRGB(.51 * heat, .09 * heat, .018 * heat);
  };
}

function drawer(shop, coat) {
  const b = shop.sub([1.69, 0, 4.217], [0, -HALF]);
  b.box([0, 0.057, 0.198], [0.325, 0.111, 0.13], 0xc39269, "plank", 0.005);
  b.box([0, 0.113, 0.177], [0.348, 0.017, 0.306], 0xf6ce99, "wood", 0.004);
  for (const x of [-0.086, 0.073]) {
    const d = b.sub([x, 0.062, 0.267 + 0.03 * Math.sign(x)]);
    d.box([0, 0.008, 0], [0.148, 0.056, 0.062], 0xcb975d);
    d.box([0, 0, 0.028], [0.15, 0.078, 0.016], linen, "wood");
    d.box([0, 0.011, 0.038], [0.053, 0.026, 0.005], bronze, "metal");
    d.knob([0, 0.008, 0.048], 0.0078, brass);
    d.ring([0, -0.006, 0.05], 0.016, 0.0023, brass, "metal", [-0.17]);
  }
  b.box([0, 0.276, 0.049], [0.358, 0.338, 0.036], 0xb5855a, "bark");
  for (const y of [0.179, 0.26, 0.349]) {
    b.box([0, y, 0.118], [0.346, 0.011, 0.123], linen);
    for (const x of [-0.154, 0.154]) b.box([x, y - 0.029, 0.118], [0.008, 0.068, 0.105], 0xac7c4d, "plank");
  }
  spool(b, [-0.087, 0.123, 0.248], 0.024, 0.064, 0x485c60);
  button(b, [-0.025, 0.122, 0.275], 0.017, 0xc48c46);
  button(b, [-0.003, 0.122, 0.254], 0.012, 0x994c39);
  b.wire([[-0.087, 0.144, 0.27], [-0.05, 0.124, 0.269], [-0.021, 0.126, 0.306], [0.001, 0.123, 0.306]], 0.0013, 0x485c60);
  const display = [["red_thread", -0.09, 0.186], ["wax", 0.045, 0.186], ["brass_key", -0.073, 0.267],
    ["mirror_shard", 0.059, 0.267], ["silver_spoon", -0.052, 0.356], ["copper_wire", 0.089, 0.356]];
  const spoils = display.map(([id, x, y], i) => {
    const item = workshop(coat, 47 + i);
    find(item, id);
    const laid = id === "brass_key" || id === "silver_spoon" || id === "mirror_shard";
    const mesh = b.add(item.assemble(id), [x, y + (laid ? 0.024 : 0), 0.142], [laid ? 0.83 : 0, 0.1, i % 2 ? 0.08 : -0.06]);
    return { mesh, id };
  });
  return ({ profile }) => {
    const stock = [...profile.stock.drawer, ...profile.stock.lining];
    for (const { mesh, id } of spoils) mesh.visible = stock.some((s) => s?.itemId === id);
  };
}

function history(shop, coat) {
  const b = shop.sub([1.274, 0, 4.75], [0, PI]);
  b.box([0, 0.062, 0.118], [0.444, 0.124, 0.205], 0x976347, "plank", 0.005);
  b.box([0, 0.132, 0.121], [0.473, 0.018, 0.211], 0xd5a879);
  b.box([0, 0.257, 0.051], [0.391, 0.226, 0.018], 0xe7bd86, "wood", 0.006);
  b.box([0, 0.26, 0.065], [0.351, 0.175, 0.011], 0x403a33, "paint");
  // Three carved counts, in the same order as the pins on the chart.
  const tallies = [];
  for (const [row, id, ink] of [[0, "cellar", 0x9ababd], [1, "house", 0xd5a774], [2, "attic", 0xe6bd73]]) {
    const y = 0.31 - row * 0.05;
    b.ring([-0.144, y, 0.074], 0.011, 0.002, ink);
    if (row === 0) b.rod([-0.144, y - 0.008, 0.074], [-0.144, y + 0.009, 0.074], 0.002, ink);
    else if (row === 1) b.rod([-0.151, y, 0.074], [-0.136, y, 0.074], 0.002, ink);
    else b.knob([-0.144, y, 0.074], 0.004, ink);
    // Keep the strokes in scoring order so each row needs one draw, even
    // after the board has been cut through a dozen nights.
    const mark = workshop(coat, row + 41);
    for (let k = 0; k < 15; k++) {
      const set = -0.113 + Math.floor(k / 5) * 0.089;
      const x = set + (k % 5) * 0.015;
      mark.rod([k % 5 === 4 ? set - 0.003 : x, -0.012 + 0.001 * Math.sin(k), 0], [x + 0.002, 0.011, 0],
        0.0017, ink, "paint", 0.001, 4);
    }
    const marks = b.add(mark.assemble("scored chalk"), [0, y, 0.072]);
    const geometry = marks.children[0].geometry;
    tallies.push({ id, marks, geometry, per: geometry.index.count / 15 });
  }
  const plate = b.sub([0.07, 0.146, 0.162]);
  plate.disc([0, 0, 0], 0.048, 0.007, iron, "metal", [], 25, 0.06);
  plate.ring([0, 0.006, 0], 0.06, 0.0028, brass, "metal", [HALF]);
  teacup(b.sub([-0.033, 0.142, 0.168], [0, -0.25]));
  teacup(b.sub([0.166, 0.142, 0.135], [0, -2.9]), true);
  // A crossed pair of rushes for a little pair of tongs. Chalk crumbs near
  // the board have been rubbed off the ends of two very old sticks.
  b.rod([0.164, 0.144, 0.175], [0.194, 0.144, 0.113], 0.0024, linen, "wood", 0.0015);
  b.rod([0.152, 0.144, 0.166], [0.196, 0.144, 0.135], 0.0018, linen, "wood", 0.002);
  b.rod([-0.113, 0.147, 0.116], [-0.072, 0.147, 0.104], 0.004, 0xd6b690, "plaster", 0.0046);
  b.rod([-0.058, 0.147, 0.101], [-0.032, 0.147, 0.108], 0.004, 0xadc9b6, "plaster", 0.0042);
  for (let k = 0; k < 19; k++) b.box([-0.136 + 0.091 * b.rand(), 0.142, 0.099 + 0.032 * b.rand()],
    [0.002, 0.002 * b.rand(), 0.0014], linen, "plaster", 0, [0, 6 * b.rand()]);
  const bread = workshop(coat, 943);
  // One shared heel, split by hand.
  for (const side of [-1, 1]) {
    const piece = bread.sub([side * 0.02, 0.005, -0.002 * side], [0, side * 0.168]);
    piece.knob([0, 0.012, 0], [0.021, 0.021, 0.035], 0xc7823a, "plaster", [], 15);
    piece.knob([-0.011 * side, 0.014, 0], [0.0106, 0.016, 0.033], 0xffdfaa, "plaster", [], 12);
    for (let n = -1; n <= 1; n++) piece.rod([-0.01, 0.03 - 0.004 * n * n, n * 0.017 + 0.006],
      [0.012, 0.029 - 0.004 * n * n, n * 0.017 - 0.006], 0.0029, linen, "paint", 0.0018, 5);
  }
  for (let k = 0; k < 14; k++) {
    const a = k * 2.39;
    bread.knob([0.043 * Math.sin(a), 0.005, 0.042 * Math.cos(a)], [0.003, 0.002, 0.0028], linen, "plaster", [], 6);
  }
  const supper = plate.add(bread.assemble("supper"));
  const treasure = workshop(coat, 836);
  for (let i = 0; i < 11; i++) coin(treasure, [0.004 * Math.sin(i), 0.002 * i + 0.001, 0.002 * Math.cos(i)], i);
  const hoard = b.add(treasure.assemble("stamped coins"), [-0.11, 0.142, 0.169]);
  return ({ home, profile }) => {
    for (const { id, marks, geometry, per } of tallies) {
      const count = home.wins[id] + (id === "house" ? home.earlier.nights : 0);
      marks.visible = count > 0;
      geometry.setDrawRange(0, per * Math.min(15, count));
    }
    supper.visible = !!(home.meals || home.earlier.safe);
    hoard.visible = !!profile.coins;
    hoard.scale.y = 0.1 + Math.min(1.7, profile.coins / 11);
  };
}

function drawing(shop) {
  const b = shop.sub([0.792, 0, 4.75], [0, PI]);
  const wall = b.sub([0, 0.3, 0.065], [0, 0, 0.023]);
  wall.box([0, 0, -0.008], [0.443, 0.238, 0.019], 0xbf9469, "plank", 0.003);
  wall.panel([0, 0, 0.003], [0.418, 0.212], paper(shore(true), 0.05));
  for (const sign of [-1, 1]) {
    wall.rod([-0.222, sign * 0.107, 0.009], [0.224, sign * 0.11, 0.01], 0.0076, 0xcfab78, "bark", 0.0065, 8);
    wall.rod([0.21 * sign, -0.118, 0.01], [0.21 * sign, 0.12, 0.009], 0.007, 0xbc895c, "wood", 0.0066);
    wall.knob([0.198 * sign, 0.096, 0.009], 0.005, brass);
  }
  const projectShore = project(wall, b);
  // Pocket watch, stripped of its movement. Nothing starts until the player
  // seats the two pieces. The shutter can be operated again at any time.
  b.box([0, 0.03, 0.188], [0.332, 0.059, 0.304], 0xd1aa77, "plank", 0.008);
  b.box([0, 0.06, 0.188], [0.353, 0.009, 0.319], linen, "wood");
  const lens = b.sub([0, 0.133, 0.25], [-0.29]);
  // A pair of flattened bottle tops mark where the two fragments lie.
  for (const side of [-1, 1]) {
    const x = 0.116 * side;
    b.disc([x, 0.065, 0.265], 0.05, 0.006, bronze, "metal", [], 24, 0.053);
    b.disc([x, 0.068, 0.265], 0.047, 0.002, side < 0 ? 0x456a76 : 0x824d34, "sack", [], 24);
    b.ring([x, 0.07, 0.265], 0.052, 0.0018, brass, "metal", [HALF], 24);
    for (let i = 0; i < 26; i++) {
      const a = i * TURN / 26;
      b.box([x + 0.052 * Math.sin(a), 0.067, 0.265 + 0.052 * Math.cos(a)],
        [0.006, 0.008, 0.002], bronze, "metal", 0, [0.06, a]);
    }
    b.rod([side * 0.037, 0.07, 0.248], [side * 0.021, 0.114, 0.204], 0.005, bronze);
    b.knob([side * 0.033, 0.069, 0.238], [0.012, 0.006, 0.014], brass);
  }
  lens.disc([0, 0, 0], 0.069, 0.027, bronze, "metal", [HALF], 42);
  lens.disc([0, 0, 0.014], 0.061, 0.003, 0x31332e, "metal", [HALF], 38);
  lens.ring([0, 0, 0.016], 0.065, 0.0052, brass, "metal", [], 43);
  lens.ring([0, 0, 0.017], 0.044, 0.0035, tar, "metal", [], 37);
  lens.ring([0, 0, 0.017], 0.017, 0.0028, bronze);
  lens.ring([0, 0.079, 0], 0.011, 0.0027, brass);
  for (let i = 0; i < 36; i++) {
    const a = i * TURN / 36, h = i % 3 ? 0.055 : 0.05;
    lens.rod([Math.cos(a) * h, Math.sin(a) * h, 0.016], [Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0.016], 0.0007, brass, "metal", 0.0009, 4);
  }
  const glass = (color) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.46, roughness: 0.24, metalness: 0.27 });
  const ring = new T.Mesh(new T.TorusGeometry(0.044, 0.004, 8, 42), glass(0x44aaaf));
  const sun = new T.Mesh(new T.IcosahedronGeometry(0.016, 1), glass(0xffae37));
  lens.add(ring); lens.add(sun);
  const arm = new T.Group();
  const handle = new T.Mesh(new T.CylinderGeometry(0.0026, 0.0021, 0.028, 7), glass(0x91521f));
  handle.position.y = 0.014;
  const thumb = new T.Mesh(new T.SphereGeometry(0.007, 9, 6), glass(0xb43e1c));
  thumb.position.y = 0.028;
  arm.add(handle, thumb);
  lens.add(arm, [0.061, -0.018, 0.01]);
  const objects = [["tide_ring", ring, -0.116], ["sun_crumb", sun, 0.116]];
  return ({ home, projection }) => {
    const intensity = projectShore(projection);
    arm.rotation.z = -0.81 - intensity * 1.4;
    for (const [id, item, x] of objects) {
      item.visible = home.clues.includes(id);
      const fitted = home.seated.includes(id);
      if (fitted) item.position.set(0, 0, 0.021);
      else {
        const y = (item === ring ? 0.074 : 0.085) - 0.133;
        item.position.set(x, Math.cos(0.29) * y - 0.015 * Math.sin(0.29), 0.015 * Math.cos(0.29) + y * Math.sin(0.29));
      }
      item.rotation.x = fitted ? 0 : 0.29 - HALF;
      item.material.emissiveIntensity = 0.25 + 1.58 * intensity;
    }
  };
}

export function keepsakes(shop, coat) {
  const parts = [buyer(shop, coat), drawer(shop, coat), history(shop, coat), drawing(shop)];
  return (model, clock) => { for (const part of parts) part(model, clock); };
}
