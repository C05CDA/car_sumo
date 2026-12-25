import * as T from "three";
export const outlines = [
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ],
  Array.from({ length: 96 }, (_, i) => [
    Math.cos((i * Math.PI) / 48),
    Math.sin((i * Math.PI) / 48),
  ]),
  [
    [-1, -0.62],
    [-0.34, -0.62],
    [-0.34, -0.28],
    [0.34, -0.28],
    [0.34, -0.62],
    [1, -0.62],
    [1, 0.62],
    [0.34, 0.62],
    [0.34, 0.28],
    [-0.34, 0.28],
    [-0.34, 0.62],
    [-1, 0.62],
  ],
  [
    [-0.48, -1],
    [0.48, -1],
    [0.48, -0.48],
    [1, -0.48],
    [1, 0.48],
    [0.48, 0.48],
    [0.48, 1],
    [-0.48, 1],
    [-0.48, 0.48],
    [-1, 0.48],
    [-1, -0.48],
    [-0.48, -0.48],
  ],
  [
    [-0.32, -1],
    [0.32, -1],
    [1, -0.32],
    [1, 0.32],
    [0.32, 1],
    [-0.32, 1],
    [-1, 0.32],
    [-1, -0.32],
  ],
  [
    [-1, -1],
    [1, -1],
    [1, -0.6],
    [0.55, 0],
    [1, 0.6],
    [1, 1],
    [-1, 1],
    [-1, 0.6],
    [-0.55, 0],
    [-1, -0.6],
  ],
  [
    [0, -1],
    [1, -0.5],
    [1, 0.5],
    [0, 1],
    [-1, 0.5],
    [-1, -0.5],
  ],
];
export const radii = [46, 41, 58, 51, 53, 56, 55];
export function spawn(map, n, i) {
  const r = radii[map];
  if (map === 2 || map === 5) {
    const row = Math.ceil((n - (i % 2)) / 2);
    const along = (i % 2 ? 1 : -1) * r * 0.72;
    const lane = (Math.floor(i / 2) - (row - 1) / 2) * (map === 5 ? 13 : 5);
    return map === 2 ? [along, lane] : [lane, along];
  }
  const a = Math.PI + (2 * Math.PI * i) / n,
    rad = r * (map === 3 ? 0.61 : 0.74);
  return [Math.sin(a) * rad, Math.cos(a) * rad];
}

