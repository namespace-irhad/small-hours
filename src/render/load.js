import { BufferAttribute } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { loadAll as pictures } from "./pictures.js";

// Unpacking beside the main thread, or a room that arrives while he plays is felt.
MeshoptDecoder.useWorkers?.(2);
export async function inflate(data) {
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
export async function asset(data) {
  const scene = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await inflate(data), "")).scene;
  // Small whole numbers in the file, see next/rooms/pack.mjs.
  scene.traverse((o) => {
    const fit = o.userData.uv, uv = fit && o.geometry.attributes.uv;
    if (uv) o.geometry.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: uv.count * 2 }, (_, i) => fit[i % 2] + (i % 2 ? uv.getY(i >> 1) : uv.getX(i >> 1)) * fit[2 + (i % 2)]), 2));
  });
  return scene;
}
export const loadAll = pictures;
