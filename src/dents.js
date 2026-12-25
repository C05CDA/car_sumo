import * as T from "three";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
const split = new TessellateModifier(0.19, 12);
export function panel(geometry, color, material) {
  const geo = split.modify(geometry);
  const pos = geo.attributes.position;
  const paint = new T.Color(color);
  const rgb = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  for (let i = 0; i < pos.count; i++) rgb.setXYZ(i, paint.r, paint.g, paint.b);
  geo.setAttribute("color", rgb);
  geo.userData.original = pos.array.slice();
  return new T.Mesh(geo, material);
}
const sparks = new T.InstancedMesh(
  new T.BoxGeometry(),
  new T.MeshBasicMaterial({ color: 0xffd24b }),
  180,
);
const bits = [],
  dummy = new T.Object3D();
sparks.frustumCulled = false;
export function particles(scene, dt) {
  if (!sparks.parent) scene.add(sparks);
  sparks.count = 0;
  for (let i = bits.length - 1; i >= 0; i--) {
    let b = bits[i];
    b.v.y -= 16 * dt;
    b.p.addScaledVector(b.v, dt);
    if (b.p.y < 0) {
      bits.splice(i, 1);
      continue;
    }
    dummy.position.copy(b.p);
    dummy.scale.set(0.045, 0.045, 0.24);
    dummy.lookAt(b.p.clone().add(b.v));
    dummy.updateMatrix();
    sparks.setMatrixAt(sparks.count++, dummy.matrix);
  }
  sparks.instanceMatrix.needsUpdate = true;
}
export function clearBits() {
  bits.length = 0;
  sparks.count = 0;
}
export function dent(c, x, z, force, height = -1) {
  const depth = Math.min(0.59, 0.045 + force * 0.025),
    radius = 0.48 + depth * 1.28;
  const at = new T.Vector3(
    x,
    height >= 0 ? height : 0.64 + 0.16 * Math.sin(force * 113),
    z,
  );
  const normal =
    height > c.center * 1.65
      ? new T.Vector3(0, 1, 0)
      : height >= 0 && height < 0.15
        ? new T.Vector3(0, -1, 0)
        : Math.abs(z) > 1.95
          ? new T.Vector3(0, 0, Math.sign(z))
          : new T.Vector3(Math.sign(x), 0, 0);
  const v = new T.Vector3();
  for (const m of c.body.children) {
    let geo = m.geometry,
      base = geo?.userData.original;
    if (!base) {
      if (m.scale.z > 4) continue; // Keep the full-length undertray attached.
      // Bumpers, lamps and spoilers can tilt and shift inside the shell.
      let closest = at
        .clone()
        .sub(m.position)
        .clamp(
          m.scale.clone().multiplyScalar(-0.5),
          m.scale.clone().multiplyScalar(0.5),
        )
        .add(m.position);
      let hit = Math.max(0, 1 - closest.distanceTo(at) / radius) * depth;
      if (hit && Math.abs(m.rotation.z) < 0.35) {
        m.position.addScaledVector(normal, -hit * 0.45);
        m.rotation.z += hit * 0.42 * Math.sign(x || 1);
        m.rotation.y += hit * 0.17;
      }
      continue;
    }
    const { position: p, color } = geo.attributes;
    for (let i = 0; i < p.count; i++) {
      v.fromArray(base, i * 3);
      const weight = Math.max(
        0,
        1 - v.distanceToSquared(at) / (radius * radius),
      );
      if (!weight) continue;
      // A position-based crease keeps coincident vertices on adjoining faces together.
      let crease = Math.sin(23 * v.x + 11 * v.y - 18 * v.z);
      let amount = depth * weight * weight;
      v.fromBufferAttribute(p, i).addScaledVector(
        normal,
        -amount * (0.9 + 0.19 * crease),
      );
      v.y += amount * (crease * 0.32 + 0.08);
      let scale = Math.min(
        1,
        0.72 /
          (Math.hypot(
            v.x - base[i * 3],
            v.y - base[i * 3 + 1],
            v.z - base[i * 3 + 2],
          ) || 1),
      );
      v.lerp(new T.Vector3().fromArray(base, i * 3), 1 - scale);
      p.setXYZ(i, v.x, Math.max(0.16, v.y), v.z);
      let shade = 1 - Math.min(0.85, amount * (crease > 0.65 ? 2.9 : 1.3));
      color.setXYZ(
        i,
        color.getX(i) * shade,
        color.getY(i) * shade,
        color.getZ(i) * shade,
      );
    }
    p.needsUpdate = color.needsUpdate = true;
    geo.computeVertexNormals();
  }
  for (let w of c.wheels) {
    let hit = Math.max(0, 1 - at.distanceTo(w.position) / 1.35) * depth;
    w.rotation.z =
      Math.sign(w.position.x) *
      Math.min(0.52, Math.abs(w.rotation.z) + hit * 0.68);
    if (w.position.z < 0) w.rotation.y = w.rotation.z * 0.45;
  }
  for (let j = 0; j < Math.min(16, force) && bits.length < 180; j++) {
    bits.push({
      p: c.g.localToWorld(at.clone()),
      v: new T.Vector3(
        Math.random() * 10 - 5,
        1 + Math.random() * 5,
        Math.random() * 10 - 5,
      ),
    });
  }
}
