import { garage } from "./garage.js";
import { banksFor } from "./radar.js";
import { powers, obstacles } from "./pickups.js";
import { jumpBanks, nearestOutside, arena, scenery, radii } from "./arenas.js";
import { dent, particles, clearBits, panel } from "./dents.js";
import * as T from "three";
import { drawSoftware } from "./software.js";

// A failed WebGL initialization must never prevent the lobby from starting.
// A canvas bound to WebGL cannot be reused for a 2D context.
let surface = document.querySelector("canvas");
let renderer = null;
function useSoftware() {
  if (surface.dataset.renderer === "canvas") return;
  const replacement = surface.cloneNode(false);
  surface.replaceWith(replacement);
  surface = replacement;
  renderer = null;
  surface.dataset.renderer = "canvas";
  const badge = document.createElement("span");
  badge.id = "compatibility";
  badge.textContent = "Compatibility graphics · Canvas 2D";
  document.querySelector("main").append(badge);
}
if (new URLSearchParams(location.search).get("graphics") !== "canvas") {
  try {
    const context = surface.getContext("webgl2", {
      antialias: false,
      alpha: true,
    });
    if (context) {
      renderer = new T.WebGLRenderer({ canvas: surface, context, alpha: true });
      surface.dataset.renderer = "webgl2";
      surface.addEventListener(
        "webglcontextlost",
        () => {
          useSoftware();
          window.dispatchEvent(new Event("resize"));
        },
        { once: true },
      );
    }
  } catch (error) {
    console.warn("Switching to compatibility graphics", error);
  }
}
if (!renderer) useSoftware();
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(32, 1, 0.1, 450);
scene.fog = new T.FogExp2(0xffbea9, 0.013);
scene.add(new T.HemisphereLight(0xc0cfdf, 0x796554, 1.42));
const sun = new T.DirectionalLight(0xffdfa9, 2.05);
sun.position.set(-7, 6, 4);
scene.add(sun);
const unit = new T.BoxGeometry(),
  mats = new Map();
