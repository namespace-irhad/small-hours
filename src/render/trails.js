import { CircleGeometry, Color, Group, IcosahedronGeometry, InstancedMesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D } from "three";

// What drops from the food: fat in dark wet spots, bread in crumbs.
export function trails() {
  const object = new Group(), most = 160;
  const drop = new CircleGeometry(1, 14), a = drop.attributes.position;
  for (let i = 1; i < a.count; i++) {
    const k = 0.75 + 0.35 * Math.sin(i * 2.4) * Math.sin(i * 1.1 + 1);
    a.setXY(i, a.getX(i) * k, a.getY(i) * k);
  }
  a.setXY(a.count - 1, a.getX(1), a.getY(1));
  drop.rotateX(-Math.PI / 2);
  const fat = new InstancedMesh(drop, new MeshPhysicalMaterial({ color: new Color(0.05, 0.022, 0.012), roughness: 0.16, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), most);
  const crumb = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshStandardMaterial({ color: 0x9a6a38, roughness: 0.95 }), most * 3);
  crumb.castShadow = crumb.receiveShadow = fat.receiveShadow = true;
  fat.frustumCulled = crumb.frustumCulled = false;
  object.add(fat, crumb);
  const o = new Object3D(), rough = (n) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;
  let known = -1;
  return { object, update(trail) {
    const key = trail.length ? trail.length + trail.at(-1).x : 0;
    if (key === known) return;
    known = key;
    let f = 0, c = 0;
    for (const t of trail) {
      if (t.kind !== "fat" && t.kind !== "crumb") continue; // honey and egg: goods.js
      const r = rough(t.x + 3 * t.z);
      if (t.kind === "fat") {
        o.position.set(t.x, t.y + 0.0008, t.z);
        o.rotation.set(0, r * 6.3, 0);
        o.scale.setScalar(0.003 + 0.007 * r * r);
        o.updateMatrix();
        fat.setMatrixAt(f++, o.matrix);
      } else for (let i = 0; i < 3; i++) {
        const s = rough(r + i);
        o.position.set(t.x + (s - 0.5) * 0.05, t.y + 0.0015, t.z + (rough(s) - 0.5) * 0.05);
        o.rotation.set(s * 6, r * 6, i);
        o.scale.set(0.002 + 0.003 * s, 0.0018, 0.002 + 0.002 * r);
        o.updateMatrix();
        crumb.setMatrixAt(c++, o.matrix);
      }
    }
    fat.count = f;
    crumb.count = c;
    fat.instanceMatrix.needsUpdate = crumb.instanceMatrix.needsUpdate = true;
  } };
}
