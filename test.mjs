import { mapRotation, arrowRotation, banksFor } from "./src/radar.js";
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
  const outside = +!w.onDeck(map, 19, x, z);
  assert.equal(outside, out);
}
d.set(car(0, -2));
d.set(car(0, 2, 2, 1.5), 16);
d[4] = 18;
d[20] = -18;
w.step(2, 0, 19);
assert.equal(w.size(), 10);
assert.ok(new Float64Array(w.memory.buffer, w.impacts(), 10)[2] > 1.9);
assert.ok(d[12] > d[29] && d[29] > 0);
assert.ok(Math.abs(d[4] - 18) > Math.abs(d[20] + 18));
w.resetMotion();
d.set(car(0, 0));
d[10] = 1;
w.step(1, 0, 19);
let normal = d[4];
w.resetMotion();
d.set(car(0, 0));
d[10] = 1;
d.fill(1, 12, 16);
w.step(1, 0, 19);
assert.ok(Math.abs((d[4] + 0.46 / 120) / (normal + 0.46 / 120) - 0.68) < 0.001);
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
for (let map = 0; map < radii.length; map++)
  for (let x = -21; x <= 21; x++)
    for (let z = -21; z <= 21; z++) {
      w.resetMotion();
      d.set(car(x, z));
      const outside = +!w.onDeck(map, 19, x, z);
      assert.equal(outside, +(edge(map, x / 19, z / 19) > 1));
    }
const attitude = new Float64Array(w.memory.buffer, w.attitudeBuffer(), 64);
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
// Even a light bump loads the outer springs, without lifting the chassis.
assert.ok(ram(4).angle < 0.02);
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
    assert.ok(Math.abs(hit.rest) < 0.007);
  }
}
// The far sill can catch the striking car during a roll.
assert.ok(ram(26).angle > 0.5);
const tipped = ram(28),
  rollover = ram(30);
assert.ok(tipped.angle > 1.5 && rollover.angle > 3);
assert.equal(tipped.rest, 0);
assert.equal(rollover.rest, 0);

// Same overhang, two outcomes. Rear tire traction can save the car.
function setup(x, z, speed, key) {
  w.resetMotion();
  d.set(car(x, z, 1.22));
  d.set([26, 17, 2.38, 0.84], 6); // Viper GT
  d[4] = speed;
  d[10] = key;
}
function advance(ticks) {
  for (let i = 0; i < ticks; i++) w.step(1, 0, 25);
}
setup(0, 24.5, 0, 2);
advance(20);
assert.ok(attitude[6] > 0.05 && !d[11]);
advance(60);
assert.ok(d[1] < 23.5 && !d[11]);
advance(20);
assert.ok(d[1] < 22 && Math.abs(attitude[6]) < 0.05 && !d[11]);
setup(0, 24.5, 0, 0);
advance(105);
assert.ok(attitude[2] < -1 && !d[11]);
advance(75);
assert.ok(d[11] && attitude[2] < -13);
setup(24, 24, 0, 2);
advance(20);
assert.ok(Math.abs(attitude[0]) > 0.01 && attitude[6] > 0.01);
advance(60);
assert.ok(!d[11] && d[1] < 21);
setup(8, -6, 14, 0);
advance(60);
assert.ok(attitude[2] > 1.25);
advance(65);
assert.ok(Math.abs(attitude[2]) < 0.05 && !d[11]);
for (const [map, r] of [25, 22, 32, 28, 30, 31, 32].entries()) {
  const x = w.bankX(map, r),
    z = w.bankZ(map, r);
  assert.equal(w.surface(map, r, x, z), 1.2);
  assert.equal(w.surface(map, r, -x, -z), 1.2);
  assert.equal(w.surface(map, 9, 0, 0), 0);
}

