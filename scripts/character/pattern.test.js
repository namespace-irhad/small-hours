import test from "node:test";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { U, V, NECK, fitRows, spreadPattern } from "../../src/character/pattern.js";

const raw = gunzipSync(readFileSync(new URL("../../assets/sack/shapes.bin.gz", import.meta.url)));
const points = Float32Array.from(new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2), x => x / 200000);
const shape = (k, first = 0, last = V) => points.subarray((k * V + first) * U * 3, (k * V + last) * U * 3);
const extent = (vertices, axis) => {
  const data = vertices.filter((_, i) => i % 3 === axis);
  return Math.max(...data) - Math.min(...data);
};
const rows = new Float32Array(2 * V);

test("original six caches are in metres and the full bag already has a belly", () => {
  assert.equal(points.length, 6 * V * U * 3);
  assert.ok(Math.abs(extent(shape(0), 0) - .055875) < 1e-6);
  assert.ok(Math.abs(extent(shape(2), 0) - .086045) < 1e-6);
  assert.deepEqual(shape(2, NECK, NECK + 1), shape(0, NECK, NECK + 1));
  assert.ok(Math.abs(extent(shape(1, 0, 1), 0) - .071) < .0002);
});

test("growth leaves the knot alone, widening and lengthening are independent", () => {
  assert.ok(fitRows(rows, 0, 1, 0, 0, 0).every(r => r === 1));
  fitRows(rows, 0, 1.3, 0, 0, 0);
  assert.equal(rows[2 * NECK], 1);
  assert.ok(Math.abs(rows.at(-2) - 1.3) < 1e-6);
  fitRows(rows, 1, 1, 1, 0, 0);
  assert.ok(Math.abs(rows[0] - 1.78) < 1e-6);
  assert.equal(rows.at(-2), 1);
  assert.equal(rows.at(-1), 1);
  fitRows(rows, 1, 1, 0, -.4, 0);
  assert.equal(rows[0], 1);
  assert.ok(Math.abs(rows.at(-1) - .6) < 1e-6);
  fitRows(rows, 0, 1.3, 1, 1.25, 1);
  assert.ok(Math.abs(rows.at(-1) - 1.3) < 1e-6);
});

test("inspection keeps the cut, plausible reach and contact with the floor", () => {
  const panel = spreadPattern();
  assert.equal(panel.length, U * V * 3);
  assert.ok(panel.every(Number.isFinite));
  assert.ok(extent(panel, 0) < .11);
  assert.ok(extent(panel, 1) < .105);
  assert.ok(extent(panel, 2) < .10);
  const floor = panel.filter((_, i) => i % 3 === 1);
  assert.ok(Math.min(...floor) >= 0 && Math.min(...floor) < .001);
});

test("the two sewn ends never send a zero normal to the HDR pass", async () => {
  const { surface } = await import("../../src/character/surface.js");
  const { BufferGeometry, BufferAttribute } = await import("three");
  const layer = count => {
    const attr = n => new BufferAttribute(new Float32Array(count * n), n);
    return { g: new BufferGeometry(), p: attr(3), c: attr(3), n: attr(3), uv: attr(2), m: { userData: {} } };
  };
  const at = new Float32Array(U * V * 3);
  const panel = surface(layer, at);
  for (const cache of [0, 1, 2, 3, 4, 5, null]) {
    at.set(cache == null ? spreadPattern() : shape(cache));
    panel.publish();
    const n = panel.normal;
    for (let i = 0; i < at.length; i += 3) {
      const length = Math.hypot(n[i], n[i + 1], n[i + 2]);
      assert.ok(Math.abs(length - 1) < .0001, `cache ${cache}, vertex ${i / 3}, length ${length}`);
    }
  }
});
