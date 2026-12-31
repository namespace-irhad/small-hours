import * as T from "three";
import { atlas, tag, tide } from "./prints.js";
import { button, coin, spool } from "./pieces.js";
import { HALF, PI, TURN, bronze, brass, cord, iron, linen, silver, tar, workshop } from "./workshop.js";

const running = 0xe9b85b;
const warm = () => new T.MeshBasicMaterial({ color: new T.Color(1.52, 0.58, 0.105) });

function port(b) {
  b.disc([0, 0, -0.008], 0.078, 0.024, 0x573d28, "metal", [HALF], 36);
  b.panel([0, 0, 0.005], [0.136, 0.136], tide());
  b.ring([0, 0, 0.008], 0.07, 0.006, 0x95afa0, "metal", [], 45);
  b.ring([0, 0, 0.009], 0.064, 0.002, brass, "metal", [], 42);
  b.ring([0, 0.082, -0.006], 0.012, 0.0028, bronze);
  for (let i = 0; i < 10; i++) {
    const a = i * TURN / 10;
    b.knob([Math.cos(a) * 0.071, Math.sin(a) * 0.071, 0.013], 0.0025, silver, "metal", [], 7);
  }
  b.wire([[-0.084, -0.022, -0.016], [-0.063, -0.067, 0.008], [0, -0.078, 0.017], [0.066, -0.052, 0.012], [0.08, 0.002, 0]], 0.0031, 0xcbbc8a);
  for (let i = 0; i < 21; i++) {
    const a = PI * (1.02 + 0.92 * b.rand());
    b.box([0.067 * Math.cos(a), 0.069 * Math.sin(a), 0.016 + 0.006 * b.rand()],
      [0.004, 0.004, 0.003], 0xc2dcc8, "paint", 0, [0.6, 0.3, a]);
  }
  // Three pale beads climb the part of the tide which has stood on end.
  const air = new T.MeshBasicMaterial({ color: 0xb0ebdc });
  const bead = new T.SphereGeometry(.0021, 8, 5);
  const bubbles = [.017, .013, .022].map(x => b.add(new T.Mesh(bead, air), [-.016 - x, 0, .009]));
  return (t, still, held) => {
    for (let k = 0; k < bubbles.length; ++k) {
      const bit = bubbles[k], f = (t * .35 + k * .317) % 1;
      bit.visible = !still;
      bit.position.set(.002 * Math.sin(11 * f), .084 * f - .048, 0);
      bit.scale.setScalar(Math.sin(f * PI) * (.81 + .38 * held));
    }
  };
}

function house(b) {
  const glass = warm();
  b.box([0, -0.011, 0], [0.135, 0.106, 0.045], 0x884c39, "plaster", 0.003);
  b.box([0.042, 0.057, -0.01], [0.018, 0.061, 0.026], 0x8d4d3c, "wood");
  b.box([0.042, 0.089, -0.01], [0.026, 0.011, 0.03], 0x9b6656, "wood");
  for (const i of [-1, 1]) {
    const roof = b.sub([0.039 * i, 0.052, 0], [0, 0, -i * 0.66]);
    roof.box([0, 0, 0], [0.105, 0.011, 0.071], linen, "bark");
    roof.box([0, 0.001, 0.034], [0.11, 0.01, 0.007], linen, "wood");
    for (let k = -2; k <= 2; k++) roof.box([k * 0.02, 0.007, 0], [0.019, 0.003, 0.074], 0x895548, "plank", 0);
    b.box([0.042 * i, -0.011, 0.024], [0.024, 0.031, 0.002], 0xffffff, glass, 0);
    b.box([0.042 * i, -0.011, 0.026], [0.003, 0.038, 0.003], tar, "paint", 0);
    for (const y of [-0.027, -0.011, 0.005]) b.box([0.042 * i, y, 0.026], [0.028, 0.003, 0.004], tar, "paint", 0);
    b.box([0.061 * i, -0.01, 0.024], [0.007, 0.1, 0.007], 0x8e654c);
  }
  b.box([0, -0.029, 0.024], [0.035, 0.067, 0.005], 0x38241b, "paint");
  b.box([0, -0.03, 0.027], [0.027, 0.06, 0.004], 0x466458, "paint");
  b.knob([0.009, -0.031, 0.031], 0.0027, brass);
  b.disc([0, 0.03, 0.021], 0.014, 0.007, tar, "paint", [HALF], 12);
  b.ring([0, 0.03, 0.026], 0.0121, 0.0023, brass);
  b.disc([0, .03, .025], .011, .001, 0xe8c27f, "paint", [HALF], 17);
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6;
    b.box([.008 * Math.sin(a), .03 + .008 * Math.cos(a), .026], [.001, .002, .0005],
      tar, "paint", 0, [0, 0, -a]);
  }
  const spindle = new T.Group();
  const hand = new T.Mesh(new T.BoxGeometry(.0017, .009, .001), new T.MeshBasicMaterial({ color: 0x4a2015 }));
  hand.position.y = .0028;
  spindle.add(hand);
  b.add(spindle, [0, .03, .027]);
  b.box([0, -0.064, 0.004], [0.16, 0.012, 0.065], linen, "wood");
  return (t, still, held) => {
    const time = t % 1, tick = Math.floor(t) + T.MathUtils.smoothstep(time, .01, .071);
    spindle.rotation.z = -tick * PI / 6;
    glass.color.setRGB(1.32 + .44 * held + .064 * Math.sin(8.9 * t), .58 + .16 * held, .105);
  };
}