export function edge(map, x, z) {
  x = Math.abs(x);
  z = Math.abs(z);
  if (map === 1) return Math.hypot(x, z);
  if (map === 2) return Math.max(x, z / (x < 0.34 ? 0.28 : 0.62));
  if (map === 3) return Math.max(x, z, Math.min(x, z) / 0.48);
  if (map === 4) return Math.max(x, z, (x + z) / 1.32);
  if (map === 5) return Math.max(x, z, (x - 0.75 * z) / 0.55);
  if (map === 6) return Math.max(x, z + x * 0.5);
  return Math.max(x, z);
}
export function arena(map, texture, box) {
  const g = new T.Group(),
    points = outlines[map],
    shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, z)));
  const tex = texture(1536, 1536, (c) => {
    const base = [
      "#756f62",
      "#555f61",
      "#826652",
      "#626362",
      "#a46e49",
      "#677c89",
      "#637579",
    ][map];
    c.fillStyle = base;
    c.fillRect(0, 0, 1536, 1536);
    let pixels = c.getImageData(0, 0, 1536, 1536),
      v = pixels.data;
    for (let i = 0; i < v.length; i += 4) {
      const x = (i / 4) % 1536,
        y = Math.floor(i / 6144);
      let noise =
        Math.random() * 47 -
        23 +
        4 * Math.sin(x * 0.043 + Math.cos(y * 0.028) * 4) +
        5 * Math.cos(y * 0.069 + Math.sin(x * 0.067) * 2) +
        6 * Math.sin(x * 0.009 + y * 0.012);
      for (let j = 0; j < 3; j++) v[i + j] += noise;
    }
    c.putImageData(pixels, 0, 0);
    c.translate(768, 768);
    for (let i = -768; i <= 768; i += 128) {
      c.fillStyle = "#100e0b50";
      c.fillRect(i, -768, 2, 1536);
      c.fillRect(-768, i, 1536, 2);
      c.fillStyle = "#fef8d528";
      c.fillRect(i + 2, -768, 2, 1536);
    }
    for (let i = 0; i < 220; i++) {
      c.strokeStyle = "#16120e16";
      c.lineWidth = 7 + Math.random() * 6;
      c.beginPath();
      c.arc(
        Math.random() * 1400 - 700,
        Math.random() * 1400 - 700,
        70 + Math.random() * 320,
        i,
        i + 1.6,
      );
      c.stroke();
    }
    for (let i = 0; i < 75; i++) {
      c.beginPath();
      let x = Math.random() * 1536 - 768,
        y = Math.random() * 1536 - 768;
      c.moveTo(x, y);
      const dx = Math.random() * 6 - 3;
      for (let j = 0; j < 20; j++) {
        x += dx + Math.random() * 9 - 4;
        y += Math.random() * 7;
        c.lineTo(x, y);
      }
      c.strokeStyle = "#18191549";
      c.lineWidth = 1.2;
      c.stroke();
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.fillStyle = "#ede6ca99";
      c.textAlign = "center";
      c.font = "900 48px sans-serif";
      if (map !== 2 || i % 2)
        c.fillText(
          ["P 07", "B 02", "PIER 16", "E 04", "MESA 05", "PASS 06", "CAY 07"][
            map
          ],
          0,
          -530,
        );
    }
    c.strokeStyle = "#e6d9acaa";
    c.lineWidth = 6;
    if (map === 4) {
      for (const size of [182, 202, 450]) {
        c.beginPath();
        for (const [x, z] of points) c.lineTo(x * size, z * size);
        c.closePath();
        c.stroke();
      }
    } else if (map === 5) {
      for (const sign of [-1, 1]) {
        c.fillStyle = "#dc5828";
        c.fillRect(220 * sign, -768, 12, 1536);
        for (let i = 0; i < 8; i++) {
          c.fillStyle = "#e1e6dfaa";
          c.fillRect(i * 42 - 160, sign * 437, 20, sign * 68);
        }
      }
    } else if (map === 6) {
      for (const sign of [-1, 1]) {
        c.fillStyle = "#f6db9d";
        c.fillRect(135 * sign, -655, 6, 1310);
        c.fillStyle = "#ff632d";
        c.fillRect(150 * sign, -640, 15, 1280);
        for (let x = 0; x < 5; x++)
          c.fillRect(x * 48 - 110, sign * 367, 26, sign * 91);
      }
      c.beginPath();
      c.arc(0, 0, 124, 0, Math.PI * 2);
      c.stroke();
    } else if (map === 1) {
      for (let r of [340, 359, 656]) {
        c.beginPath();
        c.arc(0, 0, r, 0, 7);
        c.stroke();
      }
      c.fillStyle = "#ddd8bfbb";
      c.font = "bold 510px sans-serif";
      c.textAlign = "center";
      c.fillText("H", 0, 180);
    } else {
      for (let side of [-1, 1]) {
        c.fillStyle = "#d5a545ce";
        c.fillRect(-768, side * 10, 1536, 5);
        if (map !== 2) c.fillRect(side * 10, -768, 5, 1536);
        for (let i = -700; i < 760; i += 112) {
          c.fillStyle = "#ece3c4aa";
          c.fillRect(i, side * 158, 54, 6);
          if (map === 0) c.fillRect(i, side * 455, 5, side * 207);
          if (map === 3) c.fillRect(side * 158, i, 6, 54);
        }
      }
    }
    c.beginPath();
    for (let [x, z] of points) c.lineTo(x * 768, z * 768);
    c.closePath();
    for (let [width, color] of [
      [86, "#e1dbb9"],
      [78, "#292725"],
      [58, "#d7a338"],
    ]) {
      c.lineWidth = width;
      c.strokeStyle = color;
      if (width === 58) c.setLineDash([26, 23]);
      c.stroke();
    }
  });
  let geo = new T.ShapeGeometry(shape),
    uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 0.5 + 0.5, uv.getY(i) * 0.5 + 0.5);
  const deck = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex }));
  deck.rotation.x = -Math.PI / 2;
  g.add(deck);
  const slab = new T.Mesh(
    new T.ExtrudeGeometry(shape, { depth: 2.5, bevelEnabled: false }),
    new T.MeshLambertMaterial({ color: 0x363639 }),
  );
  slab.rotation.x = -Math.PI / 2;
  slab.position.y = -2.51;
  g.add(slab);
  if (map < 2) {
    const panels = texture(512, 512, (c) => {
      c.fillStyle = "#302e30";
      c.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 64)
        for (let x = 0; x < 512; x += 32) {
          c.fillStyle = Math.random() < 0.19 ? "#bf9057" : "#425160";
          c.fillRect(x + 3, y + 8, 26, 38);
          c.fillStyle = "#1c1e25";
          c.fillRect(x, y + 48, 32, 8);
        }
    });
    panels.wrapS = T.RepeatWrapping;
    panels.repeat.x = 6;
    const facade = new T.Mesh(
      map === 1
        ? new T.CylinderGeometry(0.988, 0.988, 32, 96, 1, true)
        : new T.BoxGeometry(1.98, 32, 1.98),
      new T.MeshLambertMaterial({ map: panels }),
    );
    facade.position.y = -18;
    g.add(facade);
  }
  const studs = [];
  points.forEach(([x, z], i) => {
    const [u, v] = points[(i + 1) % points.length],
      n = Math.ceil(Math.hypot(u - x, v - z) * 6);
    for (let j = 0; j < n; j++)
      studs.push([x + ((u - x) * j) / n, z + ((v - z) * j) / n]);
  });
  const lights = new T.InstancedMesh(
    new T.BoxGeometry(0.012, 0.115, 0.012),
    new T.MeshBasicMaterial({ color: map === 1 ? 0x99ffff : 0xffae38 }),
    studs.length,
  );
  studs.forEach(([x, z], i) =>
    lights.setMatrixAt(
      i,
      new T.Matrix4().makeTranslation(x * 0.996, 0.06, z * 0.996),
    ),
  );
  g.add(lights);
  return g;
}
export function scenery(map, box, texture) {
  const g = new T.Group();
  if (map === 6) return sunsetCay(box);
  if (map >= 4) return wilderness(map, box);
  const steel = 0x323336,
    rust = 0xad5727;
  const beacon = new T.MeshBasicMaterial({ color: 0xff4821 });
  function beam(a, b, w, color) {
    let d = b.clone().sub(a),
      p = a.clone().lerp(b, 0.5);
    box(g, color, p.x, p.y, p.z, w, w, d.length()).lookAt(b);
  }
  const V = (...a) => new T.Vector3(...a);
  for (let s of [-1, 1]) {
    if (map === 0 || map === 2) {
      let x = s * (map === 2 ? 69 : 56),
        z = s * 53,
        h = map === 2 ? 14 : 20;
      box(g, rust, x, h - 26, z, 1.8, 53, 1.8);
      box(g, rust, x, h, z, 2, 1.5, 42);
      box(g, steel, x, h - 1, z + s * 16, 3, 3, 7);
      box(g, steel, x, h - 1, z - s * 3, 2.4, 2.5, 3);
      box(g, rust, x, h + 3, z, 1, 7, 1);
      for (let d of [-1, 1])
        beam(V(x, h + 6, z), V(x, h, z + d * 20), 0.14, steel);
      box(g, beacon, x, h + 6.6, z, 0.6, 0.6, 0.6);
      box(g, steel, x, h - 7, z - s * 18, 0.1, 14, 0.1);
      if (map === 2) box(g, 0x354956, x, h - 15, z - s * 18, 4, 4, 10);
    } else if (map === 1) {
      let x = 45 * s;
      box(g, steel, x, -9, 24, 1, 57, 1);
      for (let y = 2; y < 20; y += 4) box(g, 0xdedacc, x, y, 24, 1.1, 2, 1.1);
      box(g, beacon, x, 20, 24, 1, 1, 1);
      for (let j = 0; j < 3; j++)
        box(g, steel, x, 12 + j * 2, 24, 6, 0.22, 0.35);
    } else {
      for (let x of [-33, 33]) {
        box(g, rust, x, 0, s * 59, 2, 67, 3);
        for (let j = -4; j < 4; j++) {
          let z = j * 14.75,
            y = 4 + 28 * (z / 59) ** 2;
          beam(
            V(x, y, z),
            V(x, 4 + 28 * ((z + 14.75) / 59) ** 2, z + 14.75),
            0.47,
            rust,
          );
          box(g, steel, x, (y - 6) / 2, z, 0.12, y + 6, 0.12);
        }
      }
      for (let y of [20, 29]) box(g, rust, 0, y, s * 59, 68, 2, 3);
      box(g, steel, 0, -6, s * 69, 34, 2, 30);
    }
  }
  if (map === 0) {
    const sign = texture(512, 128, (c) => {
      c.fillStyle = "#293e39";
      c.fillRect(0, 0, 512, 128);
      c.strokeStyle = "#e9e3ce";
      c.lineWidth = 6;
      c.strokeRect(6, 6, 500, 116);
      c.fillStyle = "#e9e3ce";
      c.font = "bold 58px sans-serif";
      c.textAlign = "center";
      c.fillText("WESTPORT  07", 256, 84);
    });
    box(g, new T.MeshBasicMaterial({ map: sign }), -9, 6, 58, 16, 4, 0.4);
    for (let x of [-15, -3]) box(g, steel, x, -9, 58, 0.4, 27, 0.4);
  }
  return g;
}

