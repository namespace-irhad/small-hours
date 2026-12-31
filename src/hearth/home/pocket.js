// The seam unbuttons on the far side of the House sack. Its folded strip
// follows the existing mouth transform. No extra hand, camera or body pose.
import * as T from "three";
import { brass, bronze, cord, linen, tar, HALF, workshop } from "./workshop.js";
import { find } from "./pieces.js";
import { dimensions, occupied } from "../grid.js";
import { packFinds } from "../house-run.js";

const wide = .0147, deep = .0114;

function strip(coat) {
  const b = workshop(coat, 63, null);
  b.box([0, 0, -.018], [.083, .0021, .040], 0x9d633d, "sack", .0009);
  b.box([0, .0007, -.018], [.078, .0017, .036], 0x3a596e, "sack");
  // A row of canvas channels, two brass press studs, five running stitches.
  for (let i = -2; i <= 2; i++) {
    b.box([wide * i, .0016, -.018], [wide - .0011, .0005, .033], 0x668493, "sack");
    for (const z of [-.035, -.001]) b.rod([wide * i - .004, .0017, z],
      [wide * i + .004, .0017, z + .00032], .00038, linen, "paint", .00034, 4);
  }
  for (const x of [-.036, .036]) {
    b.box([x, .0005, .006], [.006, .0015, .022], 0xba7b54, "sack");
    b.disc([x, .002, .003], .0028, .0018, brass, "metal", [], 12);
    b.disc([x, .003, .003], .0014, .0002, bronze, "metal", [], 9);
    b.ring([x, .002, -.036], .0017, .00046, linen, "paint", [HALF], 10);
    b.rod([1.105*x, .0011, -.035], [1.107*x, .0011, -.002], .00062, 0xefbd7d, "paint", .0007, 5);
  }
  // A fold over the rim, visible from behind when a companion looks in.
  b.box([0, -.00123, -.018], [.08, .00053, .037], 0x513224, "sack", .00022);
  for (const x of [-.035, .035]) {
    b.disc([x, -.0016, -.031], .0022, .0006, bronze, "metal", [], 10);
    b.rod([x, -.0016, -.028], [x, -.0016, -.004], .00062, 0xb28a59, "sack");
  }
  for (let i = -5; i <= 5; ++i) {
    b.rod([i*.0058, -.0016, -.032], [i*.0058+.0035, -.0016, -.0321], .00046, linen, "sack", .00041, 4);
  }
  // The far side is the dark leather back, with two mending crosses.
  for (const x of [-.007, .007]) for (const d of [-1, 1])
    b.rod([x-.004, -.0018, -.017 + .005*d], [x+.004, -.0018, -.017 - .005*d], .00083, cord, "sack");
  b.rod([-.037, .0007, .003], [.037, .0007, .003], .0022, 0xbda075, "sack", .0024, 9);
  b.rod([-.035, -.001, -.002], [.035, -.001, -.002], .00069, 0xd49564, "paint", .0007, 5);
  for (const z of [-.024, -.012]) for (let j = -6; j <= 6; j++) {
    b.rod([.0055 * j, .0019, z], [.0055 * j + .003, .0019, z], .00021, 0x897461, "paint", .00019, 3);
  }
  return b.assemble("Five stitches across");
}

// Cache the geometry of each find once for both sleeves. The page in I
// shows the same cell, turn and stack as the one on the little blue patch.
export function studies(coat) {
  const cut = new Map();
  return (part, width, height) => {
    const id = part.itemId;
    if (!cut.has(id)) {
      const b = workshop(coat, 134, null);
      find(b, id);
      const mesh = b.assemble(id);
      const box = new T.Box3().setFromObject(mesh);
      const centre = box.getCenter(new T.Vector3());
      mesh.position.set(-centre.x, -box.min.y, -centre.z);
      const model = new T.Group();
      model.add(mesh);
      cut.set(id, { model, extent: box.getSize(new T.Vector3()) });
    }
    const { model, extent } = cut.get(id);
    const x = part.turned ? extent.z : extent.x;
    const z = part.turned ? extent.x : extent.z;
    const piece = model.clone();
    if (part.turned) piece.rotation.y = HALF;
    piece.scale.setScalar(.91 * Math.min(width / x, height / z));
    return piece;
  };
}

// The existing hand can move seven centimetres above the sack centre.
// The last three centimetres belong to the raised flap. A real mouth pick
// always has priority, regardless of its size or position in the heap.
export function stitch(handX, handY, over, cover) {
  if (!cover || over >= 0 || !Number.isFinite(handX + handY) || handY < .041 || Math.abs(handX) > .053) return;
  const col = T.MathUtils.clamp(Math.floor(handX / wide + 2.5), 0, 4);
  const row = T.MathUtils.clamp(Math.floor((.07 - handY) / .01), 0, 2);
  const slot = row * 5 + col;
  return { slot, at: cover[slot] };
}

