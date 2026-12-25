import { arena, scenery, outlines, radii } from "./arenas.js";
import { dent, particles, clearBits, panel } from "./dents.js";
import * as T from "three";
const renderer = new T.WebGLRenderer({
  antialias: false,
  alpha: true,
  canvas: document.querySelector("canvas"),
});
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(32, 1, 0.1, 450);
scene.fog = new T.FogExp2(0xffbea9, 0.013);
scene.add(new T.HemisphereLight(0xd3dbdf, 0x897665, 1.65));
const sun = new T.DirectionalLight(0xffdeb3, 2.05);
sun.position.set(-5, 9, 5);
scene.add(sun);
const unit = new T.BoxGeometry(),
  mats = new Map();
function mat(c) {
  if (typeof c === "object") return c;
  if (!mats.has(c))
    mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.48 }));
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
const windows = texture(128, 512, (c) => {
  c.fillStyle = "#252a30";
  c.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 128; i += 8)
    for (let j = 0; j < 512; j += 10) {
      c.fillStyle = Math.random() < 0.14 ? "#ffcd97" : "#454953";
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
    r = 49 + Math.random() * 106,
    h = 68 + Math.random() * 36;
  city.setMatrixAt(
    i,
    new T.Matrix4()
      .makeScale(5 + Math.random() * 10, h, 9)
      .setPosition(r * Math.sin(a), h / 2 - 92, r * Math.cos(a)),
  );
}
scene.add(city);
const roofs = outlines.map((_, i) => arena(i, texture, box));
const sets = outlines.map((_, i) => scenery(i, box, texture));
scene.add(...roofs, ...sets);
const skies = [
  ["#38485a", "#daab76", "#e9c390"],
  ["#131c30", "#576580", "#a88d86"],
  ["#454842", "#bb8a55", "#edb570"],
  ["#27373d", "#788b90", "#c2c3b4"],
].map(([high, mid, low]) => {
  let t = texture(1024, 512, (c) => {
    let grad = c.createLinearGradient(0, 0, 0, 284);
    grad.addColorStop(0, high);
    grad.addColorStop(0.71, mid);
    grad.addColorStop(0.92, low);
    grad.addColorStop(1, mid);
    c.fillStyle = grad;
    c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 280; i++) {
      c.fillStyle = "#322d2910";
      c.beginPath();
      c.ellipse(
        Math.random() * 1024,
        130 + Math.random() * 110,
        6 + Math.random() * 55,
        0.3 + Math.random() * 2,
        0,
        0,
        7,
      );
      c.fill();
    }
    c.fillStyle = "#fff4c9";
    c.beginPath();
    c.arc(206, 229, 9, 0, 7);
    c.fill();
  });
  t.mapping = T.EquirectangularReflectionMapping;
  return t;
});
const haze = [0xd6ac7d, 0x645d72, 0xd39861, 0x9eaeb0];
let yaw = 0,
  tracked = -1;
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
  glass = 0x273148,
  silver = 0xabb3bd;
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
  "#c64b23",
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
function car(id, color) {
  const lamps = [];
  const g = new T.Group(),
    body = new T.Group();
  g.add(body);
  scene.add(g);
  const wheels = [];
  const heavy = id >= 4,
    sport = id < 2,
    h = heavy ? 1.13 : sport ? 0.77 : 0.92,
    top = h + (heavy ? 0.73 : sport ? 0.48 : 0.57);
  // Lofts use paired cross sections along the length of the car.
  function shell(rows, c) {
    const points = [],
      indices = [];
    rows.forEach(([z, w, y, b], i) => {
      points.push(-w, b, z, w, b, z, w, y, z, -w, y, z);
      let k = i * 4;
      if (i)
        for (let j = 0; j < 4; j++) {
          let a = k + j,
            b = k + ((j + 1) % 4);
          indices.push(a - 4, b - 4, b, b, a, a - 4);
        }
    });
    let e = points.length / 3 - 4;
    indices.push(0, 2, 1, 0, 3, 2, e, e + 1, e + 2, e, e + 2, e + 3);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    body.add(panel(geo, c));
    geo.dispose();
  }
  shell(
    [
      [-2, 0.94, h, 0.3],
      [-1.6, 1.04, h + 0.05, 0.24],
      [0.85, 1.04, h, 0.24],
      [2.12, 0.96, h - (sport ? 0.16 : 0.04), 0.32],
    ],
    color,
  );
  let back = id % 2 ? -1.42 : -0.94;
  shell(
    [
      [back - 0.4, 0.89, h + 0.04, h - 0.06],
      [back, 0.81, top, h - 0.05],
      [0.32, 0.81, top, h - 0.05],
      [heavy ? 0.73 : 1.04, 0.91, h, h - 0.05],
    ],
    glass,
  );
  box(body, color, 0, top, (back + 0.32) / 2, 1.68, 0.065, 0.37 - back);
  box(body, dark, 0, 0.26, 0, 2.06, 0.16, 4.24);
  box(body, dark, 0, 0.43, 2.12, 1.83, 0.24, 0.055);
  box(body, dark, 0, 0.51, -2.015, 1.94, 0.26, 0.055);
  box(body, 0xd8cfb2, 0, 0.49, -2.066, 0.41, 0.17, 0.025);
  for (let n = -2; n <= 2; n++)
    box(body, dark, n * 0.064, 0.49, -2.083, 0.038, 0.08, 0.008);
  for (let j = 0; j < 4; j++)
    box(body, 0x252627, 0, h + 0.052, -1.47 - j * 0.085, 0.92, 0.026, 0.046);
  for (let s of [-1, 1]) {
    box(body, silver, s * 0.72, 0.265, -2.12, 0.24, 0.125, 0.23);
    box(body, dark, s * 0.72, 0.265, -2.24, 0.185, 0.085, 0.016);
    box(body, dark, s * 0.99, 0.28, 0.05, 0.13, 0.16, 3.98);
    box(
      body,
      color,
      s * 0.825,
      h + (top - h) * 0.51,
      0.64,
      0.072,
      0.077,
      0.92,
    ).rotation.x = 0.64;

    box(body, color, s * 0.854, (h + top) / 2, -0.49, 0.08, top - h, 0.085);
    box(body, dark, s * 1.03, h + 0.016, 0.52, 0.28, 0.11, 0.17);
    box(
      body,
      0xfff9cd,
      s * 0.68,
      h - (sport ? 0.21 : 0.12),
      2.16,
      0.5,
      0.096,
      0.06,
    );
    for (let n = 0; n < 3; n++)
      lamps.push(
        box(
          body,
          unlit,
          s * (0.48 + n * 0.187),
          0.55,
          -2.06,
          0.165,
          0.135,
          0.06,
        ),
      );
    box(body, dark, s * 1.044, 0.38, 0, 0.05, 0.22, 1.64);
    if (id % 2 || sport) {
      box(body, dark, s * 0.69, h + 0.14, -1.78, 0.07, 0.29, 0.1);
      box(body, dark, s * 0.5, h + 0.13, 1.29, 0.21, 0.03, 0.43).rotation.x =
        0.1;
    }
    for (let z of [-1.32, 1.34]) {
      const wheel = new T.Group();
      wheel.position.set(s * 0.96, 0.415, z);
      g.add(wheel);
      wheels.push(wheel);
      mesh(wheel, tire, 0x101018, 0, 0, 0).rotation.z = Math.PI / 2;
      mesh(wheel, hub, 0x373746, s * 0.01, 0, 0).rotation.z = Math.PI / 2;
      for (let k = 0; k < 5; k++)
        box(wheel, silver, s * 0.19, 0, 0, 0.025, 0.048, 0.52).rotation.x =
          k * 0.628;
      box(wheel, dark, s * 0.21, 0, 0, 0.04, 0.14, 0.14);
    }
  }
  if (id % 2 || sport) box(body, dark, 0, h + 0.29, -1.78, 2.13, 0.08, 0.32);
  mesh(g, new T.PlaneGeometry(3.55, 5.95), shadow, 0, 0.02, 0).rotation.x =
    -Math.PI / 2;
  return { g, body, id, color, wheels, lamps };
}
const cars = [];
let last = 0;
export function repair() {
  clearBits();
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
  look = 0,
) {
  const w = innerWidth,
    h = innerHeight,
    mobile = w < 760,
    play = !!state;
  const scale = Math.min(1, 1080 / w, 800 / h);
  if (
    renderer.domElement.width !== Math.floor(w * scale) ||
    renderer.domElement.height !== Math.floor(h * scale)
  ) {
    renderer.setPixelRatio(scale);
    renderer.setSize(w, h);
  }
  camera.clearViewOffset();
  camera.aspect = w / h;
  let dt = Math.min(0.09, (performance.now() - last) / 1000);
  if (play) {
    const k = follow * 16,
      a = state[k + 2],
      x = state[k],
      z = state[k + 1];
    const speed = Math.hypot(state[k + 3], state[k + 4]);
    if (tracked !== follow) {
      yaw = a;
      tracked = follow;
    }
    yaw +=
      Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) *
      (1 - Math.exp(-dt * 6.4));
    const turn = yaw + look,
      distance = (far ? 9.8 : 6.7) + speed * 0.044 + (mobile ? 1.6 : 0);
    camera.fov = (mobile ? 69 : 57) + speed * 0.26;
    camera.position.set(
      x - distance * Math.sin(turn),
      far ? 4.7 : 2.86,
      z - distance * Math.cos(turn),
    );
    camera.lookAt(
      x + 3.7 * Math.sin(turn),
      far ? 0.8 : 1.04,
      z + 3.7 * Math.cos(turn),
    );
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
  scene.background = skies[map];
  scene.fog.color.setHex(haze[map]);
  scene.fog.density = map === 3 ? 0.017 : 0.011;
  sun.intensity = [2.15, 1.08, 2.4, 1.45][map];
  city.position.y = [0, 5, -11, -7][map];
  roofs.forEach((g, i) => {
    g.visible = sets[i].visible = i === map;
    g.scale.set(r, 1, r);
  });
  marks.visible = play && r >= radii[map];
  cars.forEach((c) => (c.g.visible = false));
  players.forEach(({ car: id, slot }, i) => {
    let c = cars[i],
      color = colors[slot];
    if (!c || c.id !== id || c.color !== color) {
      if (c) {
        scene.remove(c.g);
        for (let m of c.body.children)
          if (m.geometry !== unit) m.geometry.dispose();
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
    let fall = out ? Math.max(0, -g.position.y) + dt * 12 : 0;
    const vx = state[k + 3],
      vz = state[k + 4],
      v = vx * Math.sin(a) + vz * Math.cos(a),
      side = vx * Math.cos(a) - vz * Math.sin(a);
    const key = state[k + 10],
      steer = ((key >> 2) & 1) - ((key >> 3) & 1);
    const brake = !!(key & 16) || v * ((key & 1) - ((key >> 1) & 1)) < -0.4;
    const turnRate =
      Math.atan2(Math.sin(a - (c.angle ?? a)), Math.cos(a - (c.angle ?? a))) /
      Math.max(0.016, dt);
    c.angle = a;
    const spring = 1 - Math.exp(-dt * 8);
    body.rotation.z +=
      (T.MathUtils.clamp(turnRate * v * 0.006, -0.13, 0.13) - body.rotation.z) *
      spring;
    body.rotation.x +=
      (T.MathUtils.clamp(((c.speed ?? 0) - v) * 0.075, -0.07, 0.095) -
        body.rotation.x) *
      spring;
    c.speed = v;
    for (let w of c.wheels) {
      if (w.position.z > 0)
        w.rotation.y += (steer * 0.38 - w.rotation.y) * spring;
      w.rotation.x += (v * dt) / 0.405;
    }
    for (let lamp of c.lamps) lamp.material = brake ? lit : unlit;
    if (!out)
      skid(c, x, z, a, Math.abs(side) > 3 || (brake && Math.abs(v) > 4));

    g.position.set(x, -fall, z);
    g.rotation.set(fall * 0.13, a, fall * 0.09);
    for (let j = 0; j < hits.length; j += 4)
      if (hits[j] === i) dent(c, hits[j + 1], hits[j + 2], hits[j + 3]);
    let p = new T.Vector3(x, 2, z).project(camera),
      tag = labels[i];
    tag.style.left = (1 + p.x) * 50 + "%";
    tag.style.top = (1 - p.y) * 50 + "%";
    tag.hidden = !!out || p.z > 1 || p.z < -1 || i === follow;
  });
  let now = performance.now();
  particles(scene, Math.min(0.08, (now - last) / 1000));
  last = now;
  renderer.render(scene, camera);
}