// A pair of double-sided steel banks with tapered shoulders. Both faces can
// be driven from either direction. Vertices sample the host's contact surface.
export function jumpBanks(physics, texture) {
  const g = new T.Group();
  const paint = texture(512, 768, (c) => {
    c.fillStyle = "#414549";
    c.fillRect(0, 0, 512, 768);
    for (let y = 0; y < 768; y += 12) {
      c.fillStyle = "#191d1f";
      c.fillRect(0, y, 512, 3);
      c.fillStyle = "#747879";
      c.fillRect(0, y + 3, 512, 2);
    }
    for (let x of [0, 118, 378, 498]) {
      c.fillStyle = "#ecac35";
      c.fillRect(x, 0, 14, 768);
    }
    for (let s = 0; s < 2; s++) {
      c.translate(512, 768);
      c.rotate(Math.PI);
      for (let y of [145, 230, 315]) {
        c.strokeStyle = "#e3dcbf";
        c.lineWidth = 28;
        c.beginPath();
        c.moveTo(160, y);
        c.lineTo(256, y - 53);
        c.lineTo(352, y);
        c.stroke();
      }
    }
    c.fillStyle = "#ed9a2c";
    c.fillRect(0, 378, 512, 12);
  });
  const geo = new T.PlaneGeometry(8, 12, 16, 24);
  const pos = geo.attributes.position;
  for (let j = 0; j < pos.count; j++) {
    let x = pos.getX(j),
      z = -pos.getY(j);
    pos.setXYZ(
      j,
      x,
      physics.surface(
        0,
        25,
        x + physics.bankX(0, 25),
        z + physics.bankZ(0, 25),
      ) + 0.018,
      z,
    );
  }
  geo.computeVertexNormals();
  const mat = new T.MeshLambertMaterial({
    map: paint,
    side: T.DoubleSide,
    flatShading: true,
  });
  for (let i = 0; i < 4; i++) g.add(new T.Mesh(geo, mat));
  return g;
}
export function nearestOutside(map, r, x, z) {
  let distance = Infinity,
    normal;
  const points = outlines[map];
  points.forEach(([a, b], i) => {
    const [u, v] = points[(i + 1) % points.length],
      dx = u - a,
      dz = v - b;
    const t = Math.max(
      0,
      Math.min(1, ((x / r - a) * dx + (z / r - b) * dz) / (dx * dx + dz * dz)),
    );
    const dist = Math.hypot(x - r * (a + t * dx), z - r * (b + t * dz));
    if (dist < distance) {
      distance = dist;
      normal = new T.Vector3(dz, 0, -dx).normalize();
    }
  });
  return normal;
}