function foundry(b) {
  const light = warm();
  b.disc([0, 0.004, -0.011], 0.075, 0.008, 0x33241b, "metal", [HALF], 12);
  b.ring([0, 0.004, -0.005], 0.069, 0.0032, bronze, "metal", [], 24);
  const sun = b.sub([0, 0.009, 0.004]);
  for (let i = 0; i < 18; i++) {
    const a = i * TURN / 18, r = i % 2 ? 0.069 : 0.056;
    sun.rod([Math.sin(a) * 0.033, Math.cos(a) * 0.033, 0],
      [Math.sin(a) * r, Math.cos(a) * r, -0.001], 0.006, running, "metal", 0.0004, 5);
  }
  sun.disc([0, 0, 0.004], 0.036, 0.006, 0xffffff, light, [HALF], 28);
  sun.ring([0, 0, 0.008], 0.034, 0.0035, running, "metal");
  // Teeth on the mould interrupt the disk. A drop caught below it.
  for (const sign of [-1, 1]) {
    b.box([sign * 0.032, -0.024, 0.018], [0.056, 0.021, 0.014], 0x413435, "metal", 0.001, [0, 0, 0.27 * sign]);
    b.box([sign * 0.05, -0.044, 0.015], [0.011, 0.051, 0.016], iron, "metal");
    b.knob([sign * 0.05, -0.019, 0.026], 0.0031, brass);
  }
  b.rod([0, -.018, .014], [0, -.035, .017], .0043, 0xffffff, light, .0018);
  const drop = b.add(new T.Mesh(new T.SphereGeometry(.004, 11, 7), light), [0, -.034, .017]);
  const ironPool = new T.MeshBasicMaterial({ color: 0x9b3823 });
  b.disc([0, -.0605, .017], .0115, .0015, 0xffffff, ironPool, [], 14);
  b.box([0, -0.067, 0.012], [0.143, 0.012, 0.053], bronze, "metal");
  return (t, still, held) => {
    // Surface tension holds the bead to the spout, then gravity takes it.
    const f = still ? .63 : (t * .62) % 1;
    const fall = T.MathUtils.smoothstep(f, .71, .86), flash = Math.exp(-18 * Math.abs(f - .859));
    const growth = .52 + T.MathUtils.smoothstep(f, .1, .68) * .58;
    drop.position.y = -.0031 * growth - .022 * fall * fall;
    drop.scale.set(growth, (1 - .71 * fall) * 1.23 * growth, growth);
    drop.visible = f < .866;
    ironPool.color.setRGB(.23 + 1.67 * flash, .038 + .45 * flash, .005 + .09 * flash);
    light.color.setRGB(1.35 + .43 * held, .47 + .18 * held, .08 + .05 * held);
  };
}

