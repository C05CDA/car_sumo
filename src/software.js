// Lightweight painter's renderer for machines without WebGL2. Use the same
// camera and world units as the GPU renderer, including orbit and fall views.
import { Vector3, Matrix4, Euler } from "three";
import { outlines } from "./arenas.js";
import { banksFor } from "./radar.js";
import { powers, obstacles } from "./pickups.js";

const palettes = [
  ["#469cd2", "#ffdc9b", "#766e62"],
  ["#5ab1d9", "#fff1c8", "#506570"],
  ["#3c80b0", "#ffd093", "#856f58"],
  ["#5eafd2", "#f6d5aa", "#62676a"],
  ["#429ec5", "#ffb976", "#9e6643"],
  ["#4799ca", "#e0f6ff", "#617c8a"],
  ["#764d88", "#ffb064", "#526979"],
];
const V = (x, y, z) => new Vector3(x, y, z);
const rectangle = (x, y, z, w, d) => [
  V(x - w, y, z - d),
  V(x + w, y, z - d),
  V(x + w, y, z + d),
  V(x - w, y, z + d),
];
const plane = -0.15;

export function drawSoftware(
  canvas,
  camera,
  colors,
  players,
  state,
  map,
  r,
  labels,
  follow,
  pose,
  physics,
  drops,
) {
  const scale = Math.min(1, 1280 / innerWidth, 800 / innerHeight);
  const w = Math.round(innerWidth * scale),
    h = Math.round(innerHeight * scale);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  canvas.style.width = "100vw";
  canvas.style.height = "100vh";
  const c = canvas.getContext("2d"),
    view = camera.matrixWorldInverse,
    projection = camera.projectionMatrix;
  const faces = [];
  const project = (p) => {
    p.applyMatrix4(projection);
    return [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2];
  };
  // Clip edges at the near plane before perspective division. In particular,
  // the deck extends behind the chase camera on almost every frame.
  function path(points) {
    const vertices = points.map((p) => p.clone().applyMatrix4(view));
    c.beginPath();
    let prev = vertices.at(-1),
      visible = false;
    for (const p of vertices) {
      if (p.z < plane !== prev.z < plane) {
        const cross = prev.clone().lerp(p, (plane - prev.z) / (p.z - prev.z));
        c.lineTo(...project(cross));
        visible = true;
      }
      if (p.z < plane) {
        c.lineTo(...project(p.clone()));
        visible = true;
      }
      prev = p;
    }
    c.closePath();
    return visible;
  }
  function fill(points, color, stroke = null, width = 1) {
    if (!path(points)) return;
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function face(points, color) {
    const center = V(0, 0, 0);
    for (const p of points) center.add(p);
    faces.push({
      points,
      color,
      depth: center
        .divideScalar(points.length)
        .distanceToSquared(camera.position),
    });
  }
  function shell(bottom, top, color, lid = color) {
    face(bottom, "#141922");
    for (let j = 0; j < 4; j++) {
      const n = (j + 1) % 4;
      face([bottom[j], bottom[n], top[n], top[j]], color);
    }
    face(top, lid);
  }
  const [sky, haze, asphalt] = palettes[map];
  const gradient = c.createLinearGradient(0, 0, 0, h * 0.54);
  gradient.addColorStop(0, state ? sky : "#1a252b");
  gradient.addColorStop(0.64, state ? haze : "#464f50");
  gradient.addColorStop(1, state ? "#443d3c" : "#202629");
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  if (state) {
    for (let i = 0; i < 48; i++) {
      const angle = (i * Math.PI) / 24,
        x = 144 * Math.sin(angle),
        z = 144 * Math.cos(angle),
        peak = 6 + Math.sin(7 * i) * 13 + 11;
      const mount = map >= 4;
      fill(
        [
          V(x - 12, -36, z - 10),
          V(x - 12, peak, z - 10),
          V(x + (mount ? 1 : 12), peak, z + 10),
          V(x + 12, -36, z + 10),
        ],
        [
          "#806d6066",
          "#96888177",
          "#5b6d7466",
          "#7f736466",
          "#aa5634aa",
          "#55728aaa",
          "#694e6866",
        ][map],
      );
    }
    const deck = outlines[map].map(([x, z]) => V(x * r, 0, z * r));
    fill(deck, asphalt, "#ffbf3f", 5);
    c.save();
    c.clip();
    for (let j = -Math.floor(r / 6); j <= Math.floor(r / 6); j++) {
      const ink = j ? "#161a213b" : "#e6bb57",
        line = j ? 0.035 : 0.105;
      fill(rectangle(j * 6, 0.005, 0, line, r), ink);
      fill(rectangle(0, 0.005, j * 6, r, line), ink);
    }
    c.restore();
    for (const { x, z, scale, across } of banksFor(physics, map, r)) {
      if (!scale) continue;
      const bank = (u, v) =>
        V(
          x + scale * (across ? v : u),
          scale * (1.2 - Math.abs(v) * 0.2),
          z + scale * (across ? u : v),
        );
      for (const sign of [-1, 1]) {
        face(
          [bank(-4, sign * 6), bank(4, sign * 6), bank(4, 0), bank(-4, 0)],
          "#313a41",
        );
        for (const y of [2, 4])
          face(
            [
              bank(-2, sign * y),
              bank(0, sign * (y - 1)),
              bank(2, sign * y),
              bank(0, sign * (y - 0.55)),
            ],
            "#ffbf3f",
          );
      }
    }
    for (const { x, z, size: s } of obstacles(map, r)) {
      shell(
        rectangle(x, 0, z, s, s),
        rectangle(x, 1.1, z, s, s),
        "#171f25",
        "#efad40",
      );
    }
    for (const item of drops) {
      const p = powers[item.type - 1],
        { x, z } = item;
      shell(
        rectangle(x, 0.45, z, 0.7, 0.7),
        rectangle(x, 1.9, z, 0.7, 0.7),
        p.color,
        "#fff9d6",
      );
    }
  } else {
    for (let i = 0; i < 26; i++) {
      c.fillStyle = i === 17 ? "#d7942b" : "#0f14183d";
      c.fillRect(0, (i * h) / 48, w, h / 85);
    }
    c.fillStyle = "#ffba40";
    c.font = "italic 900 " + Math.round(h * 0.042) + "px Arial";
    c.textAlign = "center";
    c.fillText(
      "WESTPORT   /   07",
      w * (w < 760 ? 0.5 : 0.34),
      h * (w < 760 ? 0.16 : 0.26),
    );
  }
  players.forEach(({ car, slot, power, name }, i) => {
    const j = i * 16,
      k = i * 8,
      x = state?.[j] || 0,
      z = state?.[j + 1] || 0,
      lift = state ? pose[k + 2] : 0;
    if (state) {
      const p = V(x, lift + 2.3, z).project(camera),
        tag = labels[i];
      tag.hidden = i === follow || !!state[j + 11] || Math.abs(p.z) > 1;
      tag.style.left = (p.x + 1) * 50 + "%";
      tag.style.top = (1 - p.y) * 50 + "%";
      tag.textContent = name + (power ? " • " + powers[power - 1].name : "");
      if (state[j + 11]) return;
    }
    const top = [1.31, 1.4, 1.49, 1.58, 1.98, 1.84][car],
      center = (top + 0.06) / 2;
    const body = new Matrix4().makeRotationFromEuler(
      new Euler(
        state ? pose[k + 6] : 0,
        state?.[j + 2] || 0,
        state ? pose[k] : 0,
        "YXZ",
      ),
    );
    const point = (u, y, v) =>
      V(u, y - center, v)
        .applyMatrix4(body)
        .add(V(x, lift + center, z));
    const rect = (y, v, width, length) => [
      point(-width, y, v - length),
      point(width, y, v - length),
      point(width, y, v + length),
      point(-width, y, v + length),
    ];
    const paint = colors[slot],
      belt = car >= 4 ? 1.12 : 0.9;
    const floor = state ? physics.surface(map, r, x, z) : 0;
    if (floor >= 0) fill(rectangle(x, floor, z, 1.16, 2.2), "#10172288");
    shell(rect(0.22, 0, 0.98, 2.1), rect(belt, 0, 1.04, 2.06), paint);
    const back = car === 4 ? -1.65 : car === 5 ? -0.6 : -0.95;
    shell(
      rect(belt, -0.28, 0.92, car === 5 ? 1 : 1.35),
      rect(top, (back + 0.22) / 2, 0.72, (0.22 - back) / 2),
      "#1c323e",
      paint,
    );
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const wheel = (radius, dx) =>
          Array.from({ length: 12 }, (_, i) =>
            point(
              dx * side,
              0.405 + radius * Math.cos((i * Math.PI) / 6),
              end * 1.34 + radius * Math.sin((i * Math.PI) / 6),
            ),
          );
        face(wheel(0.41, 1.06), "#101317");
        face(wheel(0.24, 1.08), "#90989c");
        const panel = (a, b, y, t) => [
          point(a * side, y, end * 2.14),
          point(b * side, y, end * 2.14),
          point(b * side, t, end * 2.14),
          point(a * side, t, end * 2.14),
        ];
        face(panel(0.41, 0.89, 0.53, 0.73), end > 0 ? "#fff1c9" : "#ff3427");
        face(panel(0, 0.95, 0.24, 0.34), "#151a22");
        face(panel(0, 0.2, 0.44, 0.58), "#fff5ce");
      }
    }
  });
  faces.sort((a, b) => b.depth - a.depth);
  for (const f of faces) fill(f.points, f.color, "#0002");
  if (state)
    for (const d of drops) {
      const p = V(d.x, 2.4, d.z).project(camera);
      if (Math.abs(p.z) > 1) continue;
      c.font = "bold 13px Arial";
      c.textAlign = "center";
      c.fillStyle = "#fff";
      c.fillText(
        powers[d.type - 1].name,
        ((1 + p.x) * w) / 2,
        ((1 - p.y) * h) / 2,
      );
    }
}