import { Orbit } from "./src/orbit.js";
import { obstacles, resetDrops, updateDrops } from "./src/pickups.js";
import { radii, spawn, outlines } from "./src/arenas.js";
const orbit = new Orbit();
function move(x, y, speed = 12, frames = 60) {
  for (let f = 0; f < frames; f++) orbit.step(0, 0, speed, x, y, 1 / 60);
}
move(0.07, 0.07);
assert.equal(orbit.yaw, 0);
move(0.65, 0.5, 12, 24);
assert.ok(orbit.yaw < -0.2 && orbit.pitch > 0.1);
move(0, 0, 12, 30);
const held = orbit.yaw;
move(0, 0, 0, 100);
assert.ok(Math.abs(orbit.yaw - held) < 0.001);
move(0, 0, 12, 100);
assert.ok(Math.abs(orbit.yaw) < 0.01 && Math.abs(orbit.pitch) < 0.01);
let seed = 1234;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const effects = new Int32Array(w.memory.buffer, w.effectBuffer(), 8);
const blocks = new Float64Array(w.memory.buffer, w.barrierBuffer(), 12);
for (let map = 0; map < radii.length; map++) {
  const r = radii[map];
  for (let n = 2; n <= 8; n++)
    for (let i = 0; i < n; i++) {
      const [x, z] = spawn(map, n, i);
      const heading = Math.atan2(-x, -z);
      for (const side of [-1.02, 1.02])
        for (const end of [-1.33, 1.33]) {
          assert.equal(
            w.surface(
              map,
              r,
              x + side * Math.cos(heading) + end * Math.sin(heading),
              z - side * Math.sin(heading) + end * Math.cos(heading),
            ),
            0,
          );
        }
      for (let b of obstacles(map, r))
        assert.ok(Math.hypot(x - b.x, z - b.z) > b.size + 2.2);
    }
  setup(0, 0, 0, 0);
  const m = { tick: 0, r, players: [{}] },
    cfg = { map, frequency: 0, types: [false, true, false], duration: 4 };
  resetDrops(m, cfg);
  updateDrops(m, cfg, d, attitude, w, random);
  assert.equal(m.drops.length, 0);
  cfg.frequency = 8;
  updateDrops(m, cfg, d, attitude, w, random);
  assert.equal(m.drops.length, 2);
  const item = m.drops[0];
  assert.equal(item.type, 2);
  d[0] = item.x;
  d[1] = item.z;
  m.tick++;
  updateDrops(m, cfg, d, attitude, w, random);
  assert.equal(m.players[0].power, 2);
  assert.equal(m.drops.length, 1);
  m.tick = 241;
  updateDrops(m, cfg, d, attitude, w, random);
  assert.equal(m.players[0].power, 0);
}
function drive(power) {
  setup(0, 0, 12, 1);
  effects[0] = power;
  d[3] = 9;
  advance(15);
  return [d[4], d[3]];
}
assert.ok(drive(1)[0] > drive(0)[0]);
assert.ok(drive(3)[1] < drive(0)[1]);
function barrier(power) {
  setup(0, 0, 16, 0);
  effects[0] = power;
  blocks.set([0, 4, 1.5]);
  advance(6);
  assert.ok(d[4] < 0);
  return d[12];
}
assert.ok(barrier(2) < barrier(0));

for (const camera of [0, 0.38, Math.PI / 2, -1.7, Math.PI])
  for (const yaw of [0, Math.PI / 2, -0.8, Math.PI, 4.7]) {
    const angle = mapRotation(camera) + arrowRotation(yaw);
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    assert.ok(
      Math.abs(
        Math.sin(angle) - (-dx * Math.cos(camera) + dz * Math.sin(camera)),
      ) < 1e-8,
    );
    assert.ok(
      Math.abs(
        -Math.cos(angle) - (-dx * Math.sin(camera) - dz * Math.cos(camera)),
      ) < 1e-8,
    );
  }
radii.forEach((r, map) => {
  const banks = banksFor(w, map, r);
  assert.equal(banks.length, 4);
  for (const { x, z } of banks) assert.equal(w.surface(map, r, x, z), 1.2);
});

