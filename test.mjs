import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const {
  instance: { exports: w },
} = await WebAssembly.instantiate(readFileSync("public/physics.wasm"), {
  env: {
    abort() {
      throw Error();
    },
  },
});
const d = new Float64Array(w.memory.buffer, w.buffer(), 128);
function car(x, z, mass = 1, armor = 1) {
  return [x, z, 0, 0, 0, mass, 22, 15, 2, armor, 0, 0, 0, 0, 0, 0];
}
for (let [map, x, z, out] of [
  [0, 18, 18, 0],
  [0, 20, 0, 1],
  [1, 14, 14, 1],
  [2, 0, 12, 1],
]) {
  d.set(car(x, z));
  w.step(1, map, 19);
  assert.equal(d[11], out);
}
d.set(car(0, -2));
d.set(car(0, 2, 2, 1.5), 16);
d[4] = 18;
d[20] = -18;
w.step(2, 0, 19);
assert.equal(w.size(), 8);
assert.ok(new Float64Array(w.memory.buffer, w.impacts(), 8)[2] > 1.9);
assert.ok(d[12] > d[29] && d[29] > 0);
assert.ok(Math.abs(d[4] - 18) > Math.abs(d[20] + 18));
w.resetMotion();
d.set(car(0, 0));
d[10] = 1;
w.step(1, 0, 19);
let normal = d[4];
d.set(car(0, 0));
d[10] = 1;
d.fill(1, 12, 16);
w.step(1, 0, 19);
assert.ok(Math.abs((d[4] + 0.46 / 60) / (normal + 0.46 / 60) - 0.68) < 1e-6);
d.set(car(0, 0));
d[10] = 5;
w.resetMotion();
d[4] = 10;
w.step(1, 0, 19);
const healthyTurn = d[2];
d.set(car(0, 0));
d[10] = 5;
w.resetMotion();
d[4] = 10;
d.fill(1, 12, 16);
w.step(1, 0, 19);
assert.ok(Math.abs(d[2] / healthyTurn - 0.62) < 0.005);
function simulate(key, v = 12, frames = 45) {
  w.resetMotion();
  d.set(car(0, 0));
  d[4] = v;
  d[10] = key;
  for (let i = 0; i < frames; i++) w.step(1, 0, 500);
  return {
    yaw: d[2],
    speed: Math.hypot(d[3], d[4]),
    side: Math.abs(d[3] * Math.cos(d[2]) - d[4] * Math.sin(d[2])),
  };
}
assert.equal(simulate(4, 0).yaw, 0);
assert.ok(simulate(4, -8).yaw < 0);
assert.ok(simulate(2).speed < simulate(0).speed);
assert.ok(simulate(21).side > simulate(5).side + 2);
assert.ok(simulate(5 | (20 << 11)).yaw < simulate(5).yaw);
assert.ok(simulate(1 | (20 << 5)).speed < simulate(1).speed);
import { edge } from "./src/arenas.js";
for (let map = 0; map < 4; map++)
  for (let x = -21; x <= 21; x++)
    for (let z = -21; z <= 21; z++) {
      w.resetMotion();
      d.set(car(x, z));
      w.step(1, map, 19);
      assert.equal(d[11], +(edge(map, x / 19, z / 19) > 1));
    }
const attitude = new Float64Array(w.memory.buffer, w.attitudeBuffer(), 48);
simulate(3, 14, 100);
assert.ok(attitude[5] > 0.95 && Math.abs(d[4]) < 0.1);
d[10] = 1;
for (let i = 0; i < 30; i++) w.step(1, 0, 500);
assert.ok(attitude[5] === 0 && d[4] > 3);
function ram(speed, targetMass = 1, attackerMass = 1.8) {
  w.resetMotion();
  d.set(car(0, 0, targetMass));
  d.set(car(-3.1, 0.92, attackerMass), 16);
  d[18] = Math.PI / 2;
  // Include extreme closing speeds from secondary collisions.
  d[22] = 60;
  d[19] = speed;
  let angle = 0,
    height = 0;
  for (let i = 0; i < 420; i++) {
    w.step(2, 0, 500);
    angle = Math.max(angle, Math.abs(attitude[0]));
    height = Math.max(height, attitude[2]);
  }
  return { angle, height, rest: attitude[0] };
}
assert.equal(ram(4).angle, 0);
const shove = ram(19);
assert.ok(shove.angle > 0.1 && shove.angle < 0.3);
assert.ok(shove.height > 0.1 && shove.height < 0.3);
assert.equal(shove.rest, 0);
assert.ok(ram(19, 2.12).height < shove.height);
for (const [mass, maxSpeed] of [
  [1.22, 26],
  [1.34, 24],
  [1.58, 22],
  [1.69, 21],
  [2.12, 17],
  [1.96, 19],
]) {
  for (const target of [1.22, 1.34, 1.58, 1.69, 2.12, 1.96]) {
    const hit = ram(maxSpeed, target, mass);
    assert.ok(hit.angle < 0.55 && hit.height < 0.45);
    assert.equal(hit.rest, 0);
  }
}
const tipped = ram(26),
  rollover = ram(30);
assert.ok(tipped.angle > 1.5 && rollover.angle > 3);
assert.equal(tipped.rest, 0);
assert.equal(rollover.rest, 0);
