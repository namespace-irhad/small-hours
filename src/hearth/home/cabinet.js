// The travelling kit is laid out beside the drawer while it's at home.
// All of this is private. The other thief sees the things on their own hooks.
import * as T from "three";
import { workshop, HALF, bronze, brass, cord, linen, tar, silver } from "./workshop.js";
import { button, find, spool } from "./pieces.js";
import { HOOK, SHELF } from "./shelves.js";
import { trays } from "./trays.js";

function slide(b, coat) {
  const d = workshop(coat, 936);
  d.box([0, .026, -.055], [.143, .008, .147], 0xb07747, "plank");
  for (const sign of [-1, 1]) d.box([sign * .068, .054, -.056], [.009, .063, .143], 0xc69358, "wood");
  d.box([0, .054, -.122], [.134, .063, .009], 0xb07e53, "wood");
  d.box([0, .062, .019], [.149, .078, .016], linen, "wood");
  d.box([0, .073, .029], [.053, .026, .005], bronze, "metal");
  d.knob([0, .07, .039], .0078, brass);
  const grip = new T.Mesh(new T.TorusGeometry(.016, .0023, 6, 21),
    new T.MeshStandardMaterial({ color: brass, metalness: .48, roughness: .38 }));
  grip.position.y = -.016;
  const hinge = new T.Group();
  hinge.add(grip);
  d.add(hinge, [0, .07, .041]);
  const fill = trays(d, coat);
  for (const x of [-.054, .054]) {
    b.box([x-.084,.022,.23], [.012,.002,.164], bronze, "metal");
    d.box([x,.022,-.089], [.008,.003,.197], brass, "metal");
  }
  const tray = b.add(d.assemble("Sliding drawer"), [-.084, 0, .269]);
  let previous, speed = 0;
  return ({ eye, focus, station, profile }, clock) => {
    const dt = previous === undefined ? 0 : Math.min(.07, Math.max(0, clock - previous));
    previous = clock;
    // The handle can slide up to a fingertip from a chest, never through it.
    const space = Math.max(0, 1.69 - eye.x - .378);
    const target = Math.min(space, station === "drawer" || focus === "drawer" ? .174 : 0);
    const old = tray.position.z;
    tray.position.z = Math.min(space, T.MathUtils.damp(old, target, target ? 7 : 5.5, dt));
    if (dt) speed = T.MathUtils.damp(speed, (tray.position.z - old) / dt, 10, dt);
    hinge.rotation.x = -.17 - Math.min(.51, Math.abs(speed) * 1.32);
    fill(profile.stock.drawer, tray.position.z);
  };
}

function fittings(b, coat) {
  const tools = [];
  const tool = (id, make) => {
    const at = HOOK[id];
    const c = workshop(coat, 220 + tools.length);
    make(c);
    const mesh = b.add(c.assemble(id), at, [0, -.08]);
    // A travelling piece has a loop of cord. The two loops match the limit
    // on the fittings page, rather than implying a third slot.
    const string = new T.Mesh(new T.TorusGeometry(.009, .0016, 5, 14),
      new T.MeshStandardMaterial({ color: cord, emissive: 0x9e250e, emissiveIntensity: .58 }));
    b.add(string, [at[0], .118, .333]);
    tools.push({ id, mesh, string });
  };
  tool("felt_wraps", c => {
    for (const i of [-1, 1]) {
      c.disc([0, .011, i * .012], .011, .044, i === -1 ? 0xb98e69 : linen, "sack", [0, 0, HALF], 14);
      for (const r of [.004, .008]) c.ring([-.0223, .011, i * .012], r, .00086, 0x895534, "paint", [0, HALF], 13);
    }
    c.box([0, .012, 0], [.009, .024, .046], cord, "paint", .002);
    c.wire([[0, .024, .001], [-.013, .028, -.009], [0, .025, .003], [.01, .027, .014], [0, .024, 0]], .0011, cord);
  });
  tool("false_bottom", c => {
    c.box([0, .003, 0], [.059, .006, .052], 0x956342, "plank");
    c.box([0, .0065, 0], [.052, .002, .045], silver, "metal");
    c.box([0, .008, 0], [.047, .003, .039], 0x464b41, "sack");
    c.knob([0, .01, .019], [.009, .002, .005], brass);
  });
  tool("spool", c => {
    spool(c, [0, 0, 0], .022, .047, cord);
    c.rod([0, .045, 0], [0, .055, 0], .0035, silver);
    c.rod([0, .055, 0], [.027, .055, 0], .0032, brass);
    c.knob([.027, .059, 0], .005, bronze);
  });
  return p => {
    for (const tool of tools) {
      tool.mesh.visible = p.gear.includes(tool.id);
      tool.string.visible = p.equippedIds.includes(tool.id);
    }
  };
}

