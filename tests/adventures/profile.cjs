// Optional counters for the frames the keyboard check already renders.
// Count actual submitted geometry, including the directional shadow pass.
// Read back one pixel to bound the queue at either end. This deliberately
// stalls the GPU and says nothing about physical display latency or FPS.
function frameCost({ dt, keep, detail }) {
  const r = thief.renderer, gl = r.getContext(), previous = r.renderBufferDirect;
  const sync = () => {
    const sample = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample);
  };
  const passes = {}, heavy = {};
  r.renderBufferDirect = function(camera, scene, geometry, material, o, group) {
    const pass = !scene ? "shadow" : camera === thief.camera ? "eye" : "film";
    let owner = o.isInstancedMesh ? "instances" : o.isPoints ? "particles" : "world";
    let name = o.name;
    for (let p = o; p; p = p.parent) {
      if (p === thief.hands.object) owner = "hands";
      if (p === thief.adventures?.root) owner = "visitors";
      if (!name && p.name) name = p.name;
    }
    const count = r.info.render, before = count.triangles, calls = count.calls;
    const result = previous.apply(r, arguments);
    const t = count.triangles - before;
    const total = passes[pass] ??= {};
    const pair = total[owner] ??= [0, 0];
    pair[0] += count.calls - calls;
    pair[1] += t;
    if (detail && t >= 1900) {
      const colour = o.material?.color?.getHexString() ?? material?.type;
      const id = [name,owner,colour,geometry.type].filter(Boolean).join("/");
      heavy[id] = (heavy[id] ?? 0) + t;
    }
    return result;
  };
  let start, submit, finish;
  try {
    sync();
    start = performance.now();
    thief.step(dt);
    submit = performance.now();
    sync();
    finish = performance.now();
  } finally {
    r.renderBufferDirect = previous;
  }
  const { calls, triangles, frame } = r.info.render;
  const ms = (x) => Math.round(x * 10) / 10;
  const cost = { submit: ms(submit - start), drained: ms(finish - start), passes };
  if (detail) cost.large = Object.entries(heavy).sort((a,b) => b[1] - a[1]).slice(0, 12);
  return {
    stats: { frame, calls, triangles, ...r.info.memory, ...cost },
    url: keep && r.domElement.toDataURL("image/jpeg", .92),
  };
}

module.exports = { frameCost };
