// 60 Hz world tick, 120 Hz tire and collision solver, 240 Hz suspension.
// x,z,heading,vx,vz,mass,speed,thrust,turn,armor,input,out,front,rear,left,right
const data = new StaticArray<f64>(128);
export function buffer(): usize {
  return changetype<usize>(data);
}
// Per-step contact stream: chassis, local x/z, intensity after armor, local contact height
const contacts = new StaticArray<f64>(1024);
let count: i32 = 0;
export function impacts(): usize {
  return changetype<usize>(contacts);
}
export function size(): i32 {
  return count;
}
function dent(i: i32, x: f64, z: f64, force: f64, y: f64 = -1): void {
  if (count + 5 > 1024) return;
  if (effects[i / 16] == 2) force *= 0.28;
  contacts[count++] = i / 16;
  contacts[count++] = bound(x, 1.04);
  contacts[count++] = bound(z, 2.12);
  contacts[count++] = force / data[i + 9];
  contacts[count++] = y;
  const k = i + (Math.abs(z) > 1.95 ? (z > 0 ? 12 : 13) : x > 0 ? 15 : 14);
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
  const rate = side * load * (0.156 + 0.104 * Math.max(0, load - 9));
  attitude[k + 1] = Math.max(-9, Math.min(9, attitude[k + 1] + rate));
  attitude[k + 3] = Math.min(
    2.65,
    attitude[k + 3] + load * (0.049 + 0.067 * Math.abs(side)),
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
  if (map == 4) return x <= r && z <= r && x + z <= 1.32 * r;
  if (map == 5) return x <= r && z <= r && x <= 0.55 * r + 0.75 * z;
  if (map == 6) return x <= r && z + 0.5 * x <= r;
  return x <= r && z <= r;
}
// Two pairs of jump banks. The renderer reads these same dimensions.
export function bankX(map: i32, r: f64): f64 {
  if (map == 6) return 0.38 * r;
  if (map == 5) return 0.39 * r;
  return map == 2 ? 0 : r * (map == 3 ? 0.27 : 0.32);
}
export function bankZ(map: i32, r: f64): f64 {
  if (map == 5) return 0.43 * r;
  return map == 2 ? r * 0.15 : map == 3 ? 0 : r * 0.17;
}
export function bankScale(map: i32, r: f64): f64 {
  return Math.max(0, Math.min(1, (r - 10) / 11));
}
export function crossX(map: i32, r: f64): f64 {
  if (map == 6) return 0.19 * r;
  if (map == 5) return 0.25 * r;
  return r * (map == 2 ? 0.52 : map == 3 ? 0.2 : 0.09);
}
export function crossZ(map: i32, r: f64): f64 {
  if (map == 6) return -0.45 * r;
  if (map == 5) return -0.16 * r;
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
  for (let sub = 0; sub < 2; sub++) {
    const c = Math.cos(roll),
      s = Math.sin(roll),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    let force = -9.81,
      torque = -spin * 0.18,
      pitchTorque = -rate * 0.42;
    wheels = 0;
    // Tire forces act below the center of mass, loading the outer
    // suspension in a bend and the front under braking.
    const lever = h * 0.53;
    torque += bound(motion[i + 2], 6.5) * lever;
    pitchTorque -= motion[i + 3] * lever;
    for (let tireIndex = 0; tireIndex < 4; tireIndex++)
      motion[i + 6 + tireIndex] = 0;
    let deepest = 0.0,
      contact = false,
      overEdge = false;
    const tilted = Math.abs(sp) > 0.18 || c * cp < 0.92;
    const samples = tilted ? 33 : 21;
    for (let n = 0; n < samples; n++) {
      const tire = n < 4,
        shell = n >= 21,
        belly = n >= 8 && !shell;
      if (height < -1.65) break;
      if (belly && (r < 1.6 || c < 0 || cp < 0)) continue;
      const px =
        n >= 29
          ? n & 1
            ? 1.05
            : -1.05
          : shell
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
      const py =
        n >= 29
          ? 0.25 * h
          : shell
            ? n < 25
              ? 0.21 - h
              : h * 0.24
            : belly
              ? 0.18 - h
              : tire
                ? -h
                : h;
      const pz =
        n >= 29
          ? n < 31
            ? 1.32
            : -1.32
          : shell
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
      if (height > -0.35 && (tilted || (tire && floor == 0)))
        deepest = Math.max(deepest, -gap);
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
        motion[i + 6 + n] = normal;
      }
      force += normal;
      torque += normal * arm * cp;
      pitchTorque -= normal * longArm;
    }
    motion[i + 5] = contact && !overEdge ? 1 : 0;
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
    // An upright car can compress its tires farther than a body panel.
    const compression = tilted ? 0.028 : 0.095;
    if (!overEdge && deepest > compression) {
      height += Math.min(0.055, deepest - compression);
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
// Planar rigid body. Local +Z is forward, +X left. Yaw velocity at
// a tire (x,z) contributes (+yaw*z, -yaw*x) to its slip velocity.
const dt = 1.0 / 120;
function bound(v: f64, limit: f64): f64 {
  return Math.max(-limit, Math.min(limit, v));
}
function inertia(i: i32): f64 {
  return 1.48 + 0.29 * data[i + 5];
}
export function lean(slot: i32): f64 {
  return motion[slot * 16 + 10];
}
export function dive(slot: i32): f64 {
  return motion[slot * 16 + 12];
}
// Compliance of the sprung body relative to the wheel assembly.
function suspension(i: i32, target: f64, frequency: f64): void {
  motion[i + 1] +=
    ((target - motion[i]) * frequency * frequency -
      1.42 * frequency * motion[i + 1]) *
    dt;
  motion[i] += motion[i + 1] * dt;
}
export function steering(slot: i32): f64 {
  return motion[slot * 16];
}
function integrate(i: i32, map: i32, r: f64): void {
  const d = data,
    k = i / 2;
  const floating = airborne(k, i, map, r);
  if (attitude[k + 2] < -13) {
    d[i + 11] = 1;
    return;
  }
  const ax = Math.sin(d[i + 2]),
    az = Math.cos(d[i + 2]);
  const v = ax * d[i + 3] + az * d[i + 4],
    lateral = az * d[i + 3] - ax * d[i + 4];
  const key = i32(d[i + 10]),
    gasAxis = (key >> 5) & 63,
    steerAxis = (key >> 11) & 63;
  const gas =
    (f64(key & 1) - f64((key >> 1) & 1)) * (gasAxis ? f64(gasAxis) / 63 : 1);
  const steer =
    (f64((key >> 2) & 1) - f64((key >> 3) & 1)) *
    (steerAxis ? f64(steerAxis) / 63 : 1);
  const speed = Math.abs(v),
    mass = d[i + 5],
    heavy = mass > 1.8;
  const wear = Math.min(
    1,
    (d[i + 12] + d[i + 13] + d[i + 14] + d[i + 15]) * 0.5,
  );
  const both = (key & 3) == 3,
    locked = (key & 16) != 0 || both;
  const burnout = both && speed < 2.8 && !floating;
  attitude[k + 5] = Math.max(
    0,
    Math.min(1, attitude[k + 5] + (burnout ? 3 : -4.8) * dt),
  );
  // Steering rack slows with speed and unwinds faster on release.
  const target =
    (steer * d[i + 8] * 0.304 * (1 - 0.38 * wear * wear)) /
    (1 + speed * speed * 0.0048);
  const rack =
    motion[i] +
    ((target - motion[i]) * (steer * motion[i] <= 0 ? 16 : 10) * dt) /
      Math.sqrt(mass);
  motion[i] = rack;
  let yaw = motion[i + 1],
    fx = 0.0,
    fz = 0.0,
    moment = 0.0;
  if (!floating) {
    const boost = effects[i / 16] == 1,
      grip = effects[i / 16] == 3 ? 1.38 : 1.0;
    const braking = gas * v < 0 && speed > 0.32;
    const limit = d[i + 6] * (gas < 0 ? 0.53 : boost ? 1.23 : 1);
    const ratio = Math.min(1.0, speed / limit);
    const drive =
      gas *
      d[i + 7] *
      0.74 *
      (1 - 0.32 * wear * wear) *
      (boost ? 1.5 : 1) *
      (gas < 0 ? 0.94 : 1) *
      (1 - 0.34 * ratio - 0.66 * ratio * ratio * ratio * ratio);
    const brake = both ? 16.0 : braking ? 15.5 * Math.abs(gas) : 0.0;
    const frontShare = gas < 0 ? 0.32 : heavy ? 0.48 : mass > 1.5 ? 0.26 : 0.39;
    for (let j = 0; j < 4; j++) {
      const load = motion[i + 6 + j];
      if (load <= 0) continue;
      const front = j < 2,
        x = (j & 1) == 0 ? 0.96 : -0.96,
        z = front ? 1.33 : -1.33;
      // Inside wheel turns tighter than outside. Resolve demand in tire space.
      const angle = front ? rack / (1 - (x * rack) / 2.66) : 0.0;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const sideways = lateral + yaw * z,
        forward = v - yaw * x;
      const slip = c * sideways - s * forward,
        rolling = c * forward + s * sideways;
      const rearLock = !front && locked;
      const cap =
        Math.min(5.2, load) * (heavy ? 1.32 : 1.49) * grip * (boost ? 1.38 : 1);
      const resistance =
        brake * (front ? 0.29 : 0.21) + (rearLock && !both ? 4.7 : 0);
      let longitudinal =
        resistance > 0
          ? -bound(rolling * 23, resistance)
          : drive * (front ? frontShare : 1 - frontShare) * 0.5;
      // Slip angle regularized near walking speed. Reserve grip for braking
      // and propulsion, then use the remaining friction circle for cornering.
      longitudinal = bound(longitudinal, cap);
      const available = Math.sqrt(
        Math.max(0, cap * cap - longitudinal * longitudinal),
      );
      const stiffness =
        (front ? 5.4 : 6.1) * Math.min(1.4, load / 2.4525) * grip;
      const corner =
        bound(
          (-slip * stiffness) / (1 + Math.abs(rolling) * 0.038),
          available,
        ) * (rearLock ? 0.065 : 1);
      const left = c * corner + s * longitudinal,
        thrust = c * longitudinal - s * corner;
      fx += left;
      fz += thrust;
      moment += left * z - thrust * x;
    }
    if (burnout) moment += steer * 6 * attitude[k + 5];
    if (surface(map, r, d[i], d[i + 1]) > 0)
      fz += 9.81 * Math.sin(attitude[k + 6]);
    fz -= bound(v / dt, 0.46 + 0.0032 * speed * speed);
    yaw +=
      (moment / inertia(i) -
        yaw * (locked ? 0.42 + 0.21 * Math.abs(yaw) : 0.85)) *
      dt;
  } else {
    // In flight conserve momentum. Sliding on a roof scrubs speed instead.
    const scrape =
      motion[i + 5] > 0 &&
      (Math.abs(attitude[k]) > 0.65 || Math.abs(attitude[k + 6]) > 0.65);
    if (scrape) {
      // Friction opposes the speed of the patch rubbing on the deck.
      // A rotating chassis can roll across it instead of sliding in place.
      const radius = Math.max(0.1, halfHeight(mass) + attitude[k + 2]);
      const coupling = Math.min(1, Math.sqrt(v * v + lateral * lateral) * 0.8);
      const sideSlip =
        lateral +
        coupling * radius * attitude[k + 1] * Math.cos(attitude[k + 6]);
      const longSlip = v - coupling * radius * attitude[k + 7];
      const friction = Math.min(
        22,
        6.8 /
          Math.max(0.01, Math.sqrt(sideSlip * sideSlip + longSlip * longSlip)),
      );
      fx = -sideSlip * friction;
      fz = -longSlip * friction;
      attitude[k + 1] += (fx * radius * Math.cos(attitude[k + 6]) * dt) / 0.75;
      attitude[k + 7] -= (fz * radius * dt) / 1.53;
    }
    yaw *= scrape ? 0.974 : 0.999;
  }
  motion[i + 2] = floating ? 0 : fx;
  motion[i + 3] = floating ? 0 : fz;
  suspension(
    i + 10,
    bound(motion[i + 2] * (heavy ? 0.0055 : 0.0036), 0.065),
    heavy ? 9 : 12,
  );
  suspension(i + 12, bound(-motion[i + 3] * 0.0027, 0.042), 13);
  motion[i + 1] = yaw;
  d[i + 2] += yaw * dt;
  d[i + 3] += (ax * fz + az * fx) * dt;
  d[i + 4] += (az * fz - ax * fx) * dt;
  d[i] += d[i + 3] * dt;
  d[i + 1] += d[i + 4] * dt;
}
// Projection radius of an oriented 2.08 x 4.24 m footprint.
function extent(x: f64, z: f64, s: f64, c: f64): f64 {
  return 1.04 * Math.abs(x * c - z * s) + 2.12 * Math.abs(x * s + z * c);
}
// A clipped face or a corner, projected onto the contact tangent.
function support(nx: f64, nz: f64, s: f64, c: f64): f64 {
  const side = nx * c - nz * s,
    end = nx * s + nz * c;
  return Math.abs(side * end) < 0.00001
    ? 0
    : Math.sign(end) * 2.12 * side - Math.sign(side) * 1.04 * end;
}
// Fixed scratch storage for the 3D contact solver. Each box follows the
// renderer's yaw -> pitch -> roll transform, including the center pivot.
class Vec {
  x: f64 = 0;
  y: f64 = 0;
  z: f64 = 0;
  set(x: f64, y: f64, z: f64): void {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  copy(v: Vec): void {
    this.set(v.x, v.y, v.z);
  }
  add(v: Vec, a: f64): void {
    this.x += v.x * a;
    this.y += v.y * a;
    this.z += v.z * a;
  }
  dot(v: Vec): f64 {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }
  cross(a: Vec, b: Vec): void {
    this.set(
      a.y * b.z - a.z * b.y,
      a.z * b.x - a.x * b.z,
      a.x * b.y - a.y * b.x,
    );
  }
  normalize(): bool {
    const l = this.dot(this);
    if (l < 1e-10) return false;
    const k = 1 / Math.sqrt(l);
    this.set(this.x * k, this.y * k, this.z * k);
    return true;
  }
}
class Hull {
  center: Vec = new Vec();
  pos: Vec = new Vec();
  side: Vec = new Vec();
  up: Vec = new Vec();
  nose: Vec = new Vec();
  pitchAxis: Vec = new Vec();
  rollAxis: Vec = new Vec();
  arm: Vec = new Vec();
  width: f64 = 0;
  height: f64 = 0;
  length: f64 = 0;
  index: i32 = 0;
  init(i: i32): void {
    this.index = i;
    const k = i / 2,
      h = halfHeight(data[i + 5]);
    const s = Math.sin(data[i + 2]),
      c = Math.cos(data[i + 2]);
    const sr = Math.sin(attitude[k]),
      cr = Math.cos(attitude[k]);
    const sp = Math.sin(attitude[k + 6]),
      cp = Math.cos(attitude[k + 6]);
    this.center.set(data[i], h + attitude[k + 2], data[i + 1]);
    this.pitchAxis.set(c, 0, -s);
    this.rollAxis.set(s * cp, -sp, c * cp);
    this.side.set(c * cr + s * sp * sr, cp * sr, -s * cr + c * sp * sr);
    this.up.set(-c * sr + s * sp * cr, cp * cr, s * sr + c * sp * cr);
    this.nose.copy(this.rollAxis);
  }
  box(cabin: bool): void {
    const m = data[this.index + 5],
      h = halfHeight(m);
    const belt = m < 1.5 ? 0.91 : m < 1.8 ? 1.01 : 1.16;
    this.pos.copy(this.center);
    if (cabin) {
      const rear = m < 1.5 ? -1.24 : m < 1.8 ? -1.37 : m < 2 ? -0.78 : -1.71;
      const front = m < 1.5 ? 0.57 : 0.63;
      this.width = m < 1.8 ? 0.8 : 0.93;
      this.length = (front - rear) * 0.5;
      this.height = h - belt * 0.5;
      this.pos.add(this.up, belt * 0.5);
      this.pos.add(this.nose, (front + rear) * 0.5);
    } else {
      this.width = m < 1.8 ? 1.04 : 1.09;
      this.length = 2.12;
      this.height = belt * 0.5;
      this.pos.add(this.up, this.height - h);
    }
  }
  axis(n: i32): Vec {
    return n == 0 ? this.side : n == 1 ? this.up : this.nose;
  }
  radius(n: Vec): f64 {
    return (
      this.width * Math.abs(n.dot(this.side)) +
      this.height * Math.abs(n.dot(this.up)) +
      this.length * Math.abs(n.dot(this.nose))
    );
  }
  // Clip a supporting face to the patch around the proposed contact.
  support(n: Vec, sign: f64, mid: Vec, out: Vec): void {
    out.copy(this.pos);
    for (let a = 0; a < 3; a++) {
      const u = this.axis(a),
        extent = a == 0 ? this.width : a == 1 ? this.height : this.length;
      const alignment = u.dot(n) * sign;
      const offset = bound(mid.dot(u) - this.pos.dot(u), extent);
      const blend = Math.min(1, Math.abs(alignment) * 6);
      out.add(u, offset * (1 - blend) + blend * Math.sign(alignment) * extent);
    }
  }
  // Wheel contact on a roof: free rolling along the axle's travel
  // direction, with powered traction limited by the normal impulse.
  tireSlip(n: Vec, sign: f64): void {
    if (n.dot(this.up) * sign > -0.8 || this.arm.dot(this.up) > -0.3) return;
    const key = i32(data[this.index + 10]);
    if ((key & 16) != 0 || (key & 3) == 3) return;
    const gas = f64(key & 1) - f64((key >> 1) & 1);
    const axis = (key >> 5) & 63;
    const drive = gas * (axis ? f64(axis) / 63 : 1);
    const speed = relative3.dot(this.nose);
    relative3.add(this.nose, -0.87 * speed - sign * drive * 4);
  }
  velocity(out: Vec): void {
    const i = this.index,
      k = i / 2;
    spin3.set(0, motion[i + 1], 0);
    spin3.add(this.pitchAxis, attitude[k + 7]);
    spin3.add(this.rollAxis, attitude[k + 1]);
    out.cross(spin3, this.arm);
    out.x += data[i + 3];
    out.y += attitude[k + 3];
    out.z += data[i + 4];
  }
  // J M^-1 J^T along a contact direction. Use the same three generalized
  // angular axes for point velocity, effective mass and the applied impulse.
  response(n: Vec, amount: f64): f64 {
    const i = this.index,
      k = i / 2,
      inv = 1 / impactMass(i),
      h = halfHeight(data[i + 5]);
    lever3.cross(this.arm, n);
    const roll = lever3.dot(this.rollAxis),
      pitch = lever3.dot(this.pitchAxis),
      yaw = lever3.y;
    const ir = 1 / ((1.1 + h * h) / 3 + 0.12),
      ip = 1 / 1.53,
      iy = 1 / inertia(i);
    if (amount != 0) {
      const dv = amount * inv;
      data[i + 3] += dv * n.x;
      attitude[k + 3] += dv * n.y;
      data[i + 4] += dv * n.z;
      motion[i + 1] += dv * yaw * iy;
      attitude[k + 1] += dv * roll * ir;
      attitude[k + 7] += dv * pitch * ip;
    }
    return inv * (1 + roll * roll * ir + pitch * pitch * ip + yaw * yaw * iy);
  }
  move(n: Vec, amount: f64): void {
    const i = this.index;
    data[i] += amount * n.x;
    attitude[i / 2 + 2] += amount * n.y;
    data[i + 1] += amount * n.z;
  }
}
const hullA = new Hull(),
  hullB = new Hull();
const spin3 = new Vec(),
  lever3 = new Vec(),
  axis3 = new Vec(),
  delta3 = new Vec(),
  normal3 = new Vec(),
  best3 = new Vec(),
  mid3 = new Vec(),
  pointA = new Vec(),
  pointB = new Vec(),
  relative3 = new Vec(),
  other3 = new Vec();
function relativeVelocity(): void {
  hullA.velocity(relative3);
  hullB.velocity(other3);
  relative3.add(other3, -1);
}
function volumes(i: i32, j: i32): void {
  const a = hullA,
    b = hullB;
  a.init(i);
  b.init(j);
  let depth = 0.0;
  // Separating axes of two boxes: six face normals and nine edge crosses.
  // Only solve the deepest pair to avoid duplicate impulses at cabin seams.
  for (let pair = 0; pair < 4; pair++) {
    a.box((pair & 1) != 0);
    b.box((pair & 2) != 0);
    delta3.copy(b.pos);
    delta3.add(a.pos, -1);
    let minimum = 100.0;
    for (let t = 0; t < 15; t++) {
      if (t < 3) axis3.copy(a.axis(t));
      else if (t < 6) axis3.copy(b.axis(t - 3));
      else {
        axis3.cross(a.axis((t - 6) / 3), b.axis(t % 3));
        if (!axis3.normalize()) continue;
      }
      const gap = axis3.dot(delta3);
      const overlap = a.radius(axis3) + b.radius(axis3) - Math.abs(gap);
      if (overlap <= depth) {
        minimum = 0;
        break;
      }
      if (overlap < minimum) {
        minimum = overlap;
        normal3.set(0, 0, 0);
        normal3.add(axis3, gap < 0 ? -1 : 1);
      }
    }
    if (minimum <= depth) continue;
    depth = minimum;
    best3.copy(normal3);
    mid3.copy(a.center);
    mid3.add(b.center, 1);
    mid3.set(mid3.x * 0.5, mid3.y * 0.5, mid3.z * 0.5);
    a.support(best3, 1, mid3, pointA);
    b.support(best3, -1, mid3, pointB);
  }
  if (depth == 0) return;
  const n = best3;
  mid3.set(0, 0, 0);
  mid3.add(pointA, 0.5);
  mid3.add(pointB, 0.5);
  a.arm.copy(mid3);
  a.arm.add(a.center, -1);
  b.arm.copy(mid3);
  b.arm.add(b.center, -1);
  const invA = 1 / impactMass(i),
    invB = 1 / impactMass(j);
  const correction = (0.72 * Math.max(0, depth - 0.003)) / (invA + invB);
  a.move(n, -correction * invA);
  b.move(n, correction * invB);
  relativeVelocity();
  const closing = relative3.dot(n);
  if (closing <= 0) return;
  const impulse =
    (closing * (closing > 3 ? 1.055 : 1)) /
    (a.response(n, 0) + b.response(n, 0));
  a.response(n, -impulse);
  b.response(n, impulse);
  relativeVelocity();
  a.tireSlip(n, 1);
  b.tireSlip(n, -1);
  relative3.add(n, -relative3.dot(n));
  const slip = Math.sqrt(relative3.dot(relative3));
  if (relative3.normalize()) {
    const friction = Math.min(
      impulse * 0.46,
      slip / (a.response(relative3, 0) + b.response(relative3, 0)),
    );
    a.response(relative3, -friction);
    b.response(relative3, friction);
  }
  if (closing > 3) {
    dent(
      i,
      a.arm.dot(a.side),
      a.arm.dot(a.nose),
      impulse * invA,
      Math.max(0, halfHeight(data[i + 5]) + a.arm.dot(a.up)),
    );
    dent(
      j,
      b.arm.dot(b.side),
      b.arm.dot(b.nose),
      impulse * invB,
      Math.max(0, halfHeight(data[j + 5]) + b.arm.dot(b.up)),
    );
  }
}
function collide(i: i32, j: i32): void {
  const d = data,
    dx = d[j] - d[i],
    dz = d[j + 1] - d[i + 1];
  const k = i / 2,
    l = j / 2;
  const dy = attitude[k + 2] - attitude[l + 2];
  if (dx * dx + dz * dz > 28 || Math.abs(dy) > 5.6) return;
  // Flat, nearly level bumper contact has a cheaper planar manifold.
  if (
    Math.abs(dy) > 0.26 ||
    Math.abs(attitude[k]) + Math.abs(attitude[k + 6]) > 0.22 ||
    Math.abs(attitude[l]) + Math.abs(attitude[l + 6]) > 0.22
  ) {
    volumes(i, j);
    return;
  }
  const si = Math.sin(d[i + 2]),
    ci = Math.cos(d[i + 2]),
    sj = Math.sin(d[j + 2]),
    cj = Math.cos(d[j + 2]);
  let depth = 10.0,
    nx = 0.0,
    nz = 0.0,
    face = 0;
  for (let a = 0; a < 4; a++) {
    const s = a < 2 ? si : sj,
      c = a < 2 ? ci : cj;
    const x = a & 1 ? s : c,
      z = a & 1 ? c : -s;
    const delta = dx * x + dz * z;
    const overlap =
      extent(x, z, si, ci) + extent(x, z, sj, cj) - Math.abs(delta);
    if (overlap <= 0) return;
    if (overlap < depth) {
      depth = overlap;
      face = a;
      nx = delta < 0 ? -x : x;
      nz = delta < 0 ? -z : z;
    }
  }
  // Tangent (-nz,nx) dot lever arm equals the yaw moment arm.
  const offset = dz * nx - dx * nz,
    wi = extent(-nz, nx, si, ci),
    wj = extent(-nz, nx, sj, cj);
  const lo = Math.max(-wi, offset - wj),
    hi = Math.min(wi, offset + wj);
  const parallel = Math.abs((si * cj - ci * sj) * (ci * cj + si * sj)) < 0.035;
  const point = parallel
    ? (lo + hi) * 0.5
    : face < 2
      ? offset - support(nx, nz, sj, cj)
      : support(nx, nz, si, ci);
  const ai = Math.min(hi, Math.max(lo, point)),
    aj = ai - offset;
  const bi = extent(nx, nz, si, ci) - depth * 0.5,
    bj = depth * 0.5 - extent(nx, nz, sj, cj);
  const mi = 1 / impactMass(i),
    mj = 1 / impactMass(j),
    ii = mi / inertia(i),
    ij = mj / inertia(j);
  const correction = (Math.max(0, depth - 0.002) * 0.84) / (mi + mj);
  d[i] -= nx * mi * correction;
  d[i + 1] -= nz * mi * correction;
  d[j] += nx * mj * correction;
  d[j + 1] += nz * mj * correction;
  const vx = d[i + 3] - d[j + 3],
    vz = d[i + 4] - d[j + 4];
  const closing = vx * nx + vz * nz + motion[i + 1] * ai - motion[j + 1] * aj;
  if (closing <= 0) return;
  const impulse =
    (closing * (closing > 3 ? 1.12 : 1)) /
    (mi + mj + ai * ai * ii + aj * aj * ij);
  const slide = vz * nx - vx * nz - motion[i + 1] * bi + motion[j + 1] * bj;
  const friction = bound(
    slide / (mi + mj + bi * bi * ii + bj * bj * ij),
    impulse * 0.32,
  );
  const px = nx * impulse - nz * friction,
    pz = nz * impulse + nx * friction;
  d[i + 3] -= mi * px;
  d[i + 4] -= mi * pz;
  d[j + 3] += mj * px;
  d[j + 4] += mj * pz;
  motion[i + 1] -= ii * (ai * impulse - bi * friction);
  motion[j + 1] += ij * (aj * impulse - bj * friction);
  if (closing > 2) {
    const hitI = impulse * mi,
      hitJ = impulse * mj;
    lift(i, nx, nz, hitI);
    lift(j, -nx, -nz, hitJ);
    const ri = bi + depth * 0.5,
      rj = bj - depth * 0.5;
    const ix = ri * nx - ai * nz,
      iz = ri * nz + ai * nx;
    const jx = rj * nx - aj * nz,
      jz = rj * nz + aj * nx;
    dent(i, ix * ci - iz * si, ix * si + iz * ci, hitI);
    dent(j, jx * cj - jz * sj, jx * sj + jz * cj, hitJ);
  }
}
function posts(i: i32): void {
  const d = data;
  if (Math.abs(attitude[i / 2 + 2]) > 1.1) return;
  const s = Math.sin(d[i + 2]),
    c = Math.cos(d[i + 2]);
  for (let j = 0; j < 12; j += 3) {
    const radius = barriers[j + 2];
    if (radius <= 0) continue;
    const dx = barriers[j] - d[i],
      dz = barriers[j + 1] - d[i + 1];
    const x = dx * c - dz * s,
      z = dx * s + dz * c;
    const bx = bound(x, 1.04),
      bz = bound(z, 2.12);
    let u = x - bx,
      v = z - bz,
      len = Math.sqrt(u * u + v * v);
    if (len >= radius) continue;
    if (len < 0.00001) {
      u = x < 0 ? -1 : 1;
      v = 0;
      len = Math.abs(x) - 1.04;
    } else {
      u /= len;
      v /= len;
    }
    const nx = u * c + v * s,
      nz = v * c - u * s,
      arm = u * bz - v * bx;
    d[i] -= nx * (radius - len);
    d[i + 1] -= nz * (radius - len);
    const closing = d[i + 3] * nx + d[i + 4] * nz + motion[i + 1] * arm;
    if (closing <= 0) continue;
    const impulse =
      (closing * (closing > 3 ? 1.14 : 1)) / (1 + (arm * arm) / inertia(i));
    d[i + 3] -= nx * impulse;
    d[i + 4] -= nz * impulse;
    motion[i + 1] -= (arm * impulse) / inertia(i);
    if (closing > 2) dent(i, bx, bz, impulse * 0.55);
  }
}
export function step(n: i32, map: i32, r: f64): void {
  count = 0;
  for (let sub = 0; sub < 2; sub++) {
    for (let i = 0; i < n * 16; i += 16)
      if (!data[i + 11]) integrate(i, map, r);
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < n * 16; i += 16) {
        if (data[i + 11]) continue;
        for (let j = i + 16; j < n * 16; j += 16)
          if (!data[j + 11]) collide(i, j);
        posts(i);
      }
    }
  }
}
