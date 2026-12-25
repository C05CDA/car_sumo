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
  if (effects[i / 16] == 2) force *= 0.28;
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
// Single-frame modifiers and circular barriers, written by the host.
const effects = new StaticArray<i32>(8);
const barriers = new StaticArray<f64>(12);
export function effectBuffer(): usize {
  return changetype<usize>(effects);
}
export function barrierBuffer(): usize {
  return changetype<usize>(barriers);
}
function impactMass(i: i32): f64 {
  return data[i + 5] * (effects[i / 16] == 2 ? 1.55 : 1);
}
function posts(i: i32): void {
  const d = data;
  if (d[i + 11] || Math.abs(attitude[i / 2 + 2]) > 1.1) return;
  for (let j = 0; j < 12; j += 3) {
    const r = barriers[j + 2];
    if (!r) continue;
    for (let end = -1; end <= 1; end += 2) {
      let x = barriers[j] - d[i] - 0.92 * end * Math.sin(d[i + 2]),
        z = barriers[j + 1] - d[i + 1] - 0.92 * end * Math.cos(d[i + 2]);
      const len = Math.sqrt(x * x + z * z);
      if (len >= r + 1.13) continue;
      if (len < 0.0001) {
        x = 1;
        z = 0;
      } else {
        x /= len;
        z /= len;
      }
      const over = r + 1.13 - len;
      d[i] -= x * over;
      d[i + 1] -= z * over;
      const hit = Math.max(0, d[i + 3] * x + d[i + 4] * z);
      d[i + 3] -= x * hit * 1.25;
      d[i + 4] -= z * hit * 1.25;
      if (hit > 2) {
        dent(i, x, z, hit * 0.55, end);
        motion[i + 1] -=
          end * (x * Math.cos(d[i + 2]) - z * Math.sin(d[i + 2])) * hit * 0.12;
      }
    }
  }
}
const motion = new StaticArray<f64>(128);
// Per-car roll angle, angular speed, center rise, vertical speed, recovery time tire spin, pitch and pitch speed.
const attitude = new StaticArray<f64>(64);
export function attitudeBuffer(): usize {
  return changetype<usize>(attitude);
}
// The planar impulse already accounts for both masses. Only a small fraction
// is redirected upward by the bumper. A broadside hit also loads the far tires.
function lift(i: i32, x: f64, z: f64, impulse: f64): void {
  const k = (i / 16) * 8;
  if (attitude[k + 4] > 0 || impulse < 2.6) return;
  const side = x * Math.cos(data[i + 2]) - z * Math.sin(data[i + 2]);
  const load = impulse - 2.6;
  const rate = side * load * (0.18 + 0.023 * Math.max(0, load - 7));
  attitude[k + 1] = Math.max(-7, Math.min(7, attitude[k + 1] + rate));
  attitude[k + 3] = Math.min(
    2.65,
    attitude[k + 3] + load * (0.055 + 0.064 * Math.abs(side)),
  );
}
// Half-height follows the six body profiles. Height is measured from the
// resting center of mass, so a change of angle cannot raise the whole chassis.
function halfHeight(m: f64): f64 {
  return m < 1.3
    ? 0.685
    : m < 1.5
      ? 0.73
      : m < 1.65
        ? 0.775
        : m < 1.8
          ? 0.82
          : m < 2
            ? 0.95
            : 1.02;
}
export function onDeck(map: i32, r: f64, x: f64, z: f64): bool {
  x = Math.abs(x);
  z = Math.abs(z);
  if (map == 1) return x * x + z * z <= r * r;
  if (map == 2)
    return x <= r && z <= r * 0.62 && (x >= r * 0.34 || z <= r * 0.28);
  if (map == 3) return x <= r && z <= r && (x <= r * 0.48 || z <= r * 0.48);
  return x <= r && z <= r;
}
// Two pairs of jump banks. The renderer reads these same dimensions.
export function bankX(map: i32, r: f64): f64 {
  return map == 2 ? 0 : r * (map == 3 ? 0.27 : 0.32);
}
export function bankZ(map: i32, r: f64): f64 {
  return map == 2 ? r * 0.15 : map == 3 ? 0 : r * 0.17;
}
export function bankScale(map: i32, r: f64): f64 {
  return Math.max(0, Math.min(1, (r - 10) / 11));
}
export function crossX(map: i32, r: f64): f64 {
  return r * (map == 2 ? 0.52 : map == 3 ? 0.2 : 0.09);
}
export function crossZ(map: i32, r: f64): f64 {
  return r * (map == 2 ? 0 : map == 3 ? 0.235 : -0.46);
}
export function crossScale(r: f64): f64 {
  return Math.max(0, Math.min(1, (r - 29) / 11));
}
function bankHeight(dx: f64, dz: f64, across: bool, scale: f64): f64 {
  const lateral = Math.abs(across ? dz : dx),
    along = Math.abs(across ? dx : dz);
  return Math.max(
    0,
    Math.min(1.2 * scale - along * 0.2, (4 * scale - lateral) * 0.6),
  );
}
export function surface(map: i32, r: f64, x: f64, z: f64): f64 {
  if (!onDeck(map, r, x, z)) return -1000;
  const sign = (map == 2 ? z : x) < 0 ? -1.0 : 1.0;
  const primary = bankHeight(
    x - sign * bankX(map, r),
    z - sign * bankZ(map, r),
    map == 2,
    bankScale(map, r),
  );
  if (r <= 29) return primary;
  const other = (map == 2 ? x : map == 3 ? z : -z) < 0 ? -1.0 : 1.0;
  return Math.max(
    primary,
    bankHeight(
      x - other * crossX(map, r),
      z - other * crossZ(map, r),
      map != 2,
      crossScale(r),
    ),
  );
}
// Resolve four independently loaded tires, roof corners and the underside.
// Local +Z points forward. Positive pitch drops the nose.
function airborne(k: i32, i: i32, map: i32, r: f64): bool {
  let roll = attitude[k],
    spin = attitude[k + 1],
    height = attitude[k + 2],
    up = attitude[k + 3];
  let pitch = attitude[k + 6],
    rate = attitude[k + 7];
  const h = halfHeight(data[i + 5]),
    inertia = (1.1 + h * h) / 3 + 0.12;
  const ax = Math.sin(data[i + 2]),
    az = Math.cos(data[i + 2]),
    dt = 1.0 / 240;
  let wheels = 0;
  for (let sub = 0; sub < 4; sub++) {
    const c = Math.cos(roll),
      s = Math.sin(roll),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    let force = -9.81,
      torque = -spin * 0.18,
      pitchTorque = -rate * 0.42;
    wheels = 0;
    let front = 0,
      rear = 0;
    let deepest = 0.0,
      contact = false,
      overEdge = false;
    const tilted = Math.abs(sp) > 0.18 || c * cp < 0.92;
    const samples = tilted ? 29 : 21;
    for (let n = 0; n < samples; n++) {
      const tire = n < 4,
        shell = n >= 21,
        belly = n >= 8 && !shell;
      if (height < -1.65) break;
      if (belly && (r < 1.6 || c < 0 || cp < 0)) continue;
      const px = shell
        ? n % 2 == 0
          ? 0.93
          : -0.93
        : n >= 17
          ? n == 17
            ? 0.38
            : n == 18
              ? -0.38
              : 0
          : belly
            ? f64(((n - 8) % 3) - 1) * 0.84
            : (n % 2 == 0 ? 1.0 : -1.0) * (tire ? 1.02 : 0.82);
      const py = shell
        ? n < 25
          ? 0.21 - h
          : h * 0.24
        : belly
          ? 0.18 - h
          : tire
            ? -h
            : h;
      const pz = shell
        ? ((n - 21) & 2) == 0
          ? 2.16
          : -2.16
        : n >= 17
          ? n == 19
            ? 0.38
            : n == 20
              ? -0.38
              : 0
          : belly
            ? f64((n - 8) / 3 - 1) * 1.01
            : ((n & 2) == 0 ? 1.0 : -1.0) * (tire ? 1.33 : 0.83);
      const arm = px * c - py * s,
        vertical = px * s + py * c,
        longArm = vertical * sp + pz * cp;
      const x = data[i] + arm * az + longArm * ax,
        z = data[i + 1] - arm * ax + longArm * az;
      const floor = surface(map, r, x, z);
      if (floor < 0) {
        overEdge = true;
        continue;
      }
      const gap = h + height + vertical * cp - pz * sp - floor;
      const travel = tire ? 0.055 : 0.014;
      if (gap >= travel || (gap < -0.48 && height < -0.35)) continue;
      contact = true;
      if (tilted && height > -0.35) deepest = Math.max(deepest, -gap);
      const next = surface(map, r, x + data[i + 3] * dt, z + data[i + 4] * dt);
      const groundRate = next < 0 ? 0 : (next - floor) / dt;
      const velocity = up + spin * arm * cp - rate * longArm - groundRate;
      const normal = Math.max(
        0,
        Math.min(
          belly ? 6.0 : 19.0,
          Math.max(
            0,
            (travel - gap) * (2.4525 / travel) -
              velocity * (tire ? 4.5 : 9.5) +
              Math.max(0, -gap - 0.055) * 425,
          ),
        ) -
          Math.max(0, velocity) * 12,
      );
      if (tire && c * cp > 0.6 && normal > 0.01) {
        wheels++;
        if (pz > 0) front++;
        else rear++;
      }
      force += normal;
      torque += normal * arm * cp;
      pitchTorque -= normal * longArm;
    }
    motion[i + 3] = front * 0.5;
    motion[i + 4] = rear * 0.5;
    // A held steering input rocks the chassis immediately. Unattended
    // vehicles get the same assistance after settling on their roof.
    if (contact && height > -0.35 && (c < 0.45 || cp < 0.45))
      attitude[k + 4] += dt;
    const key = i32(data[i + 10]);
    const manual = (key & 12) == 4 || (key & 12) == 8;
    if (attitude[k + 4] > (manual ? 0.08 : 1.8) && height > -0.35) {
      if (cp < 0.88) {
        pitchTorque += Math.max(
          -32,
          Math.min(32, -Math.atan2(sp, cp) * 25 - rate * 11),
        );
      }
      if (c < 0.88) {
        let error = -Math.atan2(s, c);
        if (manual && c < -0.85) error = (key & 4) != 0 ? -Math.PI : Math.PI;
        torque += Math.max(-17, Math.min(17, error * 15 - spin * 7));
      }
    }
    // Limit penetration on hard landings without converting a position
    // correction into a launch impulse.
    if (!overEdge && deepest > 0.028) {
      height += Math.min(0.055, deepest - 0.028);
      up = Math.max(up, -1.2);
    }
    // As the chassis pivots past the lip, the normal at the lip pushes
    // horizontally too. Keep this component bounded by the contact load.
    if (overEdge && height < -0.16 && wheels < 2 && force > -9.8) {
      const support = Math.min(11.0, force + 9.81);
      const lateral = -s * support,
        forward = sp * support;
      data[i + 3] += (az * lateral + ax * forward) * dt;
      data[i + 4] += (az * forward - ax * lateral) * dt;
    }
    up += force * dt;
    spin += (torque / inertia) * dt;
    rate += (pitchTorque / 1.53) * dt;
    pitch += rate * dt;
    roll += spin * dt;
    height += up * dt;
    if (roll > Math.PI) roll -= 2 * Math.PI;
    if (roll < -Math.PI) roll += 2 * Math.PI;
    if (pitch > Math.PI) pitch -= 2 * Math.PI;
    if (pitch < -Math.PI) pitch += 2 * Math.PI;
    if (c > 0.88 && cp > 0.88) attitude[k + 4] = 0;
  }
  if (
    Math.abs(roll) < 0.001 &&
    Math.abs(spin) < 0.01 &&
    Math.abs(height) < 0.001 &&
    Math.abs(up) < 0.01 &&
    Math.abs(pitch) < 0.001 &&
    Math.abs(rate) < 0.01
  ) {
    roll = spin = height = up = pitch = rate = 0;
  }
  attitude[k] = roll;
  attitude[k + 1] = spin;
  attitude[k + 2] = height;
  attitude[k + 3] = up;
  attitude[k + 6] = pitch;
  attitude[k + 7] = rate;
  return wheels == 0 || Math.abs(roll) > 1.05 || Math.abs(pitch) > 1.05;
}
export function resetMotion(): void {
  for (let i = 0; i < 8; i++) effects[i] = 0;
  for (let i = 0; i < 12; i++) barriers[i] = 0;
  for (let i = 0; i < 64; i++) attitude[i] = 0;
  for (let i = 0; i < 128; i++) motion[i] = 0;
}
export function step(n: i32, map: i32, r: f64): void {
  count = 0;
  let d = data;
  for (let i = 0; i < n * 16; i += 16) {
    if (d[i + 11]) continue;
    let body = (i / 16) * 8;
    if (airborne(body, i, map, r)) {
      if (attitude[body + 2] < -13) {
        d[i + 11] = 1;
        continue;
      }
      let drag = Math.abs(attitude[body]) < 1.05 ? 0.999 : 0.973;
      motion[i + 1] *= 0.985;
      d[i + 2] += motion[i + 1] / 60;
      d[i] += (d[i + 3] *= drag) / 60;
      d[i + 1] += (d[i + 4] *= drag) / 60;
      attitude[body + 5] = 0;
      continue;
    }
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
    // Quantized analog axes share the input word with keyboard buttons.
    let throttle = (key >> 5) & 63,
      wheel = (key >> 11) & 63;
    if (throttle) gas *= f64(throttle) / 63;
    if (wheel) steer *= f64(wheel) / 63;
    let lock = (key & 16) != 0,
      speed = Math.abs(v),
      mass = d[i + 5];
    let both = (key & 3) == 3;
    let burnout = both && speed < 2.8;
    if (both) lock = true;
    attitude[body + 5] = burnout
      ? Math.min(1, attitude[body + 5] + 0.05)
      : Math.max(0, attitude[body + 5] - 0.08);
    let braking = gas * v < 0 && speed > 0.35;
    const grip = (motion[i + 3] + motion[i + 4]) * 0.5;
    const nitro = effects[i / 16] == 1,
      traction = effects[i / 16] == 3 ? 1.55 : 1.0;
    const limit = d[i + 6] * (nitro ? 1.23 : 1);
    let drive =
      (nitro ? 1.6 : 1) *
      grip *
      gas *
      d[i + 7] *
      0.81 *
      (1 - 0.32 * damage * damage);
    let acceleration = braking
      ? gas * 19
      : drive * (1 - 0.46 * Math.min(1, speed / limit));
    let friction = 0.46 + 0.01 * speed * speed + (lock ? 10 : 0);
    if (both) friction += 6;
    v +=
      (acceleration +
        (Math.abs(v) > 0.2 ? 9.81 * Math.sin(attitude[body + 6]) : 0)) /
      60;
    v = Math.sign(v) * Math.max(0, Math.abs(v) - friction / 60);
    v = Math.max(-d[i + 6] * 0.54, Math.min(v, limit));
    // Axle slip speeds include yaw. Brake dive loads the front tires.
    let angle = motion[i],
      yaw = motion[i + 1];
    let target =
      (steer * (1 - 0.38 * damage * damage) * d[i + 8] * 0.32) /
      (1 + speed * 0.045);
    angle += ((target - angle) * (steer == 0 ? 0.23 : 0.16)) / mass;
    let transfer =
      motion[i + 2] +
      (Math.max(-0.23, Math.min(0.23, -acceleration * Math.sign(v) * 0.014)) -
        motion[i + 2]) *
        0.14;
    let frontSlip = l + yaw * 1.32 - v * Math.tan(angle);
    let rearSlip = l - yaw * 1.32;
    let frontCap = traction * motion[i + 3] * 9.8 * (1 + transfer),
      rearCap =
        traction * motion[i + 4] * 10.4 * (1 - transfer) * (lock ? 0.12 : 1);
    let front = Math.max(
      -frontCap,
      Math.min(frontCap, -frontSlip * 5.6 * traction),
    );
    let rear = Math.max(
      -rearCap,
      Math.min(rearCap, -rearSlip * 6.2 * traction),
    );
    yaw += ((front - rear) * 1.32) / (1.3 + mass * 0.46) / 60;
    if (burnout) yaw += steer * 0.09 * attitude[body + 5];
    yaw *= lock ? 0.986 : 0.963;
    yaw = Math.max(-2.55, Math.min(2.55, yaw));
    motion[i] = angle;
    motion[i + 1] = yaw;
    motion[i + 2] = transfer;
    d[i + 2] += yaw / 60;
    l += (front + rear) / 60;
    d[i + 3] = x * v + z * l;
    d[i + 4] = z * v - x * l;
    d[i] += d[i + 3] / 60;
    d[i + 1] += d[i + 4] / 60;
  }
  for (let i = 0; i < n * 16; i += 16)
    for (let j = i + 16; j < n * 16; j += 16) {
      if (d[i + 11] || d[j + 11]) continue;
      if (
        Math.abs(attitude[(i / 16) * 8 + 2] - attitude[(j / 16) * 8 + 2]) > 1.3
      )
        continue;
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
          let s = impactMass(j) / (impactMass(i) + impactMass(j)),
            over = 2.26 - len;
          let hit = Math.max(
            0,
            (d[i + 3] - d[j + 3]) * x + (d[i + 4] - d[j + 4]) * z,
          );
          if (hit > 2) {
            // An off-center shove rotates the struck vehicle.
            motion[i + 1] -=
              p *
              (x * Math.cos(d[i + 2]) - z * Math.sin(d[i + 2])) *
              hit *
              s *
              0.29;
            motion[j + 1] +=
              q *
              (x * Math.cos(d[j + 2]) - z * Math.sin(d[j + 2])) *
              hit *
              (1 - s) *
              0.29;
            lift(i, x, z, hit * s);
            lift(j, -x, -z, hit * (1 - s));
            dent(i, x, z, hit * s, p);
            dent(j, -x, -z, hit * (1 - s), q);
          }
          for (let k = 0; k < 2; k++) {
            let axis = k == 0 ? x : z;
            d[i + k] -= axis * s * over;
            d[j + k] += axis * (1 - s) * over;
            d[i + 3 + k] -= axis * s * hit * 1.22;
            d[j + 3 + k] += axis * (1 - s) * hit * 1.22;
          }
        }
    }
  for (let i = 0; i < n * 16; i += 16) posts(i);
}
