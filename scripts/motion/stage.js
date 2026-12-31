// One set of live meshes, viewed at the same instant through one or three
// cameras. Stage illumination is for inspection. Game captures use play.js.
import * as T from "three";

const angles = { front: 0, side: Math.PI / 2, back: Math.PI, right: -Math.PI / 2 };
const views = (mode, profile) => mode === "three" ? ["front", profile ?? "side", "back"] : [mode];
const up = new T.Vector3(0, 1, 0);

export function stage(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.32;
  renderer.autoClear = false;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, 0.002, 26);
  const floor = new T.Mesh(new T.PlaneGeometry(48, 48), new T.MeshStandardMaterial({ color: 0x40464c, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const grid = new T.GridHelper(18, 90, 0x787373, 0x565a5c);
  grid.material.transparent = true;
  grid.material.opacity = 0.5;
  grid.material.depthWrite = false;
  const key = new T.DirectionalLight(0xffe5bb, 2.9);
  key.castShadow = true;
  key.shadow.mapSize.set(768, 768);
  key.shadow.bias = -0.00045;
  const rim = new T.DirectionalLight(0xc4dcff, 2.4);
  rim.position.set(-1, 1.3, 1.4);
  scene.background = new T.Color(0x252c31);
  scene.add(floor, grid, key, key.target, rim, new T.HemisphereLight(0xe0efff, 0xb8a498, 1.35));

  const center = new T.Vector3(), direction = new T.Vector3(), focus = new T.Vector3();
  let attached = null, height = 0, shadows = true;
  const fitShadow = h => {
    Object.assign(key.shadow.camera, { left: -h, bottom: -h, top: h, right: h, near: h * 0.5, far: 6 * h });
    key.shadow.normalBias = h * 0.001;
    key.shadow.camera.updateProjectionMatrix();
  };

  return {
    renderer, scene,
    set(actor) {
      attached?.removeFromParent();
      attached = actor.object;
      scene.add(attached);
      height = actor.height;
      fitShadow(height);
      grid.scale.setScalar(height / 2);
      grid.position.y = height * 0.0002;
      floor.position.y = -height * 0.0001;
    },
    draw(actor, { mode = "three", zoom = 1, orbit = 0, elevation = 0.035, aim = "body", ground = true, supports = true, shadow = true } = {}) {
      const viewport = views(mode, actor.profile);
      const width = canvas.width, h = canvas.height;
      const { x, y, z, heading } = actor.root();
      center.set(x, y + height * 0.485, z).addScaledVector(direction.set(0, 0, -1).applyAxisAngle(up, heading), height * actor.forward);
      const target = actor.target(aim);
      focus.copy(target ?? center);
      key.target.position.copy(center);
      key.position.set(1.25, 1.9, -1.45).multiplyScalar(height).add(center);
      if (shadow !== shadows) {
        shadows = shadow;
        renderer.shadowMap.enabled = shadows;
      }
      renderer.shadowMap.needsUpdate = shadows;
      grid.visible = floor.visible = ground && !actor.floor;
      if (actor.floor) actor.floor.visible = ground;
      if (actor.supports) actor.supports.visible = supports;
      floor.position.y = y - height * 0.0001;
      grid.position.y = y + height * 0.0002;
      renderer.setScissorTest(true);
      for (let i = 0; i < viewport.length; i++) {
        const left = Math.round(width * i / viewport.length);
        const w = Math.round(width * (i + 1) / viewport.length) - left;
        renderer.setViewport(left, 0, w, h);
        renderer.setScissor(left, 0, w, h);
        renderer.clear();
        camera.aspect = w / h;
        if (mode === "eye" && actor.camera) {
          actor.figure.faceless(true);
          const lens = actor.camera;
          lens.aspect = w / h;
          lens.updateProjectionMatrix();
          renderer.render(scene, lens);
          actor.figure.faceless(false);
          continue;
        }
        const yaw = heading + (angles[viewport[i]] ?? 0) + orbit;
        const distance = height * 2.8 * Math.max(1, actor.span / camera.aspect) / zoom;
        camera.near = Math.max(0.0004, distance / 120);
        camera.far = distance + 7 * height;
        camera.position.set(-Math.sin(yaw) * Math.cos(elevation), Math.sin(elevation), -Math.cos(yaw) * Math.cos(elevation));
        camera.position.multiplyScalar(distance).add(focus);
        camera.lookAt(focus);
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
      }
      renderer.setScissorTest(false);
    },
  };
}