function mat(c) {
  if (typeof c === "object") return c;
  if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c }));
  return mats.get(c);
}
function mesh(g, geo, c, x, y, z) {
  let m = new T.Mesh(geo, mat(c));
  g.add(m);
  m.position.set(x, y, z);
  return m;
}
function box(g, c, x, y, z, w, h, d) {
  let m = mesh(g, unit, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
function texture(w, h, draw) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  let t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const bay = garage(texture, box, mesh);
scene.add(bay);
const windows = texture(128, 512, (c) => {
  c.fillStyle = "#646467";
  c.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 128; i += 8)
    for (let j = 0; j < 512; j += 10) {
      c.fillStyle = Math.random() < 0.14 ? "#fff1be" : "#353c49";
      c.fillRect(i, j, 5, 5);
    }
});
const city = new T.InstancedMesh(
  unit,
  new T.MeshBasicMaterial({ map: windows }),
  240,
);
for (let i = 0; i < 240; i++) {
  let a = i * 2.4,
    r = 81 + Math.random() * 106,
    h = 74 + Math.random() * 43;
  city.setColorAt(
    i,
    new T.Color([0xffdbac, 0x899aa7, 0xf5ebd6, 0xcacccd][i % 4]),
  );
  city.setMatrixAt(
    i,
    new T.Matrix4()
      .makeScale(5 + Math.random() * 10, h, 9)
      .setPosition(r * Math.sin(a), h / 2 - 92, r * Math.cos(a)),
  );
}
scene.add(city);
// Allocate deck textures and scenery only when the map is played.
const arenas = new Map(),
  garageBackground = new T.Color(0x151d22);
function loadArena(map) {
  const roof = arena(map, texture, box),
    set = scenery(map, box, texture),
    sky = makeSky(palettes[map], map !== 6);
  scene.add(roof, set);
  arenas.set(map, { roof, set, sky });
}
const palettes = [
  ["#115392", "#54a9d8", "#ffcf90"],
  ["#0c5191", "#48b0e1", "#fce2b1"],
  ["#255a9c", "#78bde1", "#ffbe70"],
  ["#0d4b8c", "#50a9de", "#ffdc9b"],
  ["#26559b", "#61b7db", "#ffc37d"],
  ["#163e7a", "#5ab1db", "#e0f6ff"],
  ["#273672", "#98709c", "#ffac56"],
];
function makeSky([high, mid, low], paintSun) {
  const t = texture(2048, 1024, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 541);
    grad.addColorStop(0, high);
    grad.addColorStop(0.79, mid);
    grad.addColorStop(0.965, low);
    grad.addColorStop(1, "#e5c4a4");
    c.fillStyle = grad;
    c.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 43; i++) {
      let x = Math.random() * 2048,
        y = 280 + Math.random() * 185,
        w = 40 + Math.random() * 160;
      for (let j = 0; j < 21; j++) {
        const u = Math.random() - 0.5,
          s = 1 - Math.abs(u) * 1.7;
        c.fillStyle = j < 7 ? "#f8e0bf54" : "#fff6dc68";
        c.beginPath();
        c.ellipse(
          x + w * u,
          y - s * (j < 7 ? 0 : 9),
          w * (0.1 + Math.random() * 0.14),
          s * (4 + Math.random() * 10),
          0,
          0,
          7,
        );
        c.fill();
      }
    }
    if (!paintSun) return; // Sunset Cay has its own sun mesh.
    const glow = c.createRadialGradient(420, 448, 12, 420, 448, 142);
    glow.addColorStop(0, "#fffde0");
    glow.addColorStop(0.22, "#ffdf8f93");
    glow.addColorStop(1, "#ffc46700");
    c.fillStyle = glow;
    c.fillRect(250, 280, 340, 330);
  });
  t.mapping = T.EquirectangularReflectionMapping;
  return t;
}
const haze = [
  0xffd69a, 0xffe6c6, 0xffc887, 0xffdfac, 0xffac69, 0xbfe5fa, 0xffbb83,
];
const markers = powers.map(({ name, color }, i) => {
  const map = texture(256, 256, (c) => {
    c.translate(128, 128);
    c.fillStyle = "#10151df2";
    c.strokeStyle = color;
    c.lineWidth = 10;
    c.beginPath();
    for (let n = 0; n < 6; n++)
      c.lineTo(
        114 * Math.sin((n * Math.PI) / 3),
        114 * Math.cos((n * Math.PI) / 3),
      );
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = color;
    c.textAlign = "center";
    c.font = "bold 34px sans-serif";
    c.fillText(name.toUpperCase(), 0, 55);
    c.lineJoin = "round";
    c.lineWidth = 13;
    c.beginPath();
    if (i === 0) {
      for (let x of [-43, 3]) {
        c.moveTo(x, -64);
        c.lineTo(x + 31, -33);
        c.lineTo(x, -2);
      }
    } else if (i === 1) {
      c.moveTo(-37, -64);
      c.lineTo(0, -75);
      c.lineTo(37, -64);
      c.lineTo(32, -21);
      c.lineTo(0, 5);
      c.lineTo(-32, -21);
      c.closePath();
    } else {
      for (let x of [-39, 4])
        for (let y of [-65, -40, -15]) {
          c.moveTo(x, y);
          c.lineTo(x + 27, y + 10);
        }
    }
    c.stroke();
  });
  return {
    badge: new T.SpriteMaterial({ map, transparent: true, depthWrite: false }),
    ring: new T.MeshBasicMaterial({ color }),
  };
});
const tokens = Array.from({ length: 5 }, () => {
  const g = new T.Group();
  scene.add(g);
  const icon = new T.Sprite(markers[0].badge);
  g.add(icon);
  const circle = mesh(
    g,
    new T.TorusGeometry(1.02, 0.068, 5, 32),
    markers[0].ring,
    0,
    0.085,
    0,
  );
  circle.rotation.x = Math.PI / 2;
  return { g, icon, circle };
});
const posts = Array.from({ length: 4 }, () => {
  const g = new T.Group();
  scene.add(g);
  const ink = texture(512, 128, (c) => {
    c.fillStyle = "#242628";
    c.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 512; i += 64) {
      c.fillStyle = "#dfa73c";
      c.beginPath();
      c.moveTo(i, 8);
      c.lineTo(i + 30, 8);
      c.lineTo(i + 60, 120);
      c.lineTo(i + 30, 120);
      c.fill();
    }
  });
  mesh(
    g,
    new T.CylinderGeometry(0.99, 1, 0.85, 20),
    new T.MeshLambertMaterial({ map: ink }),
    0,
    0.565,
    0,
  );
  mesh(g, new T.CylinderGeometry(1, 1, 0.17, 20), 0x212327, 0, 0.085, 0);
  mesh(g, new T.CylinderGeometry(1, 1, 0.14, 20), 0x3e4148, 0, 1.02, 0);
  mesh(g, new T.CylinderGeometry(0.87, 0.87, 0.06, 20), 0x727274, 0, 1.11, 0);
  return g;
});
function drawItems(play, map, r, drops) {
  const blocks = play ? obstacles(map, r) : [];
  posts.forEach((g, i) => {
    const b = blocks[i];
    g.visible = !!b;
    if (b) {
      g.position.set(b.x, 0, b.z);
      g.scale.set(b.size, Math.min(1, b.size), b.size);
    }
  });
  tokens.forEach(({ g, icon, circle }, i) => {
    const d = drops[i];
    g.visible = play && !!d;
    if (!g.visible) return;
    g.position.set(d.x, 0, d.z);
    icon.material = markers[d.type - 1].badge;
    circle.material = markers[d.type - 1].ring;
    icon.position.y = 1.56 + Math.sin(performance.now() * 0.003 + i) * 0.15;
    icon.scale.setScalar(
      Math.min(4, 1.85 + camera.position.distanceTo(g.position) * 0.05),
    );
  });
}
let tracked = -1;
const marks = new T.InstancedMesh(
  unit,
  new T.MeshBasicMaterial({
    color: 0x201c17,
    transparent: true,
    opacity: 0.46,
  }),
  360,
);
marks.count = 0;
marks.frustumCulled = false;
scene.add(marks);
let cursor = 0;
function skid(c, x, z, a, slip) {
  const p = new T.Vector3(x - 1.3 * Math.sin(a), 0.018, z - 1.3 * Math.cos(a));
  if (!c.rear) c.rear = p;
  const dist = p.distanceTo(c.rear);
  if (dist < 0.18) return;
  if (slip && dist < 2) {
    for (let side of [-0.87, 0.87]) {
      let m = new T.Object3D();
      m.position.copy(c.rear).lerp(p, 0.5);
      m.lookAt(p);
      m.position.x += side * Math.cos(a);
      m.position.z -= side * Math.sin(a);
      m.scale.set(0.23, 0.005, dist + 0.035);
      m.updateMatrix();
      marks.setMatrixAt(cursor++ % 360, m.matrix);
      marks.count = Math.min(360, cursor);
      marks.instanceMatrix.needsUpdate = true;
    }
  }
  c.rear = p;
}
const dark = 0x141420,
  glass = 0x293848,
  silver = 0xabb3bd;