// Only the standalone file or a companion carrying a different set of
// routes needs the ties. Leave the type on the edge of the stand clear.
function binding(coat) {
  const tie = workshop(coat, 975);
  for (const direction of [-1, 1]) {
    tie.wire([[-.081, .067 + direction * .021, .014], [-.061, .074 + direction * .016, .032],
      [0, .074, .043], [.063, .074 - direction * .014, .031], [.081, .068 - direction * .02, .012]],
    .0027, 0xc68b51, "sack", 15, 5);
  }
  tie.ring([0, .074, .047], .008, .0022, brass, "metal", [], 15);
  tie.box([0, .062, .047], [.025, .018, .009], bronze, "metal");
  tie.knob([0, .062, .052], [.002, .0034, .0014], tar);
  return tie.assemble("Line tied shut");
}

function winder(b, coat) {
  const at = b.sub([.393, .077, .079], [0, 0, -.08]);
  spool(at, [0, 0, 0], .023, .062, 0xd34322);
  at.ring([0, .0626, 0], .0071, .0013, bronze, "metal", [HALF]);
  // A key cut from one piece of brass. It lies flat behind the upper
  // flange at rest, then stands proud as the spring catches.
  const handle = workshop(coat, 218);
  handle.disc([0, .003, 0], .0023, .014, bronze, "metal");
  for (const side of [-1, 1])
    handle.ring([.0068 * side, .014, 0], .0071, .0017, brass, "metal", [], 15);
  handle.knob([0, .011, .001], [.0032, .004, .0022], 0xcf9a4c, "metal");
  const key = at.add(handle.assemble("One good turn"), [0, .064, 0]);
  const eye = new T.Mesh(new T.OctahedronGeometry(.0029), warm());
  at.add(eye, [0, .042, .021]);
  let caught, start;
  return (clock, { profile, focus }) => {
    const ready = profile.cord === true;
    if (ready !== caught) {
      start = !ready || caught === undefined ? clock - 1 : clock;
      caught = ready;
    }
    const spring = T.MathUtils.smoothstep(clock - start, 0, .62);
    key.rotation.x = -.14 - (ready ? 0 : 1.22);
    key.rotation.y = -.13 + (1 - spring) * TURN;
    eye.visible = ready || focus === "winder";
    if (eye.visible) {
      eye.position.y = .032 + .016 * Math.sin(clock * 2.2);
      eye.scale.setScalar(.8 + .2 * Math.sin(clock * 4.4));
    }
  };
}

