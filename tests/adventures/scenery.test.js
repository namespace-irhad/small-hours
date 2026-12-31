import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { workshop } from "../../src/adventures/view/craft.js";
import { shade, shadeLayer, sunlight } from "../../src/adventures/view/scenery.js";
import { createAdventure } from "../../src/adventures/index.js";
import { glint } from "../../src/adventures/view/meniscus.js";
import { pt } from "../../src/adventures/measure.js";

test("the reflection of a split beside the altar clears the stone only at the top", () => {
  const run = createAdventure({ id:"cellar", seed:623 });
  const { space,level } = run.game, ring = level.hoops[0];
  const eye = pt(0,.172,0), at = pt(0,0,-.856);
  assert.equal(glint(space,ring,eye,at,.55,.1),false);
  assert.equal(glint(space,ring,eye,at,.55,.91),true);
  assert.equal(glint(space,ring,pt(0,.498,ring.z-.03),at,.55,.91),false);
  assert.equal(glint(space,ring,eye,pt(2.1,0,-.856),.55,.91),false);
  run.dispose();
});

function brass() {
  const k = workshop(true), root = new T.Group();
  for (const z of [-2.14, 2.14]) {
    for (const x of [-1.73, 0, 1.73]) {
      const o = k.group(root, x, 0, z);
      k.peg(o, k.mat.brass, 0, .15, 0, .028, .3, 12);
      k.ring(o, k.mat.brass, 0, .294, 0, .112, .009, 39);
      k.box(o, k.mat.copper, 0, .031, 0, .182, .044, .131, .004);
    }
  }
  k.batch(root,k.fixed.keep);
  const light = new T.Vector3(-3.15, 3.75, -3.45);
  return { k, root, light };
}

test("the cropped shadow maps keep the yards and preserve their sample grid", () => {
  for (const id of ["cellar","attic"]) {
    const k = new T.DirectionalLight(), r = createAdventure({ id, seed: 137 });
    sunlight(k,id === "cellar");
    k.updateMatrixWorld();
    k.shadow.updateMatrices(k);
    const { camera, mapSize } = k.shadow;
    const pitch = 8.4 / 1536;
    assert.ok(Math.abs((camera.right - camera.left) / mapSize.x - pitch) < 1e-10);
    assert.ok(Math.abs((camera.top - camera.bottom) / mapSize.y - pitch) < 1e-10);
    for (const b of r.level.boxes) for (const x of [b.min[0], b.max[0]])
      for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) {
        const v = new T.Vector3(x, y, z).project(camera);
        assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z)) < .99, id + " " + b.name);
      }
    r.dispose();
    k.dispose();
  }
});

function triangles(o, testFace = () => true) {
  const g = o.geometry, pos = g.attributes.position, ix = g.index.array;
  const count = Math.min(g.drawRange.count, ix.length), out = [];
  for (let i = 0; i < count; i += 3) {
    const v = [0, 1, 2].map((j) => new T.Vector3().fromBufferAttribute(pos, ix[i+j]));
    if (testFace(...v)) out.push(v.map((p) => p.toArray()));
  }
  return out;
}

test("the shadow mesh preserves all and only the faces visible to the fixed light", () => {
  const { k, root, light } = brass();
  const facing = (a,b,c) => new T.Triangle(a,b,c).getNormal(new T.Vector3()).dot(light) < .000001;
  const whole = root.children.flatMap((o) => triangles(o, facing));
  const caster = shade(k,root,light);
  assert.equal(caster.layers.mask, 1 << shadeLayer);
  assert.equal(caster.material.shadowSide, T.BackSide);
  assert.ok(caster.castShadow && !caster.receiveShadow);
  assert.ok(root.children.every((o) => o === caster || (!o.castShadow && o.receiveShadow)));
  const faces = triangles(caster);
  assert.deepEqual(faces,whole);
  k.dispose();
});

test("a full turn reveals the other half of the pier without moving the shadows", () => {
  const { k, root, light } = brass();
  const rings = root.children.find((o) => o.material === k.mat.brass);
  const caster = shade(k,root,light);
  const shadow = caster.geometry.index.array.slice(), eye = new T.PerspectiveCamera(58,1.6,.004,36);
  eye.position.set(0,.165,0);
  function front(yaw, sign) {
    eye.rotation.y = yaw;
    k.fixed.prepare(eye);
    assert.ok(rings.visible);
    const pieces = triangles(rings);
    assert.equal(pieces.length * 6, rings.geometry.index.count);
    assert.ok(pieces.every((t) => t[0][2] * sign > 0));
    assert.deepEqual(caster.geometry.index.array,shadow);
  }
  front(0, -1);
  front(Math.PI, 1);
  eye.rotation.y = Math.PI / 2;
  k.fixed.prepare(eye);
  assert.equal(rings.visible, false);
  front(0, -1);
  const times = rings.geometry.index.version;
  front(0, -1);
  assert.equal(rings.geometry.index.version, times, "no index upload for a still view");
  k.dispose();
});