const cylinder = (r, h) => new T.CylinderGeometry(r, r, h, 18);
const projector = cylinder(0.068, 0.018),
  bulb = cylinder(0.044, 0.012),
  bezel = cylinder(0.113, 0.021),
  tailLens = cylinder(0.099, 0.032),
  tailCore = cylinder(0.042, 0.009),
  pipe = cylinder(0.088, 0.19),
  bore = cylinder(0.071, 0.014);
const tire = new T.CylinderGeometry(0.405, 0.405, 0.32, 24),
  hub = new T.CylinderGeometry(0.29, 0.29, 0.34, 24);
const shadow = new T.MeshBasicMaterial({
  transparent: true,
  depthWrite: false,
  map: texture(128, 128, (c) => {
    c.filter = "blur(7px)";
    c.fillStyle = "#09061af5";
    c.fillRect(12, 12, 104, 104);
  }),
});
export const colors = [
  "#e1551b",
  "#427a9b",
  "#8a995e",
  "#8a2833",
  "#756284",
  "#ffca46",
  "#297367",
  "#f1f3ff",
];
const lit = new T.MeshBasicMaterial({ color: 0xff3625 }),
  unlit = new T.MeshBasicMaterial({ color: 0x9d1c12 });
const smokeMap = texture(64, 64, (c) => {
  const gradient = c.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, "#ddd9cd");
  gradient.addColorStop(1, "#d4d1cb00");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 64, 64);
});
const clouds = Array.from({ length: 80 }, () => {
  const puff = new T.Sprite(
    new T.SpriteMaterial({
      map: smokeMap,
      transparent: true,
      depthWrite: false,
    }),
  );
  scene.add(puff);
  puff.visible = false;
  return puff;
});
let cloud = 0;
function smoke(x, z, a) {
  for (let side of [-0.95, 0.95]) {
    let puff = clouds[cloud++ % clouds.length];
    puff.position.set(
      x + side * Math.cos(a) - 1.48 * Math.sin(a),
      0.25,
      z - side * Math.sin(a) - 1.48 * Math.cos(a),
    );
    puff.visible = true;
    puff.userData.life = 0;
    puff.userData.drift = Math.random() - 0.5;
    puff.userData.dx = side * Math.cos(a) - Math.sin(a);
    puff.userData.dz = -side * Math.sin(a) - Math.cos(a);
  }
}
const well = new T.CylinderGeometry(0.456, 0.456, 0.063, 20),
  rim = new T.TorusGeometry(0.262, 0.021, 5, 20),
  cap = new T.CylinderGeometry(0.081, 0.081, 0.038, 10);
