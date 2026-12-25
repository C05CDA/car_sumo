// Fixed 60 Hz. Two overlapping discs approximate each chassis.
// x,z,heading,vx,vz,mass,speed,thrust,turn,armor,input,out,front,rear,left,right
const data = new StaticArray<f64>(128);
export function buffer(): usize {
  return changetype<usize>(data);
}
// Per-step contact stream: chassis, local x/z, intensity after armor
const contacts = new StaticArray<f64>(1024);
let count: i32 = 0;
export function impacts(): usize {
  return changetype<usize>(contacts);
}
export function size(): i32 {
  return count;
}
function dent(i: i32, x: f64, z: f64, force: f64, end: i32): void {
  let a = data[i + 2],
    f = x * Math.sin(a) + z * Math.cos(a);
  let side = x * Math.cos(a) - z * Math.sin(a);
  contacts[count++] = i / 16;
  contacts[count++] = side * 1.1;
  contacts[count++] = 0.92 * end + 1.1 * f;
  contacts[count++] = force / data[i + 9];
  let k =
    i +
    (Math.abs(f) > 0.68
      ? f > 0
        ? 12
        : 13
      : x * Math.cos(a) - z * Math.sin(a) > 0
        ? 15
        : 14);
  data[k] = Math.min(1, data[k] + (force / data[i + 9]) * 0.022);
}
export function step(n: i32, map: i32, r: f64): void {
  count = 0;
  let d = data;
  for (let i = 0; i < n * 16; i += 16) {
    if (d[i + 11]) continue;
    let a = d[i + 2],
      x = Math.sin(a),
      z = Math.cos(a),
      v = d[i + 3] * x + d[i + 4] * z,
      l = d[i + 3] * z - d[i + 4] * x;
    let key = i32(d[i + 10]),
      gas = f64(key & 1) - f64((key >> 1) & 1);
    let steer = f64((key >> 2) & 1) - f64((key >> 3) & 1);
    let damage = Math.min(
      1,
      (d[i + 12] + d[i + 13] + d[i + 14] + d[i + 15]) * 0.5,
    );
    v =
      v * (gas != 0 ? 0.992 : 0.974) +
      (gas *
        d[i + 7] *
        (1 - 0.32 * damage * damage) *
        (gas * v < 0 ? 1.8 : 1)) /
        60;
    v = Math.max(-d[i + 6] * 0.7, Math.min(v, d[i + 6]));
    d[i + 2] +=
      (steer *
        (1 - 0.38 * damage * damage) *
        d[i + 8] *
        Math.min(1, 0.17 + Math.abs(v) / 4) *
        (v < -0.3 ? -1 : 1)) /
      60;
    l *= 0.93;
    d[i + 3] = x * v + z * l;
    d[i + 4] = z * v - x * l;
    d[i] += d[i + 3] / 60;
    d[i + 1] += d[i + 4] / 60;
  }
  for (let i = 0; i < n * 16; i += 16)
    for (let j = i + 16; j < n * 16; j += 16) {
      if (d[i + 11] || d[j + 11]) continue;
      for (let p = -1; p <= 1; p += 2)
        for (let q = -1; q <= 1; q += 2) {
          let x =
            d[j] -
            d[i] +
            0.92 * (q * Math.sin(d[j + 2]) - p * Math.sin(d[i + 2]));
          let z =
            d[j + 1] -
            d[i + 1] +
            0.92 * (q * Math.cos(d[j + 2]) - p * Math.cos(d[i + 2]));
          let len = Math.sqrt(x * x + z * z);
          if (len >= 2.26) continue;
          if (len < 0.0001) {
            x = 1;
            z = 0;
          } else {
            x /= len;
            z /= len;
          }
          let s = d[j + 5] / (d[i + 5] + d[j + 5]),
            over = 2.26 - len;
          let hit = Math.max(
            0,
            (d[i + 3] - d[j + 3]) * x + (d[i + 4] - d[j + 4]) * z,
          );
          if (hit > 2) {
            dent(i, x, z, hit * s, p);
            dent(j, -x, -z, hit * (1 - s), q);
          }
          for (let k = 0; k < 2; k++) {
            let axis = k == 0 ? x : z;
            d[i + k] -= axis * s * over;
            d[j + k] += axis * (1 - s) * over;
            d[i + 3 + k] -= axis * s * hit * 1.48;
            d[j + 3 + k] += axis * (1 - s) * hit * 1.48;
          }
        }
    }
  for (let i = 0; i < n * 16; i += 16) {
    let x = Math.abs(d[i]),
      z = Math.abs(d[i + 1]);
    if (
      map == 1 ? x * x + z * z > r * r : x > r || z > r * (map == 2 ? 0.62 : 1)
    )
      d[i + 11] = 1;
  }
}
