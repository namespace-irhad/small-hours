// First steps across the carpet after a successful return. Read the
// planted balls of the existing gait. Never move the body or its feet.
import * as T from "three";
import { HALF, random } from "./workshop.js";
import { matHeight } from "./surface.js";

const PAIRS = 6, COUNT = PAIRS * 4;
const pigment = {
  house: [.43, .31, .19],    // flour
  cellar: [.34, .54, .64],   // salt
  attic: [.008, .003, .002], // soot
};

function sole() {
  const cloth = document.createElement("canvas"), r = random(1119);
  cloth.width = 64;
  cloth.height = 112;
  const c = cloth.getContext("2d");
  // A worn left turnshoe, a half-moon cut out of the heel.
  c.fillStyle = "white";
  c.beginPath();
  c.moveTo(14, 54);
  c.bezierCurveTo(1, 34, 8, 10, 36, 7);
  c.bezierCurveTo(59, 4, 61, 30, 46, 49);
  c.quadraticCurveTo(42, 56, 42, 64);
  c.lineTo(20, 67);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(20, 74);
  c.lineTo(46, 71);
  c.bezierCurveTo(56, 113, 12, 111, 20, 74);
  c.fill();
  c.globalCompositeOperation = "destination-out";
  c.lineWidth = 2.2;
  c.setLineDash([8, 3, 2, 2, 13, 2]);
  for (let i = 0; i < 4; ++i) {
    c.beginPath();
    c.moveTo(10, 20 + 13 * i);
    c.quadraticCurveTo(36, 25 + 13 * i, 58, 15 + 13 * i);
    c.stroke();
  }
  c.beginPath();
  c.arc(45, 96, 7.5, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 560; ++i) {
    c.globalAlpha = .35 + .65 * r();
    c.fillRect(7 + 49*r(), 6 + 96*r(), 1 + 3*r(), 1 + 2*r());
  }
  c.globalCompositeOperation = "source-over";
  for (let i = 0; i < 105; ++i) c.fillRect(62*r(), 110*r(), 2*r(), 2*r());
  return new T.CanvasTexture(cloth);
}

// A single batch, even when two colours of dust meet. Keep a separate
// allowance for each pair of shoes so a late return can leave its own path.
export function tracks(shop) {
  const clock = { value: 0 };
  const cloth = new T.PlaneGeometry(.020, .036).rotateX(-HALF).translate(0, 0, .0062);
  const info = new T.InstancedBufferAttribute(new Float32Array(COUNT * 2), 2);
  cloth.setAttribute("press", info);
  const dust = new T.InstancedMesh(cloth, new T.ShaderMaterial({
    uniforms: { clock, mask: { value: sole() } },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float clock;
      attribute vec2 press;
      varying vec2 v;
      varying vec4 stain;
      void main(){
        float age = clock - press.x;
        v = vec2(press.y < 0. ? 1.-uv.x : uv.x, uv.y);
        stain = vec4(instanceColor,abs(press.y)*(1.-smoothstep(16.,55.,age)));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D mask;
      varying vec2 v;
      varying vec4 stain;
      void main(){
        gl_FragColor = vec4(stain.rgb,stain.a*texture2D(mask,v).a);
      }`,
  }), COUNT);
  dust.name = "Across the mat";
  dust.visible = false;
  dust.frustumCulled = false;
  dust.count = 0;
  shop.add(dust);
  const aim = new T.Matrix4(), dye = new T.Color();
  let clearAt = 0;

  function shoes() {
    const old = [new T.Vector3(), new T.Vector3()];
    let used = 0, start = 0, key;
    return (batch, feet, time) => {
      if (!batch) { key = null; return; }
      if (batch.step !== key) {
        key = batch.step;
        old[0].setScalar(-1);
        old[1].setScalar(-1);
        used = 0;
        start = time;
      }
      if (!feet || used >= 2 * PAIRS || time - start > 48) return;
      for (const f of feet) {
        if (f.lifted || Math.abs(f.at.y) > .012 || used >= 2 * PAIRS || dust.count >= COUNT) continue;
        const last = old[f.side < 0 ? 0 : 1];
        if (last.distanceToSquared(f.at) < .025 ** 2) continue;
        last.copy(f.at);
        const { x, z } = f.at, ink = pigment[batch.id];
        if (!ink || x < -.08 || x > 1.65 || z < 3.27 || z > 4.7) continue;
        const n = dust.count++;
        dust.setMatrixAt(n, aim.makeRotationY(f.yaw).setPosition(x, matHeight(x, z, true), z));
        dust.setColorAt(n, dye.setRGB(...ink));
        const pressure = (batch.deep ? .9 : .58) * (1 - used / (2 * PAIRS));
        info.setXY(n, time, f.side * pressure);
        dust.instanceMatrix.needsUpdate = dust.instanceColor.needsUpdate = info.needsUpdate = true;
        clearAt = time + 55;
        used++;
      }
    };
  }
  const mine = shoes(), other = shoes();
  return {
    show(time, model, feet, visitor) {
      clock.value = time;
      mine(model.online ? model.line.self?.dust : model.dust, feet, time);
      other(model.online && model.line.other?.dust, visitor, time);
      dust.visible = dust.count > 0 && time < clearAt;
    },
    clear() {
      mine(null);
      other(null);
      dust.count = 0;
      dust.visible = false;
    },
  };
}
