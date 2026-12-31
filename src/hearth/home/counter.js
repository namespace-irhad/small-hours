// The little counter is a view of the seller's ledger. Nothing to collect
// here a second time. The key behind it is a separate, shared story object.
import * as T from "three";
import { FINDS } from "../catalog.js";
import { HALF, brass, bronze, cord, linen, workshop } from "./workshop.js";
import { paper, voucher } from "./prints.js";
import { coin } from "./pieces.js";

const limit = Math.max(...Object.values(FINDS).map(item => item.price * item.stack));
const gravity = 9.81;

function change(b, coat) {
  const stamp = workshop(coat, 75);
  coin(stamp, [0, 0, 0], 0, .011);
  const { geometry, material } = stamp.assemble("Die").children[0];
  const coins = new T.InstancedMesh(geometry, material, limit);
  coins.name = "Change on the tray";
  coins.frustumCulled = false;
  coins.instanceMatrix.setUsage(T.DynamicDrawUsage);
  coins.receiveShadow = true;
  b.add(coins);
  const pose = new T.Object3D();
  let last = -1, age = -1;
  return (elapsed, count) => {
    const now = Math.min(elapsed, 1.1);
    if (last === count && age === now) return;
    last = count;
    age = now;
    coins.count = 0;
    for (let i = 0; i < count; ++i) {
      const t = now - .16 - i * .069;
      if (t < 0) break;
      const row = Math.floor(i / 3) % 2, pile = Math.floor(i / 6);
      const x = -.075 + .027 * (i % 3) + .002 * Math.sin(1.7 * i + 1);
      const z = .133 + .028 * row + .002 * Math.cos(2.2 * i);
      const bed = .1066 + pile * .0028;
      const fall = Math.sqrt(2 * (.191 - bed) / gravity);
      const bounce = .28 * fall;
      const after = Math.max(0, t - fall);
      const arc = after < 2 * bounce ? gravity * after * (bounce - after * .5) : 0;
      const y = t < fall ? .191 - gravity * t * t * .5 : bed + arc;
      const k = Math.min(1, t / (fall + 2 * bounce));
      const slide = 1 - (1 - k) ** 2;
      pose.position.set(-.049 * (1 - slide) + x * slide, y, .139 + (z - .139) * slide);
      const cant = t < fall ? Math.sin(Math.PI * t / fall) : 16 * arc;
      pose.rotation.set(.57 * cant, i * 2.4 + k * 1.8, .47 * cant);
      pose.updateMatrix();
      coins.setMatrixAt(coins.count++, pose.matrix);
    }
    coins.visible = coins.count > 0;
    coins.instanceMatrix.needsUpdate = true;
  };
}

export function counter(b, coat) {
  const pay = change(b, coat);
  const face = paper(null, .13);
  const record = workshop(coat, 56);
  record.box([0, .001, 0], [.063, .0018, .078], linen, "plaster", .0008);
  record.panel([0, .002, 0], [.065, .081], face, [-HALF]);
  const stub = b.add(record.assemble("last receipt"));
  // A spring clip catches the torn edge, lifting the slip as you lean in.
  b.rod([.008, .106, .185], [.079, .106, .185], .0018, bronze);
  for (const x of [.014, .074]) {
    b.disc([x, .106, .185], .0044, .007, brass, "metal", [0, 0, HALF]);
    b.wire([[x, .105, .189], [x, .098, .197], [x, .081, .202]], .0012, cord);
  }
  let count, press = -10, print = false, previous, angle = 0;
  return (model, clock) => {
    const sale = model.profile.receipts.at(-1);
    if (count !== model.profile.sales) {
      print = count !== undefined && !!sale;
      count = model.profile.sales;
      if (sale) {
        face.map?.dispose();
        face.map = face.emissiveMap = voucher(sale);
        face.needsUpdate = true;
        stub.userData.number = sale.number;
      }
    }
    if (print && !model.menu) { press = clock; print = false; }
    stub.visible = !!sale;
    const t = clock - press;
    pay(t, sale ? Math.min(sale.paid, model.profile.coins) : 0);
    const dt = Math.max(0, clock - (previous ?? clock));
    previous = clock;
    const feed = T.MathUtils.smoothstep(t, 0, .26), drop = T.MathUtils.smoothstep(t, .205, .53);
    const lift = model.focus === "ticket" && t > .56 ? .8 : 0;
    angle += (lift - angle) * (1 - Math.exp(-15 * dt));
    // Feed it through the slot, then tip over the lip. One spring on
    // landing. Rotate about the edge under the clips when looking down.
    const bounce = t < .5 ? 0 : Math.max(0, Math.sin((t - .5) * 33)) * .012 * Math.exp(-13 * (t - .5));
    const tip = Math.sin(Math.PI * drop);
    stub.position.set(.037 + .004 * drop, .191 - .0843 * drop + bounce + .04 * Math.sin(angle),
      .131 + .032 * feed - .012 * drop + .04 * (1 - Math.cos(angle)));
    stub.rotation.set(.76 * tip + .018 * drop + angle, -.044 * drop, -.06 * tip, "YXZ");
    stub.scale.z = Math.max(.02, feed);
    return 1 - drop;
  };
}
