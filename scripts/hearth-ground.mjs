// Check the small finds against the actual carved surfaces in this checkout.
// This only decodes the four existing models. It never writes a new asset.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { DoubleSide, Raycaster } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { houseFinds } from "../src/hearth/house-run.js";
import { areaAt } from "../src/hearth/scatter.js";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const rooms = new Map();
async function load(name) {
  if (rooms.has(name)) return rooms.get(name);
  const path = name === "kitchen" ? "assets/models/room" : "rooms/" + name + "/" + name;
  const raw = gunzipSync(readFileSync(new URL("../" + path + ".glb.gz", import.meta.url)));
  const { scene } = await loader.parseAsync(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), "");
  scene.updateMatrixWorld();
  const meshes = [];
  scene.traverse(o => {
    if (!o.isMesh || o.name === "shadow") return;
    o.material.side = DoubleSide;
    meshes.push(o);
  });
  rooms.set(name, meshes);
  return meshes;
}

const ray = new Raycaster();
ray.ray.direction.set(0, -1, 0);
ray.far = .155;
const widths = { brass_key: .039, silver_spoon: .063, mirror_shard: .018 };
const seen = new Set();
for (const seed of [0, 3]) {
  for (const f of houseFinds(seed)) {
    const { itemId, x, y, z, turn, rest } = f;
    const key = [itemId, x, y, z].join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    const objects = await load(areaAt(f));
    const c = Math.cos(turn), s = Math.sin(turn), w = widths[itemId] ?? .01;
    // A tipped cobble or a crack can leave a small gap. A dish or a bone
    // rising through the centre of the piece must be moved clear of it.
    const gaps = [];
    for (const [u, v] of [[-w, 0], [0, 0], [w, 0], [-.031, -.009], [-.019, .012]]) {
      ray.ray.origin.set(x + c * u + s * v, y + .12, z - s * u + c * v);
      const hit = ray.intersectObjects(objects, false)[0];
      if (hit) gaps.push((y - hit.point.y) * 1000 + rest);
    }
    assert.ok(gaps.length >= 3 && Math.min(...gaps) >= -2 && Math.min(...gaps) <= 4, key + " · gaps in mm " + gaps);
    console.log(areaAt(f), key, "· closest surface", Math.min(...gaps).toFixed(1), "mm");
  }
}