const headlight = new T.MeshBasicMaterial({ color: 0xfff1cc });
const numberPlate = new T.MeshBasicMaterial({
  map: texture(192, 64, (c) => {
    c.fillStyle = "#ece7cf";
    c.fillRect(0, 0, 192, 64);
    c.fillStyle = "#1d2534";
    c.font = "bold 44px monospace";
    c.fillText("OVR 247", 4, 50);
  }),
});
// Paint and windows share one diffuse shader. Vertex colors retain dent shading.
const bodywork = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
function car(id, color) {
  const lamps = [];
  const g = new T.Group(),
    body = new T.Group();
  const pivot = new T.Group();
  g.add(pivot);
  pivot.add(body);
  scene.add(g);
  const wheels = [];
  const heavy = id >= 4,
    sport = id < 2;
  // Beltline, roof, rear pillar, front pillar, windshield base and track.
  const [h, top, back, front, nose, width] = [
    [0.89, 1.31, -0.86, 0.19, 1.1, 0.994],
    [0.94, 1.4, -1.03, 0.22, 1.04, 1.01],
    [1, 1.49, -0.93, 0.11, 0.91, 1.04],
    [1.02, 1.58, -1.3, 0.26, 0.88, 1.02],
    [1.18, 1.98, -1.63, 0.37, 0.86, 1.09],
    [1.15, 1.84, -0.64, 0.35, 0.9, 1.07],
  ][id];
  const roofW = width - (heavy ? 0.18 : 0.29),
    baseW = width - 0.106;
  const rear = id === 5 ? -0.83 : Math.max(-1.88, back - (sport ? 0.85 : 0.57));
  // Loft mirrored cross-sections, including shoulders and sill bevels.
  function loft(rows, paint) {
    const vertices = [],
      faces = [],
      n = rows[0][1].length * 2;
    rows.forEach(([z, right], i) => {
      const ring = [
        ...right,
        ...right
          .slice()
          .reverse()
          .map(([x, y]) => [-x, y]),
      ];
      for (const [x, y] of ring) vertices.push(x, y, z);
      let k = i * n;
      if (i)
        for (let j = 0; j < n; j++) {
          const a = k + j,
            b = k + ((j + 1) % n);
          faces.push(a - n, b - n, b, b, a, a - n);
        }
    });
    let last = (rows.length - 1) * n;
    for (let i = 1; i < n - 1; i++)
      faces.push(0, i + 1, i, last, last + i, last + i + 1);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    const part = panel(geo, paint, bodywork);
    body.add(part);
    geo.dispose();
  }
  const hood = h - (sport ? 0.21 : heavy ? 0.06 : 0.11);
  const stations = [
    [-2.13, width - 0.155, h - 0.085],
    [-2.055, width - 0.085, h - 0.024],
    [-1.95, width - 0.04, h],
    [-1.36, width + 0.028, h + 0.045],
    [-0.81, width, h],
    [0, width - 0.026, h - 0.016],
    [0.76, width, h],
    [1.34, width + 0.025, h - 0.018],
    [1.9, width - 0.04, hood + 0.064],
    [2.07, width - 0.093, hood + 0.026],
    [2.16, width - 0.17, hood],
  ];
  loft(
    stations.map(([z, w, y]) => [
      z,
      [
        [w - 0.086, 0.22],
        [w - 0.025, 0.31],
        [w, 0.42],
        [w, y - 0.146],
        [w - 0.024, y - 0.087],
        [w - 0.072, y - 0.045],
        [w - 0.16, y - 0.012],
        [w - 0.27, y],
        [w * 0.39, y + 0.014],
      ],
    ]),
    color,
  );
  loft(
    [
      [rear, baseW, h + 0.026],
      [back, roofW, top],
      [front, roofW, top],
      [nose, baseW, h + 0.014],
    ].map(([z, w, y]) => [
      z,
      [
        [baseW, h - 0.02],
        [w, y],
      ],
    ]),
    glass,
  );
  loft(
    [
      [back - 0.04, roofW],
      [back + 0.08, roofW + 0.01],
      [front - 0.07, roofW + 0.012],
      [front + 0.04, roofW],
    ].map(([z, w], j) => [
      z,
      [
        [w, top - 0.026],
        [w - 0.06, top + 0.018],
        [w - 0.28, top + (j === 0 || j === 3 ? 0.025 : 0.063)],
      ],
    ]),
    color,
  );
  function trim(a, b, size, paint) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      mid = p.clone().lerp(q, 0.5);
    let part = box(body, paint, ...mid.toArray(), size, size, p.distanceTo(q));
    part.lookAt(q);
    return part;
  }
  box(body, dark, 0, 0.235, 0, 1.87, 0.11, 4.14);
  box(body, dark, 0, 0.296, 2.139, 1.76, 0.085, 0.16);
  box(body, dark, 0, 0.445, 2.164, 0.95, 0.201, 0.048);
  for (let i = 0; i < 3; i++)
    box(body, 0x414044, 0, 0.38 + i * 0.065, 2.191, 0.9, 0.011, 0.014);
  box(body, 0x252326, 0, 0.57, -2.14, 1.79, 0.236, 0.038);
  box(body, 0x242326, 0, 0.291, -2.114, 1.84, 0.137, 0.12);
  box(body, silver, 0, h - 0.19, -2.148, 0.13, 0.048, 0.025);
  box(body, numberPlate, 0, 0.517, -2.172, 0.442, 0.14, 0.026);
  if (id === 5) box(body, dark, 0, h + 0.025, -1.45, 1.66, 0.04, 1.04);
  if (id === 4)
    for (let s of [-1, 1])
      box(body, dark, 0.72 * s, top + 0.09, -0.63, 0.055, 0.06, 1.91);
  if (id === 2)
    box(body, dark, 0, h + 0.038, 1.3, 0.68, 0.095, 0.64).rotation.x = 0.075;
  for (let s of [-1, 1]) {
    trim([s * baseW, h, nose], [s * roofW, top, front], 0.065, color);
    trim(
      [s * baseW, h, rear],
      [s * roofW, top, back],
      heavy ? 0.13 : 0.105,
      color,
    );
    trim([s * baseW, h, -0.5], [s * roofW, top, -0.5], 0.071, dark);
    trim([s * baseW, h, rear], [s * baseW, h, nose], 0.036, 0x181818);
    box(body, dark, s * (width + 0.004), 0.325, 0, 0.055, 0.105, 1.78);
    box(
      body,
      0x1b1b1c,
      s * (width + 0.008),
      h - 0.195,
      -0.42,
      0.022,
      0.035,
      0.186,
    );
    box(body, silver, s * (width + 0.02), h - 0.182, -0.42, 0.02, 0.018, 0.137);
    for (let z of [-0.68, 0.7])
      box(
        body,
        0x292326,
        s * (width + 0.004),
        h * 0.55,
        z,
        0.01,
        h - 0.54,
        0.012,
      );
    box(body, dark, s * width, h + 0.048, 0.53, 0.26, 0.051, 0.081);
    box(body, color, s * (width + 0.108), h + 0.096, 0.53, 0.21, 0.115, 0.149);
    box(body, silver, s * (width + 0.11), h + 0.093, 0.45, 0.17, 0.08, 0.014);
    // Sloping light housings, split lenses, lower intake and side marker.
    const head = hood - 0.112;
    if (sport) {
      // Raked projector buckets sweep back around the front fender.
      const bucket = new T.Group();
      body.add(bucket);
      bucket.position.set(s * 0.657, head + 0.048, 2.139);
      bucket.rotation.set(-0.4, s * 0.25, s * 0.11, "YZX");
      box(bucket, dark, 0, 0, 0, 0.478, 0.15, 0.065);
      for (const side of [-1, 1]) {
        mesh(bucket, projector, silver, side * 0.094, 0, 0.039).rotation.x =
          Math.PI / 2;
        mesh(bucket, bulb, headlight, side * 0.094, 0, 0.051).rotation.x =
          Math.PI / 2;
      }
      box(bucket, 0xdf8423, s * 0.199, 0, 0.036, 0.035, 0.091, 0.014);
    } else {
      box(body, dark, s * 0.625, head, 2.155, 0.504, 0.167, 0.063);
      for (let j = 0; j < 2; j++)
        box(
          body,
          headlight,
          s * (0.528 + j * 0.18),
          head,
          2.194,
          0.164,
          0.107,
          0.021,
        );
      box(body, 0xe68c22, s * 0.836, head, 2.193, 0.067, 0.11, 0.022);
    }
    box(body, dark, s * 0.68, 0.407, 2.161, 0.28, 0.078, 0.055);
    box(
      body,
      0xeba22f,
      s * (width - 0.043),
      h - 0.215,
      1.87,
      0.018,
      0.05,
      0.134,
    );
    if (sport) {
      for (const offset of [0.436, 0.686]) {
        const x = s * offset;
        mesh(body, bezel, silver, x, 0.574, -2.17).rotation.x = Math.PI / 2;
        const lens = mesh(body, tailLens, unlit, x, 0.574, -2.185);
        lens.rotation.x = Math.PI / 2;
        lamps.push(lens);
        mesh(body, tailCore, dark, x, 0.574, -2.202).rotation.x = Math.PI / 2;
      }
      trim(
        [s * 0.77, h + 0.036, 1.05],
        [s * 0.5, hood + 0.055, 1.99],
        0.014,
        dark,
      );
      box(body, dark, s * 0.603, 0.265, -2.16, 0.32, 0.17, 0.06);
    } else {
      for (let j = 0; j < 2; j++)
        lamps.push(
          box(
            body,
            unlit,
            s * (0.426 + j * 0.244),
            0.59,
            -2.169,
            0.227,
            0.11,
            0.028,
          ),
        );
      box(body, 0xc27523, s * 0.822, 0.59, -2.168, 0.069, 0.11, 0.03);
      box(body, silver, s * 0.448, 0.493, -2.163, 0.251, 0.034, 0.02);
    }
    mesh(body, pipe, silver, s * 0.606, 0.261, -2.17).rotation.x = Math.PI / 2;
    mesh(body, bore, dark, s * 0.606, 0.261, -2.265).rotation.x = Math.PI / 2;
    for (let z of [-1.32, 1.34]) {
      // Wheel wells and flared arch lips.
      mesh(body, well, dark, s * (width + 0.015), 0.414, z).rotation.z =
        Math.PI / 2;
      for (let j = 0; j < 8; j++) {
        const arc = (n) => [
          s * (width + 0.046),
          0.395 + 0.466 * Math.sin((n * Math.PI) / 8),
          z + 0.473 * Math.cos((n * Math.PI) / 8),
        ];
        trim(arc(j), arc(j + 1), 0.044, heavy ? dark : color);
      }
      const wheel = new T.Group();
      // Steering and camber are fixed to the axle, then the tire spins locally.
      wheel.rotation.order = "YZX";
      wheel.position.set(s * (width - 0.078), 0.415, z);
      pivot.add(wheel);
      wheels.push(wheel);
      mesh(wheel, tire, 0x111113, 0, 0, 0).rotation.z = Math.PI / 2;
      mesh(wheel, hub, 0x28272a, s * 0.012, 0, 0).rotation.z = Math.PI / 2;
      mesh(wheel, rim, 0x878686, s * 0.187, 0, 0).rotation.y = Math.PI / 2;
      for (let j = 0; j < (sport ? 5 : 3); j++)
        box(
          wheel,
          silver,
          s * 0.19,
          0,
          0,
          0.023,
          sport ? 0.028 : 0.068,
          0.495,
        ).rotation.x = (j * Math.PI) / (sport ? 5 : 3);
      mesh(wheel, cap, 0x57595c, s * 0.21, 0, 0).rotation.z = Math.PI / 2;
    }
  }
  if (sport || id === 3) {
    for (let s of [-1, 1])
      box(body, dark, s * 0.624, h + 0.086, -1.895, 0.065, 0.185, 0.12);
    box(body, color, 0, h + 0.185, -1.895, 1.84, 0.048, 0.235);
  } else if (!heavy) box(body, color, 0, h + 0.008, -2.006, 1.81, 0.062, 0.141);
  mesh(g, new T.PlaneGeometry(3.55, 5.95), shadow, 0, 0.02, 0).rotation.x =
    -Math.PI / 2;
  return { g, pivot, body, id, color, wheels, lamps, center: (top + 0.06) / 2 };
}
const cars = [];
let last = 0,
  banks,
  dropDirection;
