// Fixed scenery, in world coordinates. The original hands, cloth, food,
// mechanisms and all visitors stay on their normal paths. A distant brass
// screw and the one underfoot share a finish and a draw call, but need
// not submit each other's triangles when the camera is looking down.
import * as T from "three";

// Crop whole rows and columns outside the salt bed or iron yard. The
// original 8.4 m / 1536 texel pitch and the centre of every sample stay
// the same. The poles and the high lip of the press still cast into view.
export function sunlight(key, sea) {
  key.position.set(sea ? -3.15 : .677, sea ? 3.75 : 3.38, sea ? -3.45 : -3.56);
  key.castShadow = true;
  const w = sea ? 1536 : 1280, h = sea ? 1344 : 1280;
  const unit = 8.4 / 1536;
  const { shadow } = key;
  shadow.mapSize.set(w,h);
  Object.assign(shadow.camera, { near: .15, far: 13, left: -w * unit * .5, right: w * unit * .5,
    top: 4.2, bottom: 4.2 - h * unit });
  shadow.camera.layers.enableAll();
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias = .0032;
  shadow.bias = -.00037;
  shadow.radius = 2;
}

// The original light only ever sees back faces of these opaque meshes.
// Compile those exact triangles once with the levels' fixed sun/moon
// direction. Group across finishes and omit every attribute except position.
// The material uses no alpha test, displacement or clipping.
export const shadeLayer = 30;
function plain(o) {
  const m = o.material;
  return o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(m) &&
    m.visible && !m.transparent && !m.alphaTest && !m.displacementMap &&
    m.side === T.FrontSide && m.shadowSide === null && !o.customDepthMaterial;
}

export function shade(k, setting, toLight) {
  const parts = setting.children.filter((o) => plain(o) && o.castShadow && o.geometry.index);
  if (!parts.length) return null;
  // An upper bound. Reuse the input vertex in adjacent triangles. Do not
  // round to a grid, since the engravings can be less than a millimetre deep.
  let count = 0, size = 0;
  for (const { geometry: g } of parts) {
    count += g.index.count;
    size += g.attributes.position.count;
  }
  const vertices = new Float32Array(size * 3), faces = new Uint32Array(count);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  let n = 0, nf = 0;
  for (const o of parts) {
    const g = o.geometry, pos = g.attributes.position, remap = new Uint32Array(pos.count);
    const use = (i) => {
      if (remap[i]) return remap[i] - 1;
      vertices[3 * n] = pos.getX(i);
      vertices[3 * n + 1] = pos.getY(i);
      vertices[3 * n + 2] = pos.getZ(i);
      remap[i] = n + 1;
      return n++;
    };
    const ix = g.index.array;
    for (let j = 0; j < ix.length; j += 3) {
      const x = ix[j], y = ix[j + 1], z = ix[j + 2];
      a.fromBufferAttribute(pos, x);
      b.fromBufferAttribute(pos, y).sub(a);
      c.fromBufferAttribute(pos, z).sub(a);
      if (b.cross(c).dot(toLight) > 1e-11) continue;
      faces[nf++] = use(x); faces[nf++] = use(y); faces[nf++] = use(z);
    }
    o.castShadow = false;
  }
  if (!nf) return null;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(vertices.slice(0, n * 3), 3));
  const indices = n < 65535 ? new Uint16Array(faces.subarray(0, nf)) : faces.slice(0, nf);
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  const m = k.own(new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  m.shadowSide = T.BackSide;
  const caster = k.mesh(setting, geometry, m);
  caster.receiveShadow = false;
  caster.layers.set(shadeLayer);
  caster.name = "Relief";
  return caster;
}

// Coalesce adjacent ranges of the original index array. All changes
// affect the eye pass only. Test the whole bound, including long objects
// straddling the edge of the picture. No sorting or distance fades.
function ranges(parts) {
  const list = [], union = new T.Box3(), span = new T.Vector3();
  let at = 0, last;
  for (const g of parts) {
    if (!g.boundingBox) g.computeBoundingBox();
    const bounds = g.boundingBox;
    const count = g.index.count;
    if (last) {
      union.copy(last.bounds).union(bounds).getSize(span);
      if (span.x > .81 || span.y > 1.04 || span.z > .81) last = null;
    }
    if (!last) {
      last = { start: at, end: at, bounds: bounds.clone(), inView: true };
      list.push(last);
    } else last.bounds.copy(union);
    last.end += count;
    at += count;
  }
  for (const part of list) part.bounds.expandByScalar(.012);
  return list;
}

export function visibility() {
  const frustum = new T.Frustum(), view = new T.Matrix4(), groups = [];
  function keep(mesh, pieces) {
    if (pieces.length < 2 || !plain(mesh)) return;
    const g = mesh.geometry, ix = g.index;
    if (!ix || ix.count < 5400) return;
    const parts = ranges(pieces);
    if (parts.length < 2) return;
    const full = ix.array.slice();
    ix.setUsage(T.DynamicDrawUsage);
    groups.push(() => {
      let changed = false;
      for (const part of parts) {
        const show = frustum.intersectsBox(part.bounds);
        if (show !== part.inView) { part.inView = show; changed = true; }
      }
      if (!changed) return;
      let count = 0, start = -1, end = 0;
      for (const part of parts) {
        if (part.inView) {
          if (start < 0) start = part.start;
          end = part.end;
        } else if (start >= 0) {
          ix.array.set(full.subarray(start, end), count);
          count += end - start;
          start = -1;
        }
      }
      if (start >= 0) {
        ix.array.set(full.subarray(start, end), count);
        count += end - start;
      }
      mesh.visible = count > 0;
      g.setDrawRange(0, count);
      if (count) {
        ix.clearUpdateRanges();
        ix.addUpdateRange(0, count);
        ix.needsUpdate = true;
      }
    });
  }
  function prepare(eye) {
    eye.updateWorldMatrix(true, false);
    view.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
    frustum.setFromProjectionMatrix(view, eye.coordinateSystem, eye.reversedDepth);
    for (const group of groups) group();
  }
  return { keep, prepare };
}