// Stationary roof, side and nose landings must not manufacture drive.
for (const [roll, pitch] of [
  [Math.PI, 0],
  [1.57, 0],
  [0, Math.PI],
  [0, -1.57],
  [2.5, 0.6],
  [0.2, 2.4],
  [2.9, 2.8],
]) {
  for (const key of [0, 4, 8]) {
    setup(0, 0, 0, key);
    attitude[0] = roll;
    attitude[6] = pitch;
    attitude[2] = 2;
    attitude[3] = -7;
    advance(key ? 180 : 300);
    assert.ok(Math.hypot(attitude[0], attitude[6], attitude[2]) < 0.01);
    assert.equal(Math.hypot(d[0], d[1]), 0);
  }
}

// A roof landing should be stable until the player chooses a recovery side.
for (const key of [0, 4, 8]) {
  setup(0, 0, 0, key);
  attitude[0] = Math.PI;
  advance(40);
  if (!key) assert.ok(Math.abs(attitude[0]) > 3);
  else assert.ok(Math.abs(attitude[0]) < 2.8);
}

// A square push should stay straight. Moving the impact point to opposite
// sides of a bumper should reverse the yaw and the dent location.
function bumper(offset) {
  w.resetMotion();
  d.set(car(offset, -4.25));
  d.set(car(0, 0), 16);
  d[4] = 13;
  w.step(2, 0, 500);
  const contact = new Float64Array(w.memory.buffer, w.impacts(), 10);
  assert.ok(w.size() >= 10 && contact[7] < -1.95);
  const x = contact[6];
  assert.ok(Math.abs(d[4] + d[20] - 13) < 0.06);
  for (let i = 0; i < 6; i++) w.step(2, 0, 500);
  return [d[18], x];
}
assert.deepEqual(bumper(0), [0, 0]);
const leftHit = bumper(0.9),
  rightHit = bumper(-0.9);
assert.ok(leftHit[1] > 0.4 && rightHit[1] < -0.4);
assert.ok(
  Math.abs(leftHit[0]) > 0.01 && Math.abs(leftHit[0] + rightHit[0]) < 0.00001,
);
setup(0, 0, 0, 5);
attitude[2] = 3;
advance(18);
assert.equal(Math.hypot(d[3], d[4]), 0);
assert.equal(d[2], 0);
setup(0, 0, 15, 4);
advance(20);
assert.ok(w.lean(0) > 0.01 && w.steering(0) > 0.1);
d[10] = 0;
advance(32);
assert.ok(Math.abs(w.steering(0)) < 0.001);
setup(0, 0, 16, 2);
advance(15);
assert.ok(w.dive(0) > 0.02);

// Sustained bumper pressure in a crowded scrum must stay bounded.
function scrum() {
  w.resetMotion();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    d.set(car(-5 * Math.sin(a), -5 * Math.cos(a), 1.22 + i * 0.12), i * 16);
    d[i * 16 + 2] = a;
    d[i * 16 + 10] = 1;
  }
  for (let frame = 0; frame < 600; frame++) {
    w.step(8, 0, 500);
    assert.ok(w.size() <= 1024);
    for (let i = 0; i < 128; i += 16) {
      assert.ok(Math.hypot(d[i + 3], d[i + 4]) < 42);
      assert.ok(Math.abs(attitude[i / 2 + 2]) < 3);
    }
  }
  return [...d, ...attitude];
}
assert.deepEqual(scrum(), scrum());

