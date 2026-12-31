// Read the shipped models for numeric tests. No renderer, synthetic skeleton or
// filesystem access from the game. Meshopt decoding stays on the calling thread.
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { Box3, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const files = {
  walker: "walker/walker", lamp: "walker/lantern",
  sleeper: "models/monster", room: "models/room", hands: "models/hands", thief: "figure/figure", night: "night/night",
};

export async function model(key) {
  const raw = gunzipSync(await readFile(new URL("../../assets/" + files[key] + ".glb.gz", import.meta.url)));
  const data = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, "");
  scene.updateMatrixWorld(true);
  return scene;
}

// Values in metres. Compute lengths in world coordinates so that the thief's
// independent bones and the giants' parented bones use the same convention.
export function survey(root) {
  const joints = {}, bounds = {};
  root.traverse(o => {
    if (o.isBone) joints[o.name] = o.getWorldPosition(new Vector3());
    if (o.isMesh) {
      const { min, max } = new Box3().setFromObject(o, true);
      bounds[o.name] = [min.toArray(), max.toArray()];
    }
  });
  const lengths = {};
  for (const side of ["L", "R"]) {
    for (const [a, b] of [["thigh", "shin"], ["shin", "foot"], ["arm1", "fore1"], ["fore1", "hand"]]) {
      const p = joints[a + "_" + side], q = joints[b + "_" + side];
      if (p && q) lengths[a + "_" + side] = p.distanceTo(q);
    }
  }
  return { lengths, joints, bounds };
}
