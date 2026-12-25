// Local Web Audio effects. The simulation and network never wait for audio.
const clamp = (x) => Math.max(0, Math.min(1, x));
const $ = (id) => document.getElementById(id);
let ctx,
  bus,
  noise,
  voices,
  last,
  volume = 65,
  muted = false;
const storage = "overdrop.sfx";
try {
  const prefs = JSON.parse(localStorage.getItem(storage));
  if (prefs && Number.isFinite(prefs.volume)) {
    volume = 100 * clamp(prefs.volume / 100);
    muted = !!prefs.muted;
  }
} catch {}
function smooth(param, value, seconds = 0.045) {
  param.setTargetAtTime(value, ctx.currentTime, seconds);
}
function controls() {
  const off = muted || volume === 0;
  $("level").value = volume;
  $("levelText").textContent = volume + "%";
  $("toggleSound").textContent = off ? "UNMUTE" : "MUTE";
  for (const id of ["sound", "quiet"]) {
    const el = $(id);
    el.classList.toggle("silent", off);
    el.dataset.locked = !ctx || ctx.state !== "running" ? "true" : "false";
  }
  const action =
    $("quiet").dataset.locked === "true" || off ? "Enable" : "Mute";
  $("quiet").title = action + " effects (M)";
  $("quiet").setAttribute("aria-label", action + " sound effects");
  if (bus) smooth(bus.gain, off || document.hidden ? 0 : volume / 100, 0.012);
}
function save() {
  controls();
  try {
    localStorage.setItem(storage, JSON.stringify({ volume, muted }));
  } catch {}
}
function unlock() {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    bus = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 5;
    limiter.knee.value = 9;
    bus.connect(limiter).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    ctx.onstatechange = controls;
    controls();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
}
function toggle() {
  const locked = $("quiet").dataset.locked === "true";
  unlock();
  muted = locked ? false : !muted && volume > 0;
  if (!volume) volume = 65;
  save();
  click();
}
$("sound").onclick = () => {
  $("audioSettings").showModal();
  click();
};
$("audioDone").onclick = () => {
  $("audioSettings").close();
  click();
};
$("toggleSound").onclick = $("quiet").onclick = toggle;
$("level").oninput = (e) => {
  volume = +e.target.value;
  muted = false;
  save();
};
$("level").onchange = click;
addEventListener("keydown", (e) => {
  if (
    e.code === "KeyM" &&
    !e.repeat &&
    !e.target.closest("input,textarea,select")
  )
    toggle();
  else unlock();
});
addEventListener(
  "pointerdown",
  (e) => {
    if (!e.target.closest("#quiet")) unlock();
  },
  true,
);
addEventListener("click", (e) => {
  if (e.target.closest("button:not(#quiet,#toggleSound,#sound,#audioDone)"))
    click();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopSound();
  controls();
});
controls();

