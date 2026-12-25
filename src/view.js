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
scene.add(new T.HemisphereLight(0xfff6fa, 0xb6aacb, 1.95));
const sun = new T.DirectionalLight(0xffe6bd, 2.4);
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
  c.fillStyle = "#353653";
  c.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 128; i += 8)
    for (let j = 0; j < 512; j += 10) {
      c.fillStyle = Math.random() < 0.14 ? "#ffcd97" : "#555372";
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
    r = 38 + Math.random() * 106,
    h = 72 + Math.random() * 23;
  city.setMatrixAt(
    i,
    new T.Matrix4()
      .makeScale(5 + Math.random() * 10, h, 9)
      .setPosition(r * Math.sin(a), h / 2 - 92, r * Math.cos(a)),
  );
}
scene.add(city);
function surface(round) {
  return new T.MeshStandardMaterial({
    map: texture(2048, 2048, (c) => {
      c.fillStyle = "#494857";
      c.fillRect(0, 0, 2048, 2048);
      for (let i = 0; i < 360000; i++) {
        c.fillStyle = Math.random() < 0.5 ? "#ffffff10" : "#00000018";
        c.fillRect(Math.random() * 2048, Math.random() * 2048, 3, 3);
      }
      c.translate(1024, 1024);
      for (let i = -1024; i < 1024; i += 128) {
        c.fillStyle = "#24213466";
        c.fillRect(i, -1024, 2, 2048);
        c.fillRect(-1024, i, 2048, 2);
      }
      function line(r, color, w, circle = round) {
        c.strokeStyle = color;
        c.lineWidth = w;
        c.beginPath();
        if (circle) c.arc(0, 0, r, 0, 7);
        else c.rect(-r, -r, r * 2, r * 2);
        c.stroke();
      }
      line(995, "#ff5424", 58);
      c.setLineDash([45, 32]);
      line(995, "#242333", 58);
      c.setLineDash([]);
      line(950, "#ffddac", 6);
      line(395, "#fcd39c", 7, true);
      line(420, "#fff2dc", 3, true);
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.fillStyle = "#efe6d5aa";
        c.fillRect(-3, 425, 6, 520);
        for (let j = 0; j < 3; j++) {
          c.beginPath();
          c.moveTo(-90, 680 + j * 56);
          c.lineTo(0, 636 + j * 56);
          c.lineTo(90, 680 + j * 56);
          c.lineWidth = 19;
          c.strokeStyle = "#ffae45";
          c.stroke();
        }
      }
    }),
  });
}
const roofs = [false, true].map((round) => {
  let g = new T.Group();
  scene.add(g);
  let slab = mesh(
    g,
    round ? new T.CylinderGeometry(1, 1, 1, 96) : unit,
    0x353048,
    0,
    -1.5,
    0,
  );
  slab.scale.set(2, 3, 2);
  if (round) slab.scale.set(1, 3, 1);
  mesh(
    g,
    round ? new T.CircleGeometry(1, 96) : new T.PlaneGeometry(2, 2),
    surface(round),
    0,
    0.005,
    0,
  ).rotation.x = -Math.PI / 2;
  return g;
});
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
  "#ff5420",
  "#38dafa",
  "#c1fb45",
  "#eb61bc",
  "#996cff",
  "#ffca46",
  "#48eead",
  "#f1f3ff",
];
function car(id, color) {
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
  for (let s of [-1, 1]) {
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
    box(body, 0xff1630, s * 0.65, 0.58, -2.06, 0.57, 0.11, 0.06);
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
  return { g, body, id, color, wheels };
}
const cars = [];
let last = 0;
export function repair() {
  clearBits();
  for (let c of cars) c.id = -1;
}
export function render(players, state, map, r, labels, hits = [], follow = -1) {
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
  if (play && follow >= 0) {
    let k = follow * 16,
      a = state[k + 2],
      x = state[k],
      z = state[k + 1];
    camera.fov = 65;
    camera.position.set(x - 8 * Math.sin(a), 4.6, z - 8 * Math.cos(a));
    camera.lookAt(x + 2 * Math.sin(a), 0.6, z + 2 * Math.cos(a));
  } else if (play) {
    camera.fov = 46;
    let y = Math.max(r * 1.26, (r * 1.44) / camera.aspect) / 0.4245;
    camera.position.set(0, y, y * 0.46);
    camera.lookAt(0, 0, 0);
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
  city.visible = !play || follow >= 0 || w / h > 0.65;
  scene.fog.density = play && follow < 0 ? 0.003 : 0.013;
  roofs.forEach((g, i) => {
    g.visible = i === +(map === 1);
    g.scale.set(r, 1, map === 2 ? r * 0.62 : r);
  });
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
    let fall = out ? Math.max(0, -g.position.y) + 0.19 : 0;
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