export function routeTable(shop, source, coat) {
  const b = shop.sub([0.79, 0, 3.486]);
  for (const x of [-0.385, 0.385]) for (const z of [-0.148, 0.075]) {
    b.box([x, 0.033, z], [0.048, 0.066, 0.042], 0xe4c8a5);
    b.box([x, 0.007, z], [0.055, 0.014, 0.049], bronze, "metal");
  }
  b.box([0, 0.035, -0.026], [0.833, 0.058, 0.211], 0xcaac8e, "bark", 0.004);
  for (let i = 0; i < 3; i++) b.box([0, 0.068, -0.105 + 0.085 * i], [0.86, 0.016, 0.084], linen, "wood");
  b.box([0, 0.05, 0.095], [0.845, 0.023, 0.009], 0xdeb499, "wood");
  b.box([0, 0.223, -0.091], [0.813, 0.302, 0.021], 0xd8b697, "bark", 0.005, [-0.116]);
  const chart = b.sub([0, 0.225, -0.075], [-0.116]);
  chart.panel([0, 0, 0.002], [0.757, 0.285], atlas());
  for (const x of [-0.358, 0.36]) for (const y of [-0.116, 0.124]) chart.knob([x, y, 0.005], 0.005, brass);
  chart.wire([[-0.358, 0.124, 0.005], [-0.247, 0.084, 0.012], [-0.111, 0.073, 0.019],
    [0, 0.106, 0.01], [0.132, 0.049, 0.025], [0.251, 0.083, 0.012], [0.36, 0.124, 0.005]], 0.0017, cord);
  for (const [x, y] of [[-0.247, 0.084], [0, 0.106], [0.251, 0.083]]) {
    chart.rod([x, y, 0], [x, y, 0.021], 0.0018, bronze);
    chart.knob([x, y, 0.025], 0.0065, 0xa52b20, "paint");
  }
  const markers = [];
  for (const [id, x, tilt, build] of [["cellar", -0.245, 0.044, port], ["house", 0, -0.011, house], ["attic", 0.245, -0.041, foundry]]) {
    const stand = b.sub([x, 0.077, 0.008], [0, -x * 0.43, tilt]);
    stand.box([0, 0.009, 0], [0.182, 0.02, 0.087], 0xe2c299);
    stand.box([0, 0.037, -0.013], [0.095, 0.046, 0.033], 0xb59069, "plank");
    const clockwork = build(stand.sub([0, 0.114, 0.002], [-0.063]));
    const label = stand.sub([0, 0.022, 0.051], [-0.18]);
    label.box([0, 0, -0.003], [0.211, 0.041, 0.007], 0x765435, "metal");
    label.panel([0, 0, 0.001], [0.211, 0.041], tag(id));
    for (const x of [-0.093, 0.093]) label.knob([x, 0, 0.002], 0.003, iron);
    const lock = id === "house" ? null : stand.add(binding(coat));
    const pins = [0xd84128, 0x86b9ab].map((color, i) => {
      const pin = new T.Mesh(i ? new T.OctahedronGeometry(0.009) : new T.SphereGeometry(0.0074, 12, 7),
        new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.47 }));
      const stem = new T.Mesh(new T.CylinderGeometry(.0012, .0012, .024, 6),
        new T.MeshStandardMaterial({ color: brass, metalness: .53 }));
      stem.rotateX(Math.PI / 2);
      stem.position.z = -.012;
      pin.add(stem);
      stand.add(pin, [(i - 0.5) * 0.032, 0.046, 0.065]);
      return pin;
    });
    const gleam = new T.Mesh(new T.OctahedronGeometry(0.004), new T.MeshBasicMaterial({ color: 0xffc979 }));
    label.add(gleam, [0, -0.024, 0.004]);
    markers.push({ id, pins, gleam, lock, placed: [0, 0], clockwork });
  }
  const turn = winder(b, coat);
  b.wire([[.396, .114, .098], [.388, .083, .104], [.359, .077, .105],
    [0.345, 0.022, 0.124], [0.317, 0.003, 0.119], [0.285, 0.002, 0.168]], 0.0011, cord);
  button(b, [-0.125, 0.078, 0.079], 0.016, 0xb57647);
  coin(b, [0.143, 0.078, 0.075], -0.4);
  // Splinter of charcoal bound in brass on the edge of the table.
  b.rod([-0.201, 0.081, 0.088], [-0.135, 0.081, 0.097], 0.0045, tar, "paint", 0.002);
  b.rod([-0.188, 0.081, 0.09], [-0.177, 0.081, 0.091], 0.0046, brass);
  return (clock) => {
    const { routes, focus, votes, pull } = source();
    turn(clock, source());
    for (const { id, pins, gleam, lock, placed, clockwork } of markers) {
      if (lock) lock.visible = !routes.includes(id);
      gleam.visible = focus === id;
      clockwork(clock, !!lock?.visible, Number(gleam.visible || votes.a === id || votes.b === id));
      gleam.position.y = -0.002 + 0.0015 * Math.sin(clock * 3.1);
      for (let k = 0; k < 2; k++) {
        const pin = pins[k], who = k ? "b" : "a";
        const tug = pull?.id === id && pull.from === who;
        const here = votes[who] === id || tug;
        if (here && !pin.visible) placed[k] = clock;
        pin.visible = here;
        if (here) {
          const pulse = tug ? (.5 + .5 * Math.sin(clock * 14)) * (.5 + .5 * Math.cos(clock * 5)) : 0;
          pin.position.z = .026 * (1 - T.MathUtils.smoothstep(clock - placed[k], 0, .145)) + .016 * pulse;
          pin.material.emissiveIntensity = .47 + 2.15 * pulse;
        }
      }
    }
  };
}