// Short transients use the audio clock so the envelope survives a slow frame.
function burst(type, from, to, amount, length, delay = 0, q = 1) {
  if (!ctx || ctx.state !== "running" || muted || !volume || document.hidden)
    return;
  const t = ctx.currentTime + delay;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(amount, t + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, t + length);
  env.connect(bus);
  let source, pitch;
  if (type === "noise") {
    source = ctx.createBufferSource();
    source.buffer = noise;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = q;
    source.connect(band).connect(env);
    pitch = band.frequency;
  } else {
    source = ctx.createOscillator();
    source.type = type;
    source.connect(env);
    pitch = source.frequency;
  }
  pitch.setValueAtTime(from, t);
  pitch.exponentialRampToValueAtTime(to, t + length);
  source.start(t);
  source.stop(t + length + 0.01);
}
function click() {
  burst("noise", 2400, 420, 0.17, 0.065);
  burst("sine", 390, 135, 0.07, 0.045);
}
function impact(strength) {
  burst("sine", 118, 32, 0.72 * strength, 0.36);
  burst("noise", 850, 85, 0.94 * strength, 0.49, 0, 0.6);
  burst("noise", 4800, 550, 0.5 * strength, 0.22, 0.012);
  if (strength > 0.39) {
    burst("noise", 2600, 150, 0.52 * strength, 0.33, 0.074, 2);
    burst("triangle", 637, 176, 0.12 * strength, 0.26, 0.04);
    burst("noise", 5400, 1900, 0.21 * strength, 0.35, 0.15, 3);
  }
}
// A repeating bank of uneven combustion pulses. Playback speed follows RPM.
// Each class has its own firing pattern, exhaust resonance and rev limit.
const engines = new Map();
function motorBuffer(kind) {
  if (engines.has(kind)) return engines.get(kind);
  const buffer = ctx.createBuffer(1, 24000, 24000),
    s = buffer.getChannelData(0);
  const pattern = [
    [1, 0.73, 0.85, 0.67, 0.95, 0.8],
    [1, 0.52, 0.9, 0.61, 0.8, 0.99, 0.53, 0.74],
    [1, 0.55, 0.88, 0.69, 0.97, 0.56],
  ][kind];
  const count = pattern.length * 10,
    resonance = [645, 465, 362][kind];
  for (let p = 0; p < count; p++) {
    const start = Math.floor(
      ((p + (kind === 1 ? 0.13 : 0.04) * Math.sin((p * Math.PI) / 2)) *
        s.length) /
        count,
    );
    const power = pattern[p % pattern.length] * (0.92 + Math.random() * 0.08);
    for (let j = 0; j < 1750; j++) {
      const t = j / 24000;
      s[(start + j) % s.length] +=
        power *
        (Math.exp(-t * 92) * Math.sin(t * resonance) * 0.65 +
          Math.exp(-t * 145) * Math.sin(t * 1290) * 0.32 +
          Math.exp(-t * 390) * (Math.random() - 0.5) * 0.49);
    }
  }
  engines.set(kind, buffer);
  return buffer;
}
function loop(buffer, type, frequency, q = 1, spatial = false) {
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  source.buffer = buffer;
  source.loop = true;
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  gain.gain.value = 0;
  source.connect(filter).connect(gain);
  const pan =
    spatial && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) gain.connect(pan).connect(bus);
  else gain.connect(bus);
  source.start();
  return { source, filter, gain, pan };
}
function begin(kind) {
  voices = {
    engine: loop(motorBuffer(kind), "lowpass", 600),
    rival: loop(motorBuffer(1), "lowpass", 1100, 0.65, true),
    road: loop(noise, "bandpass", 340, 0.62),
    skid: loop(noise, "bandpass", 1300, 8),
    air: loop(noise, "lowpass", 440),
  };
}
export function stopSound() {
  if (voices)
    for (const { source, gain } of Object.values(voices)) {
      smooth(gain.gain, 0, 0.015);
      source.stop(ctx.currentTime + 0.09);
    }
  voices = last = null;
}
export function soundFrame(
  match,
  data,
  pose,
  hits,
  target,
  self,
  ground,
  cameraYaw,
) {
  if (!ctx || ctx.state !== "running" || document.hidden || muted || !volume) {
    if (voices) stopSound();
    return;
  }
  const { players, tick, round, end } = match;
  const i = target * 16,
    k = target * 8,
    driver = players[target],
    kind = driver.car >> 1;
  const speed = Math.hypot(data[i + 3], data[i + 4]),
    heading = data[i + 2];
  const slip = Math.abs(
    data[i + 3] * Math.cos(heading) - data[i + 4] * Math.sin(heading),
  );
  const key = data[i + 10],
    burn = pose[k + 5],
    lift = pose[k + 2],
    up = pose[k + 3];
  const throttle = key & 3 ? ((key >> 5) & 63 || 63) / 63 : 0;
  const rolling = Math.abs(pose[k]) > 1.05 || Math.abs(pose[k + 6]) > 1.05;
  const down = ground >= 0 && lift - ground < 0.19;
  const falling = ground < 0 && lift < -0.3;
  const out = !!data[16 * self + 11],
    silent = end || data[i + 11];
  if (last && last.round === round && !last.out && out)
    burst("noise", 1050, 76, 0.58, 0.67);
  if (!last || last.round !== round || last.target !== target) {
    stopSound();
    begin(kind);
    last = { target, round, up, down, gear: 0, crash: -1, until: driver.until };
  }
  const stage = Math.max(0, Math.ceil(-tick / 60));
  if (!end && stage !== last.stage && (stage || tick < 35)) {
    burst(
      "sine",
      stage ? 620 : 990,
      stage ? 620 : 990,
      0.21,
      stage ? 0.23 : 0.53,
    );
  }
  if (end && !last.end) {
    burst("noise", 260, 60, 0.55, 0.55);
    burst("sine", 160, 54, 0.36, 0.48);
  }
  if (driver.power && last.until !== driver.until) {
    burst("noise", 190, driver.power === 1 ? 4100 : 1700, 0.45, 0.55);
    burst("triangle", 210, driver.power === 2 ? 670 : 1100, 0.11, 0.26);
  }
  let strongest = 0;
  for (let j = 0; j < hits.length; j += 5) {
    const a = hits[j] * 16;
    const distance = Math.hypot(data[a] - data[i], data[a + 1] - data[i + 1]);
    strongest = Math.max(
      strongest,
      clamp(0.15 + hits[j + 3] * 0.086) / (1 + distance * 0.12),
    );
  }
  if (!last.down && down && last.up < -2)
    strongest = Math.max(strongest, clamp(-last.up * 0.088));
  if (strongest > 0.045 && ctx.currentTime - last.crash > 0.085) {
    impact(strongest);
    last.crash = ctx.currentTime;
  }
  const ratio = speed / data[i + 6] || 0;
  const gear = last.gear;
  if (ratio > [0.31, 0.53, 0.76, 1.04, Infinity][gear]) last.gear++;
  else if (gear && ratio < [0, 0.25, 0.46, 0.68, 0.94][gear]) last.gear--;
  const rev = clamp(
    2.08 * ratio - last.gear * 0.29 + 0.14 * throttle + 0.72 * burn,
  );
  const { engine, road, skid, air } = voices;
  const active = silent ? 0 : 1;
  // Share one spatial voice among nearby opponents, even in an eight-car pileup.
  const rival = voices.rival;
  let distance = 25,
    near = -1;
  for (let j = 0; j < players.length * 16; j += 16) {
    if (j === i || data[j + 11]) continue;
    const d = Math.hypot(
      data[j] - data[i],
      data[j + 1] - data[i + 1],
      pose[j / 2 + 2] - lift,
    );
    if (d < distance) {
      distance = d;
      near = j;
    }
  }
  if (near >= 0) {
    const dx = data[near] - data[i],
      dz = data[near + 1] - data[i + 1];
    const approach =
      (dx * (data[i + 3] - data[near + 3]) +
        dz * (data[i + 4] - data[near + 4])) /
      Math.max(1, distance);
    const pace = clamp(
      Math.hypot(data[near + 3], data[near + 4]) / 24 +
        pose[near / 2 + 5] * 0.65,
    );
    const pitch =
      (0.74 + pace * 2.2) *
      (1 + Math.max(-0.15, Math.min(0.15, approach / 340)));
    smooth(rival.source.playbackRate, pitch, 0.09);
    if (rival.pan)
      smooth(
        rival.pan.pan,
        (dz * Math.sin(cameraYaw) - dx * Math.cos(cameraYaw)) /
          Math.max(3, distance),
        0.07,
      );
  }
  smooth(rival.gain.gain, active * 0.19 * (1 - distance / 25) ** 2, 0.09);
  if (last.gear > gear && !silent) burst("noise", 410, 110, 0.14, 0.12);

  smooth(
    engine.source.playbackRate,
    0.66 + rev * [3.55, 2.52, 2.05][kind],
    0.094,
  );
  smooth(engine.filter.frequency, 430 + rev * 1150 + throttle * 960);
  smooth(
    engine.gain.gain,
    active * (falling ? 0.08 : 0.23 + throttle * 0.17 + ratio * 0.05),
  );
  smooth(
    road.gain.gain,
    active *
      (down ? clamp(ratio) * 0.19 + rolling * clamp(speed / 4) * 0.37 : 0),
  );
  const slide = Math.max(
    burn,
    clamp((slip - 1.6) / 5),
    key & 16 ? clamp(speed / 9) : 0,
  );
  smooth(
    skid.filter.frequency,
    1030 + slide * 480 + Math.sin(ctx.currentTime * 21) * 75,
  );
  smooth(skid.gain.gain, active * (down && !rolling ? slide * 0.56 : 0));
  smooth(air.gain.gain, active * (falling ? 0.64 : clamp(ratio) * 0.13));
  Object.assign(last, { stage, end, down, up, out, until: driver.until });
}