// If a return would overfill the worktop, the last pieces are tied up on
// the right pull. A single paper packet belongs to this thief alone.
function parcel(b, coat) {
  const a = workshop(coat, 1396);
  a.box([0, 0, 0], [.078, .044, .024], 0xcd9457, "sack", .004);
  a.box([-.004, .003, 0], [.007, .044, .026], 0xeab775, "sack", .001);
  a.box([0, 0, 0], [.004, .046, .027], cord, "paint", .0005);
  a.box([0, -.002, 0], [.08, .003, .027], cord, "paint", .0005);
  a.wire([[0, .021, -.004], [-.008, .039, -.009], [0, .044, -.011],
    [.009, .039, -.01], [0, .021, .004]], .0016, cord, "paint", 10, 4);
  a.disc([.001, -.001, .014], .008, .003, 0xc6351d, "wax", [HALF], 12);
  a.ring([.001, -.001, .016], .005, .00095, 0x7b2717, "paint", [], 10);
  return b.add(a.assemble("Still tied"), [.073, .039, .343], [0, -.04, -.09]);
}

export function cabinet(shop, coat) {
  const b = shop.sub([1.69, 0, 4.217], [0, -HALF]);
  b.box([0, .052, .112], [.325, .104, .056], 0xc39269, "plank", .005);
  b.box([0, .011, .202], [.326, .021, .236], 0xd09964, "wood");
  for (const x of [-.16, -.004, .154]) b.box([x, .058, .207], [.011, .091, .239], 0xcb9a6d, "plank");
  b.box([0, .113, .177], [.348, .017, .306], 0xf6ce99, "wood", .004);
  const sliding = slide(b, coat), kit = fittings(b, coat), packet = parcel(b, coat);
  const d = b.sub([.073, .062, .276]);
  d.box([0, .008, 0], [.142, .056, .062], 0xcb975d);
  d.box([0, 0, .028], [.15, .078, .016], linen, "wood");
  d.box([0, .011, .038], [.053, .026, .005], bronze, "metal");
  d.knob([0, .008, .048], .0078, brass);
  d.ring([0, -.006, .05], .016, .0023, brass, "metal", [-.17]);
  b.box([0, .276, .049], [.358, .338, .036], 0xb5855a, "bark");
  for (const y of [.179, .26, .349]) {
    b.box([0, y, .118], [.346, .011, .123], linen);
    for (const x of [-.154, .154]) b.box([x, y - .029, .118], [.008, .068, .105], 0xac7c4d, "plank");
  }
  spool(b, [-.087, .123, .248], .024, .064, 0x485c60);
  button(b, [-.025, .122, .275], .017, 0xc48c46);
  button(b, [-.003, .122, .254], .012, 0x994c39);
  b.wire([[-.087, .144, .27], [-.05, .124, .269], [-.021, .126, .306], [.001, .123, .306]], .0013, 0x485c60);
  const enamel = new T.MeshStandardMaterial({ color: cord, emissive: 0xd64220, emissiveIntensity: .88 });
  const spoils = SHELF.map(([id, x, y], i) => {
    const item = workshop(coat, 47 + i);
    find(item, id);
    const laid = id === "brass_key" || id === "silver_spoon" || id === "mirror_shard";
    const mesh = b.add(item.assemble(id), [x, y + (laid ? .024 : 0), .142], [laid ? .83 : 0, .1, i % 2 ? .08 : -.06]);
    b.disc([x, y - .007, .18], .006, .004, tar, "metal", [HALF], 12);
    const pin = b.add(new T.Mesh(new T.OctahedronGeometry(.006), enamel), [x, y - .007, .183]);
    return { mesh, id, pin, x, y };
  });
  const halo = b.add(new T.Mesh(new T.TorusGeometry(.0095, .00091, 4, 20),
    new T.MeshBasicMaterial({ color: 0xffce77 })));
  halo.name = "At hand";
  let last;
  return (model, clock) => {
    sliding(model, clock);
    packet.visible = model.waiting || !!model.profile.parcel?.length;
    halo.visible = !!model.aim;
    if (model.aim?.itemId) {
      const { x, y } = spoils.find(s => s.id === model.aim.itemId);
      halo.position.set(x, y - .007, .187);
    } else if (model.aim?.fitting) {
      halo.position.set(HOOK[model.aim.fitting][0], .118, .337);
    }
    if (last === model.profile) return;
    last = model.profile;
    kit(last);
    const stock = [...last.stock.drawer, ...last.stock.lining];
    for (const { mesh, id, pin } of spoils) {
      mesh.visible = stock.some(s => s?.itemId === id);
      pin.visible = stock.some(s => s?.itemId === id && s.kept);
    }
  };
}
