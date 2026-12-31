// Read the submitted buffers in the solo rig. Each part uses the same
// translation, so a change of the draw origin must leave world probes alone.
export function section(mesh, name) {
  const g = mesh.geometry, meta = g.userData.pattern[name];
  const p = g.attributes.position, at = mesh.position, start = meta.start;
  return {
    count: meta.count,
    getX: i => p.getX(i + start) + at.x,
    getY: i => p.getY(i + start) + at.y,
    getZ: i => p.getZ(i + start) + at.z,
  };
}
