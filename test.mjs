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
d.set(car(0, 0));
d[10] = 1;
w.step(1, 0, 19);
let normal = d[4];
d.set(car(0, 0));
d[10] = 1;
d.fill(1, 12, 16);
w.step(1, 0, 19);
assert.ok(Math.abs(d[4] / normal - 0.68) < 1e-6);
d.set(car(0, 0));
d[10] = 5;
d[4] = 10;
w.step(1, 0, 19);
const healthyTurn = d[2];
d.set(car(0, 0));
d[10] = 5;
d[4] = 10;
d.fill(1, 12, 16);
w.step(1, 0, 19);
assert.ok(Math.abs(d[2] / healthyTurn - 0.62) < 1e-6);
