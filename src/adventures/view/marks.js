// Batch prints, stones and splinters. One dynamic matrix buffer per material.
import * as T from "three";

export function instances(k, parent, geometry, material, n) {
  const cloud = k.own(new T.InstancedMesh(k.own(geometry), material, n));
  cloud.frustumCulled = false;
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(cloud);
  const place = new T.Object3D();
  let eye;
  return {
    cloud,
    start(at) { cloud.count = 0; eye = at; },
    add(x, y, z, w, h, d, yaw = 0, tilt = 0, lean = 0) {
      if (cloud.count >= n) return;
      // A flying chip at the four-millimetre near plane can fill the
      // whole picture. Feather small debris out before it hits the lens.
      if (eye) {
        const square = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2;
        if (square < .0016) return;
        if (square < .0072) {
          const fade = (square - .0016) / .0056;
          w *= fade; h *= fade; d *= fade;
        }
      }
      place.position.set(x, y, z);
      place.scale.set(w, h, d);
      place.rotation.set(tilt, yaw, lean, "YXZ");
      place.updateMatrix();
      cloud.setMatrixAt(cloud.count++, place.matrix);
    },
    end() { cloud.visible = cloud.count > 0; cloud.instanceMatrix.needsUpdate = true; },
  };
}

export function impressions(k, parent, n, fragmentShader) {
  const data = new T.InstancedBufferAttribute(new Float32Array(4 * n), 4);
  data.setUsage(T.DynamicDrawUsage);
  const floor = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  floor.setAttribute("detail", data);
  const m = k.own(new T.ShaderMaterial({
    uniforms: { pits: { value: k.map } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 detail;
      varying vec2 v; varying vec4 how;
      void main(){
        v = uv * 2. - 1.;
        how = detail;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 v; varying vec4 how;
      uniform sampler2D pits;
      ${fragmentShader}`,
  }));
  const ink = instances(k, parent, floor, m, n);
  return {
    cloud: ink.cloud,
    start: ink.start,
    stamp(x, y, z, w, d, yaw, a, b, c, e) {
      if (ink.cloud.count < n) data.setXYZW(ink.cloud.count, a, b, c, e);
      ink.add(x, y, z, w, 1, d, yaw);
    },
    end() { ink.end(); data.needsUpdate = true; },
  };
}