// Four short stitches leave the whole silhouette clear, even on metal
// with a bright edge. Keep the thread thickness the same on a turned piece.
function corners(w, h) {
  const x = .5 * w * wide - .0003, y = .5 * h * deep - .0003;
  const shape = [];
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
    const line = new T.Shape();
    line.moveTo(x * dx, y * dy);
    for (const [u, v] of [[.0039, 0], [.0039, .0006], [.00069, .00071], [.0006, .0032], [0, .0032]])
      line.lineTo((x - u) * dx, (y - v) * dy);
    shape.push(line);
  }
  return new T.ShapeGeometry(shape);
}

function eyelet(flap) {
  const dot = new T.RingGeometry(.0013, .00182, 14), stitches = new Map();
  const pin = new T.Mesh(dot, new T.MeshBasicMaterial({
    color: new T.Color(.73, .43, .095), side: T.DoubleSide,
  }));
  pin.name = "Chosen stitch";
  pin.rotation.x = -HALF;
  pin.visible = false;
  flap.add(pin);
  return (focus, cloth) => {
    pin.visible = !!focus;
    if (!focus) return;
    const part = cloth[focus.at];
    const [w, h] = part ? dimensions(part) : [1, 1];
    const i = part ? focus.at : focus.slot;
    pin.position.set((i % 5 + w / 2 - 2.5) * wide, part ? .006 : .003,
      (Math.floor(i / 5) + h / 2 - 1.5) * deep - .018);
    if (!part) { pin.geometry = dot; return; }
    const key = w + 10 * h;
    if (!stitches.has(key)) stitches.set(key, corners(w, h));
    pin.geometry = stitches.get(key);
    return { at: i, from: "lining", itemId: part.itemId, quantity: part.quantity, claim: part.claim };
  };
}

function sleeve(coat, study, scene, name, owner) {
  const holder = new T.Group(), flap = strip(coat), goods = new T.Group();
  holder.name = name;
  holder.add(flap);
  flap.add(goods);
  const hover = owner ? eyelet(flap) : null;
  scene.add(holder);
  let stamp, ties, cloth, cover;

  function sew(cargo) {
    ties?.traverse(o => o.geometry?.dispose());
    ties = null;
    goods.clear();
    cloth = packFinds(cargo);
    cover = owner && cloth ? occupied("lining", cloth) : null;
    if (!cloth) return;
    const cotton = workshop(coat, 912, null);
    cloth.forEach((part, i) => {
      if (!part) return;
      const [w, h] = dimensions(part);
      const x = (i % 5 + w / 2 - 2.5) * wide, z = (Math.floor(i / 5) + h / 2 - 1.5) * deep - .018;
      const piece = study(part, w * wide, h * deep);
      piece.position.set(x, .00235, z);
      goods.add(piece);
      cotton.box([x, .00204, z], [w * wide - .001, .00028, h * deep - .001], tar, "sack");
      if (part.padded) {
        cotton.knob([x, .0041, z], [.0036, .0014, .0023], 0xffcf78, "paint");
      }
      for (let j = 1; j < part.quantity; ++j) {
        cotton.knob([x - .005 + j * .0021, .0027, z + .0044], .00084, cord, "paint", [], 6);
      }
    });
    ties = cotton.assemble("Stowage");
    goods.add(ties);
    holder.traverse(o => { o.castShadow = false; });
    holder.userData.mask = null;
  }

  return (pack, cargo, house, input) => {
    holder.visible = !!(pack?.nest?.visible && pack.open > .55 && cargo?.length);
    if (!holder.visible) return;
    const key = cargo.map(f => f.id + "." + f.version).join("|");
    if (key !== stamp) { stamp = key; sew(cargo); }
    const nest = pack.nest;
    nest.matrixWorld.decompose(holder.position, holder.quaternion, holder.scale);
    // The original 13 cm mouth sags to 60 mm at the far seam. On the
    // worn bag the inspector provides the changing height and cloth scale.
    const lip = pack.inspection && nest.getObjectByName("mouth-centre");
    if (lip) flap.position.set(0, lip.position.y + .007, -.062);
    else if (pack.inspection) flap.position.set(0, .088, -.04);
    else flap.position.set(0, .0635, -.053);
    const open = T.MathUtils.smoothstep(pack.open, .55, .96);
    flap.rotation.x = 1.13 * open;
    flap.scale.z = .025 + .975 * open;
    const p = holder.position;
    house.follow(holder, p.x, p.y + .072, p.z, .082);
    const pick = input && pack.open > .9 ? stitch(input.handX, input.handY, pack.pick, cover) : null;
    return hover?.(pick, cloth);
  };
}

export function openPockets(state, coat) {
  const study = studies(coat);
  let own, other;
  return (model, peer) => {
    const house = model.mode === "house";
    const local = house && state.stash;
    const remote = house && peer;
    if (local?.open && !own) own = sleeve(coat, study, state.scene, "My lining", true);
    if (remote?.open && !other) other = sleeve(coat, study, state.scene, "Other lining");
    const aim = !model.menu && state.input.look && state.game.mode === "play" && !state.game.player.act;
    model.patch = own?.(local, model.cargo, state.house, aim && state.input);
    other?.(remote, model.otherPocket, state.house);
  };
}
