// Geometry-only load path for the Node checks. All geometry, skin weights,
// cloth shapes and skinning code are the shipped ones. Shaders don't run.
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export async function inflate(url) {
  const data = gunzipSync(await readFile(new URL(url)));
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
}
export async function asset(url) {
  const data = await inflate(url);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, "");
  scene.updateMatrixWorld(true);
  return scene;
}
export const loadAll = async maps => maps.map(() => new Texture());
