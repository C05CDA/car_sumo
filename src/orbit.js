// The orbit is world-relative while the driver looks around. Once the stick
// rests, blend back along the shortest arc only when the car is moving.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export class Orbit {
  yaw = 0;
  pitch = 0;
  vx = 0;
  vy = 0;
  hold = 0;
  target = -1;
  drag(x, y) {
    this.yaw = wrap(this.yaw - x * 0.006);
    this.pitch = clamp(this.pitch + y * 0.004, -0.18, 0.74);
    this.hold = 0.8;
  }
  step(target, heading, speed, x, y, dt, sensitivity = 1, dragging = false) {
    if (this.target !== target) {
      this.target = target;
      this.yaw = heading;
      this.pitch = this.hold = this.vx = this.vy = 0;
    }
    const length = Math.hypot(x, y);
    const strength = clamp((length - 0.13) / 0.87, 0, 1) ** 1.65 * sensitivity;
    const blend = 1 - Math.exp(-dt * (strength ? 14 : 24));
    this.vx += ((-x / (length || 1)) * strength * 3.35 - this.vx) * blend;
    this.vy += ((y / (length || 1)) * strength * 1.85 - this.vy) * blend;
    this.yaw = wrap(this.yaw + this.vx * dt);
    this.pitch = clamp(this.pitch + this.vy * dt, -0.18, 0.74);
    if (strength || dragging) this.hold = 0.8;
    else if (this.hold > 0) this.hold = Math.max(0, this.hold - dt);
    else {
      const amount = clamp((speed - 0.45) / 4, 0, 1);
      this.yaw += wrap(heading - this.yaw) * (1 - Math.exp(-dt * 5.8 * amount));
      this.pitch *= Math.exp(-dt * 3 * amount);
    }
    return { yaw: this.yaw, pitch: this.pitch };
  }
}