// Drop a car onto another, in either iteration order. A centered landing
// compresses the lower suspension without ejecting either vehicle sideways.
function dropOnRoof(upper, offset = 0, roll = 0, mass = 1.22) {
  w.resetMotion();
  d.set(car(0, 0, mass));
  d.set(car(0, 0, mass), 16);
  d[16 * upper] = offset;
  attitude[8 * upper] = roll;
  attitude[8 * upper + 2] = 3.5;
  attitude[8 * upper + 3] = -6;
}
function pairTicks(n) {
  for (let f = 0; f < n; f++) w.step(2, 0, 25);
}
for (const top of [0, 1]) {
  for (const [mass, roof] of [
    [1.22, 1.37],
    [1.34, 1.46],
    [1.58, 1.55],
    [1.69, 1.64],
    [2.12, 2.04],
    [1.96, 1.9],
  ]) {
    dropOnRoof(top, 0, 0, mass);
    const k = top * 8,
      b = 8 - k;
    let hit = false;
    for (let f = 0; f < 120; f++) {
      pairTicks(1);
      if (w.size()) {
        const contact = new Float64Array(w.memory.buffer, w.impacts(), 10);
        assert.ok(contact[4 + 5 * (1 - top)] > roof - 0.12);
        hit = true;
      }
      assert.ok(attitude[k + 2] - attitude[b + 2] > roof - 0.025);
    }
    assert.ok(hit && Math.abs(attitude[k + 3]) < 0.03);
    assert.ok(Math.hypot(d[0] - d[16], d[1] - d[17]) < 0.02);
    d[16 * top + 10] = 1;
    pairTicks(100);
    assert.ok(Math.abs(d[1] - d[17]) > 4.3);
  }
}
dropOnRoof(1, 1.25);
pairTicks(40);
assert.ok(Math.abs(attitude[8]) > 0.5 && d[16] - d[0] > 1.4);
dropOnRoof(1, 0, Math.PI / 2);
pairTicks(20);
assert.ok(attitude[10] - attitude[2] > 1.55);
// A clean overflight has no contact.
dropOnRoof(1);
attitude[11] = 0;
d[17] = -5;
d[20] = 24;
pairTicks(26);
assert.ok(d[17] > 5 && d[4] === 0 && attitude[10] > 2);
// Jump from a real bank, riding over the target without a horizontal ram.
w.resetMotion();
d.set(car(8, 13, 1.22));
d.set(car(8, -6, 1.22), 16);
d[20] = 18;
pairTicks(70);
assert.ok(attitude[2] < -0.005 && attitude[10] > 1.3);
assert.ok(d[20] > 13 && Math.abs(d[4]) < 2);
pairTicks(22);
assert.ok(d[17] - d[1] > 5 && attitude[10] < 0.5);

// The additional arena polygons must agree with the WASM fall boundary at
// full size and as the playable area contracts.
for (const map of [4, 5, 6]) {
  const shape = outlines[map];
  for (const radius of [radii[map], 17, 4]) {
    for (let j = 0; j < 600; j++) {
      const x = random() * 2.2 - 1.1,
        z = random() * 2.2 - 1.1;
      let inside = false;
      shape.forEach(([a, b], i) => {
        const [u, v] = shape[(i + 1) % shape.length];
        if (b > z !== v > z && x < a + ((u - a) * (z - b)) / (v - b))
          inside = !inside;
      });
      assert.equal(+inside, w.onDeck(map, radius, x * radius, z * radius));
    }
  }
  for (const post of obstacles(map, radii[map])) {
    assert.equal(w.surface(map, radii[map], post.x, post.z), 0);
  }
}

import { followDriver } from "./src/spectate.js";
const viewers = new Float64Array(64);
assert.equal(followDriver(viewers, 4, 0, -1, 1), 0);
viewers[11] = viewers[43] = 1;
assert.equal(followDriver(viewers, 4, 0, -1), 1);
assert.equal(followDriver(viewers, 4, 0, 1, 1), 3);
assert.equal(followDriver(viewers, 4, 0, 3, 1), 1);
assert.equal(followDriver(viewers, 4, 0, 1, -1), 3);
assert.equal(followDriver(viewers, 4, 0, 3), 3);
viewers[59] = 1;
assert.equal(followDriver(viewers, 4, 0, 3), 1);
viewers[27] = 1;
assert.equal(followDriver(viewers, 4, 0, 1), 0);