// Layered rock and mountain silhouettes use one instanced draw per profile.
function wilderness(map, box) {
  const g = new T.Group(),
    ice = map === 5;
  let seed = map;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const batches = new Map();
  function layer(profile, x, y, z, w, h, d, color, angle = 0) {
    if (!batches.has(profile)) batches.set(profile, []);
    const m = new T.Matrix4().makeRotationY(angle);
    m.scale(new T.Vector3(w, h, d));
    m.setPosition(x, y + h / 2, z);
    batches.get(profile).push([m, color]);
  }
  box(g, ice ? 0x267d91 : 0xbd713d, 0, -29, 0, 500, 2, 500);
  if (ice) {
    // Continuous ridgeline with uneven snow cover and folded rock faces.
    const positions = [],
      colors = [];
    function tri(a, b, c, tint) {
      positions.push(...a, ...b, ...c);
      const color = new T.Color(tint).multiplyScalar(0.72 + random() * 0.42);
      for (let j = 0; j < 3; j++) colors.push(...color.toArray());
    }
    const ridge = Array.from({ length: 104 }, (_, i) => {
      const a = (i * Math.PI) / 52;
      const point = (r, y, shift = 0) => [
        Math.sin(a + shift) * r,
        y,
        Math.cos(a + shift) * r,
      ];
      const peak =
        39 + 13 * Math.cos(a * 8) + 9 * Math.sin(a * 15) + random() * 15;
      return [
        point(114 + random() * 11, -28),
        point(134 + random() * 15, random() * 12),
        point(152 + random() * 11, peak * (0.32 + random() * 0.37)),
        point(185 + random() * 18, peak, 0.025),
      ];
    });
    ridge.forEach((v, i) => {
      const w = ridge[(i + 1) % ridge.length];
      for (let j = 0; j < 3; j++) {
        tri(v[j], w[j], v[j + 1], [0x345469, 0x59748d, 0xcbe5f4][j]);
        tri(w[j], w[j + 1], v[j + 1], [0x406378, 0x7892ad, 0xf6fdff][j]);
      }
    });
    const terrain = new T.BufferGeometry();
    terrain.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    terrain.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    terrain.computeVertexNormals();
    g.add(
      new T.Mesh(
        terrain,
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      ),
    );
  } else {
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        r = 127 + random() * 64,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r;
      const h = 32 + random() * 32,
        w = 14 + random() * 24;
      const shade = i % 2 ? 0xa64e31 : 0xb45630;
      layer(0.52, x, -28, z, w * 1.45, h * 0.44, w * 1.24, 0xcc7440, a);
      layer(0.88, x, h * 0.43 - 28, z, w * 0.69, h * 0.54, w * 0.54, shade, a);
      layer(
        1,
        x,
        h * 0.69 - 28,
        z,
        w * 0.665,
        h * 0.055,
        w * 0.53,
        0xe08c51,
        a,
      );
      layer(1, x, h * 0.96 - 28, z, w * 0.66, 4, w * 0.52, 0xf2a968, a);
      layer(
        0.85,
        x + w * 0.26,
        h * 0.96 - 24.5,
        z,
        w * 0.28,
        random() * 14 + 2,
        w * 0.23,
        shade,
        a,
      );
    }
  }
  if (ice) {
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4,
        x = Math.sin(a) * 108,
        z = Math.cos(a) * 108;
      layer(0.42, x, -28, z, 26, 28, 21, 0x425968, a);
      layer(0.8, x, -1, z, 12, 2, 10, 0xdbedf3, a);
      for (let j = 0; j < 12; j++) {
        const tx = x + random() * 14 - 7,
          tz = z + random() * 12 - 6,
          h = 4 + random() * 11;
        layer(0, tx, 0, tz, 2.1, h, 2.1, 0x194743);
        layer(0, tx, h * 0.65, tz, 0.81, h * 0.38, 0.81, 0xebffff);
      }
    }
    for (const side of [-1, 1]) {
      box(g, 0x1b2c33, 0, 14, side * 88, 230, 0.18, 0.18);
      for (const x of [-62, -14, 34, 82]) {
        box(g, 0x26373e, x, 12, side * 88, 0.25, 4, 0.25);
        box(g, 0xc83522, x, 8, side * 88, 5, 4, 3);
        box(g, 0x233440, x, 8.5, side * 88, 5.08, 1.63, 3.08);
        box(g, 0xeaf3f8, x, 10, side * 88, 5.35, 0.35, 3.35);
      }
    }
  } else {
    for (let i = 0; i < 11; i++) {
      const a = (2 * Math.PI * i) / 11,
        x = Math.sin(a) * 96,
        z = Math.cos(a) * 96;
      layer(0.55, x, -28, z, 6, 36, 7, 0xa4482c, a);
      const height = 4 + random() * 14;
      layer(0.84, x, 8, z, 3.3, height, 3.8, 0xc16637, a);
      layer(1, x, 8 + height, z, 3.7, 2, 4, 0xf0ac67, a);
    }
  }
  for (const [profile, instances] of batches) {
    const mesh = new T.InstancedMesh(
      new T.CylinderGeometry(profile, 1, 1, 7),
      new T.MeshLambertMaterial({ flatShading: true }),
      instances.length,
    );
    instances.forEach(([m, color], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, new T.Color(color));
    });
    g.add(mesh);
  }
  return g;
}