export function repair() {
  clearBits();
  for (const puff of clouds) puff.visible = false;
  tracked = -1;
  cursor = marks.count = 0;
  for (let c of cars) c.id = -1;
}
export function render(
  players,
  state,
  map,
  r,
  labels,
  hits = [],
  follow = -1,
  far = false,
  orbit,
  attitude = [],
  physics,
  drops = [],
) {
  const w = innerWidth,
    h = innerHeight,
    mobile = w < 760,
    play = !!state;
  const scale = Math.min(1, (play ? 1000 : 1400) / w, (play ? 650 : 900) / h);
  if (
    renderer &&
    (renderer.domElement.width !== Math.floor(w * scale) ||
      renderer.domElement.height !== Math.floor(h * scale))
  ) {
    renderer.setPixelRatio(scale);
    renderer.setSize(w, h);
  }
  camera.clearViewOffset();
  camera.aspect = w / h;
  let dt = Math.min(0.09, (performance.now() - last) / 1000);
  if (renderer && !banks && play) {
    banks = jumpBanks(physics, texture);
    scene.add(banks);
  }
  if (renderer && banks) {
    banks.visible = play && r > 10;
    if (banks.visible)
      banksFor(physics, map, r).forEach(({ x, z, scale, across }, i) => {
        const m = banks.children[i];
        m.visible = scale > 0;
        m.position.set(x, 0, z);
        m.rotation.y = across ? Math.PI / 2 : 0;
        m.scale.setScalar(scale);
      });
  }
  if (play) {
    const k = follow * 16,
      a = state[k + 2],
      x = state[k],
      z = state[k + 1];
    const speed = Math.hypot(state[k + 3], state[k + 4]);
    if (tracked !== follow) {
      tracked = follow;
      dropDirection = null;
    }
    const turn = orbit.yaw;
    const pitch = (far ? 0.38 : 0.29) + orbit.pitch;
    const boom = (far ? 10.45 : 7) + speed * 0.044 + (mobile ? 1.6 : 0);
    const distance = boom * Math.cos(pitch);
    camera.fov = (mobile ? 69 : 57) + speed * 0.26;
    camera.position.set(
      x - distance * Math.sin(turn),
      0.87 + boom * Math.sin(pitch),
      z - distance * Math.cos(turn),
    );
    camera.position.y = Math.max(
      camera.position.y,
      physics.surface(map, r, camera.position.x, camera.position.z) + 0.68,
    );
    const rise = attitude[follow * 8 + 2] || 0;
    const drop = T.MathUtils.smoothstep(-rise, 0.1, 2.4);
    if (!drop) dropDirection = null;
    else if (!dropDirection) dropDirection = nearestOutside(map, r, x, z);
    camera.position.y += Math.max(0, rise) * 0.7;
    const ahead = 3.7 - 2.55 * T.MathUtils.smoothstep(orbit.pitch, 0, 0.53);
    const aim = new T.Vector3(
      x + ahead * Math.sin(turn),
      (far ? 0.8 : 1.04) + Math.max(0, rise) * 0.87,
      z + ahead * Math.cos(turn),
    );
    if (drop) {
      const offset = dropDirection.clone().multiplyScalar(7);
      offset.x += dropDirection.z * 3.4;
      offset.z -= dropDirection.x * 3.4;
      const falling = new T.Vector3(x, rise + 0.75, z);
      const eye = falling.clone().add(offset);
      eye.y += 5.4;
      camera.position.lerp(eye, drop);
      camera.position.y += Math.sin(Math.PI * drop) * 4;
      aim.lerp(falling, drop);
      camera.fov += drop * 10;
    }
    camera.lookAt(aim);
  } else {
    camera.fov = 32;
    camera.position
      .set(7.5, 1.93, 6.45)
      .multiplyScalar(Math.max(1, (1.47 * h) / w) * (mobile ? 0.84 : 1));
    camera.lookAt(0, 0.68, 0);
    camera.setViewOffset(
      w,
      h,
      mobile ? 0 : w * 0.17,
      h * (mobile ? 0.235 : 0.035),
      w,
      h,
    );
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  if (!renderer) {
    drawSoftware(
      surface,
      camera,
      colors,
      players,
      state,
      map,
      r,
      labels,
      follow,
      attitude,
      physics,
      drops,
    );
    return;
  }
  bay.visible = !play;
  city.visible = play && map < 4;
  if (play && !arenas.has(map)) loadArena(map);
  scene.background = play ? arenas.get(map).sky : garageBackground;
  scene.fog.color.setHex(haze[map]);
  scene.fog.density = play ? 0.0059 : 0;
  sun.intensity = play ? [2.72, 2.52, 2.97, 2.61, 2.48, 2.13, 2.52][map] : 1.15;
  sun.color.setHex(
    play && map === 5 ? 0xf2faff : play && map === 6 ? 0xffb871 : 0xffdfa9,
  );
  city.position.y = [-4, 2, -13, -9][map] ?? 0;
  for (const [id, { roof, set }] of arenas) {
    roof.visible = set.visible = play && id === map;
    if (roof.visible) roof.scale.set(r, 1, r);
  }
  drawItems(play, map, r, drops);
  marks.visible = play && r >= radii[map];
  cars.forEach((c) => (c.g.visible = false));
  players.forEach(({ car: id, slot }, i) => {
    let c = cars[i],
      color = colors[slot];
    if (!c || c.id !== id || c.color !== color) {
      if (c) {
        scene.remove(c.g);
        for (let m of c.body.children)
          if (m.geometry?.userData.original) m.geometry.dispose();
        c.g.children.at(-1).geometry.dispose();
      }
      c = cars[i] = car(id, color);
    }
    let { g, body } = c,
      k = i * 16;
    g.visible = true;
    if (!play) {
      g.position.set(0, 0, 0);
      g.rotation.set(0, 0, 0);
      body.scale.setScalar(1);
      body.position.setScalar(0);
      return;
    }
    let [x, z, a, , , , , , , , , out, f, b, l, t] = state.slice(k, k + 16);
    if (out) {
      g.visible = false;
      labels[i].hidden = true;
      return;
    }
    const vx = state[k + 3],
      vz = state[k + 4],
      v = vx * Math.sin(a) + vz * Math.cos(a),
      side = vx * Math.cos(a) - vz * Math.sin(a);
    const key = state[k + 10],
      rack = players[i].rack || 0;
    const roll = attitude[i * 8] || 0,
      lift = attitude[i * 8 + 2] || 0,
      burn = attitude[i * 8 + 5] || 0;
    const cs = Math.cos(roll),
      sn = Math.sin(roll);
    const pitch = attitude[i * 8 + 6] || 0,
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    c.pivot.rotation.set(pitch, 0, roll, "XYZ");
    c.pivot.position.set(
      sn * c.center,
      lift + (1 - cs * cp) * c.center,
      -sp * cs * c.center,
    );
    const floor = physics.surface(map, r, x, z);
    const shadow = g.children.at(-1);
    shadow.visible = floor >= 0 && lift > -0.35;
    shadow.position.y = floor + 0.035;
    if (Math.abs(lift) < 0.15 && burn > 0.1) {
      c.smokeTime = (c.smokeTime || 0) + dt;
      if (c.smokeTime > 0.055) {
        smoke(x, z, a);
        c.smokeTime = 0;
      }
    }
    const brake =
      burn > 0.1 || !!(key & 16) || v * ((key & 1) - ((key >> 1) & 1)) < -0.4;
    // Load transfer is part of the simulated pose. The rack is replicated
    // with the host's snapshot so spectators see the same steering angle.
    const spring = 1 - Math.exp(-dt * 30);
    body.rotation.z = players[i].lean || 0;
    body.rotation.x = players[i].dive || 0;
    for (let w of c.wheels) {
      // Compress the loaded wheel and allow limited droop on the unloaded side.
      const wx = w.position.x * cs + c.center * sn,
        wz = w.position.z * cp + (w.position.x * sn - c.center * cs) * sp;
      const ground = physics.surface(
        map,
        r,
        x + wx * Math.cos(a) + wz * Math.sin(a),
        z - wx * Math.sin(a) + wz * Math.cos(a),
      );
      const gap =
        lift +
        (1 - cs * cp) * c.center +
        w.position.x * sn * cp -
        w.position.z * sp -
        ground;
      w.position.y =
        0.415 +
        (cs * cp > 0.5
          ? T.MathUtils.clamp(-gap / (cs * cp), -0.055, 0.115)
          : 0);
      if (w.position.z > 0)
        w.rotation.y +=
          (rack / (1 - (w.position.x * rack) / 2.66) +
            w.rotation.z * 0.45 -
            w.rotation.y) *
          spring;
      w.rotation.x +=
        (v * dt) / 0.405 + (w.position.z < 0 ? burn * 47 * dt : 0);
    }
    for (let lamp of c.lamps) lamp.material = brake ? lit : unlit;
    if (floor === 0 && lift > -0.1 && lift < 0.05 && Math.abs(roll) < 0.5)
      skid(
        c,
        x,
        z,
        a,
        burn > 0.15 || Math.abs(side) > 3 || (brake && Math.abs(v) > 4),
      );

    g.position.set(x, 0, z);
    g.rotation.set(0, a, 0);
    for (let j = 0; j < hits.length; j += 5)
      if (hits[j] === i)
        dent(c, hits[j + 1], hits[j + 2], hits[j + 3], hits[j + 4]);
    let p = new T.Vector3(x, 2 + lift, z).project(camera),
      tag = labels[i];
    tag.style.left = (1 + p.x) * 50 + "%";
    tag.style.top = (1 - p.y) * 50 + "%";
    const buff = players[i].power;
    if (tag.dataset.effect !== String(buff)) {
      tag.dataset.effect = String(buff);
      tag.textContent =
        players[i].name + (buff ? " • " + powers[buff - 1].name : "");
      tag.style.borderBottom = buff
        ? "2px solid " + powers[buff - 1].color
        : "";
    }
    tag.hidden = !!out || p.z > 1 || p.z < -1 || i === follow;
  });
  for (let puff of clouds) {
    if (!puff.visible) continue;
    let age = (puff.userData.life += dt);
    puff.position.x += dt * (puff.userData.dx * 0.64 + puff.userData.drift);
    puff.position.z += dt * (puff.userData.dz * 0.64 - puff.userData.drift);
    puff.position.y += dt * 0.86;
    puff.scale.setScalar(0.71 + age * 1.95);
    puff.material.opacity = Math.max(0, 0.47 - age * 0.34);
    if (age > 1.42) puff.visible = false;
  }
  let now = performance.now();
  particles(scene, Math.min(0.08, (now - last) / 1000));
  last = now;
  renderer.render(scene, camera);
}
