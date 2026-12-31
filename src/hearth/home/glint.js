// Catch the head of a sewing pin in the candlelight. Only a nearby pin
// glints and its sliver is depth tested against the actual table or floor.
import * as T from "three";

export function pinLight() {
  const cloth = document.createElement("canvas");
  cloth.width = cloth.height = 64;
  const c = cloth.getContext("2d");
  const glow = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "#fff8de");
  glow.addColorStop(.16, "#ffe4adc4");
  glow.addColorStop(.5, "#f392472c");
  glow.addColorStop(1, "#e36b2100");
  c.fillStyle = glow;
  c.fillRect(0, 0, 64, 64);
  c.fillStyle = "#ffefd0";
  c.translate(32, 32);
  c.rotate(.23);
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(-3, 0);
    c.lineTo(0, i % 2 ? 26 : 19);
    c.lineTo(3, 0);
    c.fill();
    c.rotate(Math.PI / 2);
  }
  const texture = new T.CanvasTexture(cloth);
  texture.colorSpace = T.SRGBColorSpace;
  const needle = new T.Vector3(), eye = new T.Vector3();
  return (parent, offset) => {
    const m = new T.SpriteMaterial({ map: texture, blending: T.AdditiveBlending,
      transparent: true, depthWrite: false, toneMapped: false });
    const pin = new T.Sprite(m);
    pin.position.set(-.031, .0046, -.009);
    parent.add(pin);
    pin.visible = false;
    return (camera, clock) => {
      eye.copy(camera.position).sub(parent.position);
      const d = eye.length();
      if (d > .96 || eye.y < -.016) { pin.visible = false; return; }
      // Narrow peak at a particular viewing angle, like a reflection on a
      // turned head. A much smaller second glint survives when standing still.
      camera.getWorldDirection(needle);
      const angle = -eye.dot(needle) / Math.max(.01, d);
      const edge = T.MathUtils.smoothstep(angle, .53, .88) * (1 - T.MathUtils.smoothstep(d, .61, .96));
      const turn = Math.atan2(eye.x, eye.z);
      const lamp = Math.max(0, Math.cos(3 * turn + 2.77 * offset + .42 * Math.sin(clock * 4.1)));
      const flicker = Math.max(0, Math.sin(clock * 2.41 + offset * .64));
      m.opacity = edge * (.15 + .58 * lamp ** 9 + .23 * flicker ** 8);
      pin.visible = m.opacity > .035;
      pin.scale.setScalar(.011 + .014 * m.opacity + .013 * d);
      m.rotation = -.13 * turn;
    };
  };
}