// A low island chain beyond the maximum deck radius. Batch the rock,
// palm and boat silhouettes by geometry to keep draw calls independent of count.
function sunsetCay(box) {
  const g = new T.Group();
  box(g, 0x138999, 0, -18, 0, 580, 1, 580);
  const sun = new T.Mesh(
    new T.SphereGeometry(12, 28, 14),
    new T.MeshBasicMaterial({ color: 0xfff0a3, fog: false }),
  );
  sun.position.set(65, 24, 217);
  g.add(sun);
  const batches = new Map();
  function place(geo, color, x, y, z, w, h, d, yaw = 0, tilt = 0) {
    const o = new T.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.set(0, yaw, tilt, "YXZ");
    o.updateMatrix();
    if (!batches.has(geo)) batches.set(geo, []);
    batches.get(geo).push([o.matrix, color]);
  }
  const rock = new T.DodecahedronGeometry(1),
    trunk = new T.CylinderGeometry(0.7, 1, 1, 7),
    leaf = new T.BufferGeometry();
  leaf.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        0, 0, 0, 0.48, 0.28, -0.16, 0.52, 0.34, 0, 0.48, 0.28, 0.16, 1, -0.17,
        0,
      ],
      3,
    ),
  );
  leaf.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]);
  leaf.computeVertexNormals();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + 0.08,
      dist = 100 + 18 * Math.sin(i * 17),
      x = Math.sin(a) * dist,
      z = Math.cos(a) * dist;
    place(rock, 0x306564, x, -14, z, 26, 17, 18, a);
    place(rock, 0xf6d095, x, -2, z, 19, 6, 14, a);
    for (let j = 0; j < 4; j++) {
      const angle = i * 17 + j * 1.6,
        h = 12 + 5 * Math.sin(angle),
        px = x + 9 * Math.sin(angle),
        pz = z + 8 * Math.cos(angle);
      place(trunk, 0x72442b, px, 1 + h / 2, pz, 0.52, h, 0.52, angle, 0.18);
      for (let k = 0; k < 8; k++) {
        const size = 5.8 + 1.3 * Math.sin(k * 9);
        place(
          leaf,
          k % 2 ? 0x235940 : 0x327454,
          px - h * 0.09 * Math.cos(angle),
          1 + h * 0.99,
          pz + h * 0.09 * Math.sin(angle),
          size,
          size,
          size,
          angle + (k * Math.PI) / 4,
          0.24 * Math.cos(k * 11),
        );
      }
    }
  }
  const sail = new T.BufferGeometry();
  sail.setAttribute(
    "position",
    new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3),
  );
  sail.computeVertexNormals();
  for (let i = 0; i < 7; i++) {
    const a = i * 0.89 + 0.35,
      x = Math.sin(a) * 139,
      z = Math.cos(a) * 139;
    place(rock, 0x20435a, x, -17, z, 13, 3, 4, a);
    place(trunk, 0x51392c, x, -1, z, 0.17, 34, 0.17);
    place(sail, 0xffefd7, x, -12, z, 12, 28, 1, a);
    place(sail, 0xf96537, x, -12, z, -9, 21, 1, a);
  }
  for (const [geo, items] of batches) {
    const m = new T.InstancedMesh(
      geo,
      new T.MeshLambertMaterial({ side: T.DoubleSide, flatShading: true }),
      items.length,
    );
    items.forEach(([matrix, color], i) => {
      m.setMatrixAt(i, matrix);
      m.setColorAt(i, new T.Color(color));
    });
    g.add(m);
  }
  function tower(y, h, bottom, top, color) {
    const m = new T.Mesh(
      new T.CylinderGeometry(top, bottom, h, 12),
      typeof color === "object" ? color : new T.MeshLambertMaterial({ color }),
    );
    m.position.set(-49, y + h / 2, 80);
    g.add(m);
  }
  tower(-19, 22, 18, 8, 0x4c4946);
  for (let i = 0; i < 5; i++)
    tower(
      3 + 5 * i,
      5,
      5 - i * 0.45,
      4.55 - i * 0.45,
      i % 2 ? 0xd33c25 : 0xfff0cd,
    );
  tower(28, 1, 4, 4, 0x243849);
  tower(29, 3, 2.4, 2.4, new T.MeshBasicMaterial({ color: 0xffed93 }));
  tower(32, 3, 3.8, 0.2, 0xba3620);
  return g;
}
