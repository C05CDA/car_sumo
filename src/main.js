import { soundFrame, stopSound } from "./sound.js";
import { followDriver } from "./spectate.js";
import { mapRotation, arrowRotation, banksFor } from "./radar.js";
import { Orbit } from "./orbit.js";
import { powers, obstacles, resetDrops, updateDrops } from "./pickups.js";
import { poll } from "./controller.js";
import { edge, radii, outlines, spawn } from "./arenas.js";
import Peer from "peerjs";
import { networkOptions } from "./network.js";
import { render, colors, repair } from "./view.js";
const $ = (s) => document.querySelector(s);
const cars = [
  ["Viper GT", 1.22, 26, 17, 2.38, 0.84],
  ["Pulse R", 1.34, 24, 18, 2.12, 0.96],
  ["Bandit", 1.58, 22, 15, 2, 1.12],
  ["Havoc", 1.69, 21, 16, 1.9, 1.21],
  ["Titan", 2.12, 17, 12, 1.64, 1.5],
  ["Boulder", 1.96, 19, 13, 1.73, 1.39],
];
const classes = ["Super", "Muscle", "Heavy"];
const wasm = (
  await WebAssembly.instantiate(
    await (await fetch("./physics.wasm?v=12")).arrayBuffer(),
    {
      env: {
        abort() {
          throw Error("Physics error");
        },
      },
    },
  )
).instance.exports;
const attitude = new Float64Array(
  wasm.memory.buffer,
  wasm.attitudeBuffer(),
  64,
);
const data = new Float64Array(wasm.memory.buffer, wasm.buffer(), 128);
let hits = [],
  pending = [],
  far = false,
  orbit = new Orbit(),
  behind = false,
  cameraInput = { x: 0, y: 0, dt: 0 },
  dragging = false,
  pad = 0;
const contacts = new Float64Array(wasm.memory.buffer, wasm.impacts(), 1024);
const effects = new Int32Array(wasm.memory.buffer, wasm.effectBuffer(), 8);
const barriers = new Float64Array(wasm.memory.buffer, wasm.barrierBuffer(), 12);
$("#sensitivity").value = localStorage.cameraSpeed || 1;
$("#sensitivity").oninput = (e) => (localStorage.cameraSpeed = e.target.value);
$("#invert").checked = localStorage.invert === "1";
$("#invert").onchange = (e) => (localStorage.invert = +e.target.checked);
let cfg = {
  frequency: 8,
  duration: 7,
  types: [true, true, true],
  map: 0,
  rounds: 3,
  bots: 3,
  allowed: [true, true, true],
};
let connecting = false;
let people = [{ name: "Driver", slot: 0, car: 0 }],
  me = 0,
  peer,
  server,
  code = "",
  links = new Map(),
  match = null,
  keys = 0,
  timer,
  toast;
const allowed = () => cars.map((_, i) => i).filter((i) => cfg.allowed[i >> 1]);
const local = () => people.find((p) => p.slot === me);
const clean = (s) => String(s).trim().slice(0, 14) || "Driver";
function note(s) {
  $("output").textContent = s;
  $("output").hidden = false;
  clearTimeout(toast);
  toast = setTimeout(() => ($("output").hidden = true), 4200);
}
function broadcast(obj) {
  for (let c of links.values()) if (c.open) c.send(obj);
}
function sync() {
  if (!server) {
    cfg.bots = Math.min(8 - people.length, cfg.bots);
    for (let p of people) if (!allowed().includes(p.car)) p.car = allowed()[0];
    broadcast({ people, cfg });
  }
  let p = local(),
    [name, m, v, a, t, d] = cars[p.car];
  $("#category").textContent =
    classes[p.car >> 1].toUpperCase() +
    "     •     " +
    String(p.car + 1).padStart(2, "0") +
    " / 06";
  $("#model").textContent = name;
  $("#stats").innerHTML = ["SPEED", "POWER", "MASS", "ARMOR"]
    .map((s, i) => {
      let value = Math.round([v / 26, a / 18, m / 2.12, d / 1.5][i] * 100);
      return (
        "<div>" +
        s +
        "<b>" +
        value +
        '</b><progress max="100" value="' +
        value +
        '"></progress></div>'
      );
    })
    .join("");
  $("#frequency").value = cfg.frequency;
  $("#duration").value = cfg.duration;
  $("#powerRules").hidden = !cfg.frequency;
  $("#powerTypes").replaceChildren(
    ...powers.map(({ name, color, hint }, i) => {
      const label = document.createElement("label"),
        box = document.createElement("input");
      box.type = "checkbox";
      box.checked = cfg.types[i];
      box.disabled = !!server;
      box.onchange = () => {
        if (!box.checked && cfg.types.filter(Boolean).length === 1) {
          box.checked = true;
          note("Choose Off to disable all pickups");
          return;
        }
        cfg.types[i] = box.checked;
        sync();
      };
      label.style.color = color;
      label.append(box, name);
      const desc = document.createElement("span");
      desc.textContent = hint;
      label.append(desc);
      return label;
    }),
  );
  $("#map").selectedIndex = cfg.map;
  preview(cfg.map);
  $("#rounds").value = cfg.rounds;
  $("#bots").innerHTML = Array.from(
    { length: 9 - people.length },
    (_, i) => "<option>" + i + "</option>",
  ).join("");
  $("#bots").value = cfg.bots;
  $("#classes").innerHTML = classes
    .map(
      (s, i) =>
        '<button class="' +
        (cfg.allowed[i] ? "on" : "") +
        '">' +
        s +
        "</button>",
    )
    .join("");
  $("#classes").childNodes.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (!cfg.allowed[i] || cfg.allowed.filter(Boolean).length > 1)
          cfg.allowed[i] = !cfg.allowed[i];
        sync();
      }),
  );
  document
    .querySelectorAll("#settings select,#classes button")
    .forEach((e) => (e.disabled = !!server));
  $("#title").textContent = code ? "LOBBY • " + code : "MATCH SETUP";
  $("#status").textContent = code ? people.length + "/8" : "LOCAL";
  $("#host").textContent = server
    ? "LEAVE LOBBY"
    : code
      ? "COPY INVITE LINK"
      : "＋ CREATE ONLINE LOBBY";
  $("#start").textContent = server
    ? "WAITING FOR HOST"
    : code
      ? "START MATCH  ➜"
      : "PLAY SOLO  ➜";
  $("#start").disabled = !!server || connecting;
  $("#join").hidden = !!peer;
  $("#roster").replaceChildren();
  if (code)
    for (let q of people) {
      let row = document.createElement("div");
      row.style.color = colors[q.slot];
      row.textContent =
        q.name +
        (q.slot === 0 ? " ★" : "") +
        (q.slot === me ? " (you)" : "") +
        " · " +
        cars[q.car][0];
      $("#roster").append(row);
    }
  if (!match) render([p], null, cfg.map, radii[cfg.map]);
}
function choose(delta) {
  let list = allowed(),
    car = list[(list.indexOf(local().car) + delta + list.length) % list.length];
  if (server) return server.send({ car });
  local().car = car;
  sync();
}
$("#next").onclick = () => choose(1);
$("#prev").onclick = () => choose(-1);
$("#map").onchange = (e) => {
  cfg.map = e.target.selectedIndex;
  sync();
};
for (let k of ["bots", "rounds", "frequency", "duration"])
  $("#" + k).onchange = (e) => {
    cfg[k] = +e.target.value;
    sync();
  };
$("#name").value = localStorage.driver || "Driver";
$("#name").oninput = (e) => {
  let name = clean(e.target.value);
  localStorage.driver = name;
  if (server) return server.send({ name });
  local().name = name;
  sync();
};
$("#name").oninput({ target: $("#name") });
const base = location.href.split("#")[0];

async function connect(room) {
  if (connecting || peer || match) return;
  if (room !== undefined && !/^[A-Z2-9]{6}$/.test(room))
    return note("Enter a six-character lobby code");
  if (!window.RTCPeerConnection)
    return note("WebRTC unavailable • enable it in your browser");
  connecting = true;
  $("#host").disabled = $("#join").disabled = $("#start").disabled = true;
  $("#host").textContent = "CONNECTING…";
  const id =
    room ||
    Array.from(
      crypto.getRandomValues(new Uint8Array(6)),
      (x) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x % 32],
    ).join("");
  const opts = await networkOptions(import.meta.env.VITE_SIGNAL_PORT);
  const client = new Peer(room ? undefined : "overdrop-" + id, opts);
  peer = client;
  let timeout,
    reconnectAttempts = 0;
  function fail(reason) {
    if (peer !== client) return;
    clearTimeout(timeout);
    connecting = false;
    peer = server = null;
    code = "";
    me = 0;
    client.destroy();
    $("#host").disabled = $("#join").disabled = $("#start").disabled = false;
    sync();
    note(reason);
  }
  timeout = setTimeout(
    () => fail("Lobby service unreachable • check your connection"),
    15000,
  );
  function ready() {
    clearTimeout(timeout);
    connecting = false;
    code = id;
    $("#host").disabled = $("#join").disabled = false;
    sync();
  }
  client.on("error", (e) => {
    if (peer !== client) return;
    if (code) return note("Network error • " + e.type);
    if (e.type === "peer-unavailable")
      return fail("Lobby not found • check code and host connection");
    fail("Could not connect • " + e.type);
  });
  // Signaling may drop while an existing driver's data channel stays healthy.
  // Restore the same host ID so later guests can still use the invite.
  client.on("disconnected", () => {
    if (peer !== client || room || !code) return;
    note("Lobby service disconnected • reconnecting");
    setTimeout(
      () => {
        if (peer === client && client.disconnected && !client.destroyed)
          client.reconnect();
      },
      Math.min(15000, 1000 * 2 ** reconnectAttempts++),
    );
  });
  client.on("open", () => {
    if (peer !== client) return;
    reconnectAttempts = 0;
    if (code) return note("Lobby service reconnected");
    if (!room) {
      cfg.bots = 0;
      ready();
      return;
    }
    clearTimeout(timeout);
    $("#host").textContent = "JOINING HOST…";
    const blocked = "No route to host • try another network";
    timeout = setTimeout(() => fail(blocked), 30000);
    const conn = client.connect("overdrop-" + id, { reliable: true });
    if (!conn) return fail("Lobby service disconnected • retry");
    conn.on("error", () => {
      if (!code) fail(blocked);
    });
    conn.on("open", () => {
      if (peer !== client) return;
      clearTimeout(timeout);
      timeout = setTimeout(
        () => fail("Host did not respond • ask them to reopen the game tab"),
        12000,
      );
      conn.send({ name: local().name });
    });
    conn.on("data", (msg) => {
      if (peer !== client) return;
      if (msg.reject) return fail(msg.reject);
      if (msg.slot) {
        me = msg.slot;
        server = conn;
      }
      if (msg.people) {
        if (match) finish();
        people = msg.people;
        cfg = msg.cfg;
        ready();
      }
      if (msg.match) {
        if (!match) begin(msg.match);
        if (match.round !== msg.match.round) {
          repair();
          orbit = new Orbit();
        }
        match = msg.match;
        data.set(msg.frame);
        if (msg.attitude) attitude.set(msg.attitude);
        hits.push(...msg.hits);
      }
    });
    conn.on("close", () => {
      if (server === conn) {
        alert("Host disconnected");
        location.replace(base);
        location.reload();
      }
    });
  });
  if (room) return;
  client.on("connection", (conn) => {
    let slot;
    conn.on("error", () => {
      if (slot === undefined && !match)
        note("A guest could not reach you • ask them to retry");
    });
    conn.on("open", () => {
      if (match || people.length >= 8) {
        conn.send({ reject: "Lobby full or match in progress" });
        return;
      }
      slot = Array.from({ length: 8 }, (_, i) => i).find(
        (i) => !people.some((p) => p.slot === i),
      );
      links.set(slot, conn);
      people.push({ slot, name: "Driver", car: allowed()[0] });
      conn.send({ slot });
      sync();
    });
    conn.on("data", (msg) => {
      if (links.get(slot) !== conn || !msg) return;
      if (match) {
        let p = match.players.find((q) => q.slot === slot);
        if (p && Number.isInteger(msg.keys)) p.keys = msg.keys & 131071;
        return;
      }
      let p = people.find((q) => q.slot === slot);
      if (typeof msg.name === "string") p.name = clean(msg.name);
      else if (allowed().includes(msg.car)) p.car = msg.car;
      else return;
      sync();
    });
    conn.on("close", () => {
      if (links.get(slot) !== conn) return;
      links.delete(slot);
      people = people.filter((p) => p.slot !== slot);
      if (match) match.players.find((q) => q.slot === slot).gone = true;
      else sync();
    });
  });
}
$("#host").onclick = async () => {
  if (server) {
    location.replace(base);
    location.reload();
    return;
  }
  if (!code) return connect();
  const invite = new URL(base);
  invite.searchParams.delete("graphics");
  const link = invite.href + "#" + code;
  try {
    await navigator.clipboard.writeText(link);
    note("Invite link copied");
  } catch {
    prompt("Invite link", link);
  }
};
$("#join").onclick = () => $("dialog").showModal();
$("#cancel").onclick = () => $("dialog").close();
$("form").onsubmit = (e) => {
  e.preventDefault();
  $("dialog").close();
  connect($("form input").value.trim().split("#").pop().toUpperCase());
};
if (location.hash.length > 1) connect(location.hash.slice(1).toUpperCase());
function begin(m) {
  $("#atlas").close();
  $("#audioSettings").close();
  repair();
  hits = [];
  pending = [];
  orbit = new Orbit();
  match = m;
  keys = 0;
  pad = 0;
  $("main").hidden = true;
  $("#game").hidden = false;
  $("#scores").replaceChildren(
    ...m.players.map((p) => {
      const row = document.createElement("div"),
        name = document.createElement("span"),
        score = document.createElement("b");
      row.style.borderColor = colors[p.slot];
      name.textContent = p.name + (p.slot === me ? "  • YOU" : "");
      row.append(name, score);
      return row;
    }),
  );
  $("#labels").replaceChildren(
    ...m.players.map((p) => {
      let el = document.createElement("span");
      el.style.borderLeft = "3px solid " + colors[p.slot];
      el.textContent = p.name + (p.slot === me ? " • YOU" : "");
      return el;
    }),
  );
}
function finish() {
  stopSound();
  repair();
  clearInterval(timer);
  match = null;
  keys = 0;
  $("#game").hidden = true;
  $("main").hidden = false;
  if (!server) sync();
}
function reset() {
  repair();
  hits = [];
  pending = [];
  data.fill(0);
  match.round++;
  match.tick = -180;
  match.end = 0;
  wasm.resetMotion();
  for (const p of match.players) p.rack = p.lean = p.dive = 0;
  resetDrops(match, cfg);
  match.r = radii[cfg.map];
  orbit = new Orbit();
  match.players.forEach((p, i) => {
    const k = i * 16,
      [x, z] = spawn(cfg.map, match.players.length, i);
    data.set(
      [x, z, Math.atan2(-x, -z), 0, 0, ...cars[p.car].slice(1), 0, +!!p.gone],
      k,
    );
  });
}
function bot(i) {
  let x = data[i],
    z = data[i + 1],
    a = data[i + 2],
    dist = Infinity,
    dx = -x,
    dz = -z;
  const clearance = match.r * (1 - edge(cfg.map, x / match.r, z / match.r));
  if (clearance > 4)
    for (let j = 0; j < match.players.length * 16; j += 16) {
      if (j === i || data[j + 11]) continue;
      let u = data[j] - x,
        v = data[j + 1] - z,
        h = Math.hypot(u, v);
      if (h < dist) {
        dist = h;
        dx = u;
        dz = v;
      }
    }
  let delta = Math.atan2(dx, dz) - a;
  let angle = Math.atan2(Math.sin(delta), Math.cos(delta));
  let reverse = Math.abs(angle) > 2.1;
  let movingBack = data[i + 3] * Math.sin(a) + data[i + 4] * Math.cos(a) < -0.3;
  return (
    (reverse ? 2 : 1) |
    (Math.abs(angle) < 0.07 ? 0 : angle > 0 !== movingBack ? 4 : 8)
  );
}
function tick() {
  if (match.end) {
    if (--match.end === 0) {
      if (match.round === cfg.rounds) return finish();
      reset();
    }
  } else if (++match.tick >= 0) {
    match.r = Math.max(
      0.2,
      radii[cfg.map] - Math.max(0, match.tick - 2400) / 135,
    );
    match.players.forEach((p, i) => {
      if (p.gone) data[i * 16 + 11] = 1;
      data[i * 16 + 10] = p.bot
        ? bot(i * 16)
        : p.slot === 0
          ? keys | pad
          : p.keys || 0;
    });
    updateDrops(match, cfg, data, attitude, wasm);
    barriers.fill(0);
    obstacles(cfg.map, match.r).forEach(({ x, z, size }, i) =>
      barriers.set([x, z, size], 3 * i),
    );
    match.players.forEach((p, i) => (effects[i] = p.power));
    wasm.step(match.players.length, cfg.map, match.r);
    match.players.forEach((p, i) => {
      p.rack = wasm.steering(i);
      p.lean = wasm.lean(i);
      p.dive = wasm.dive(i);
    });
    if (wasm.size()) {
      let list = contacts.subarray(0, wasm.size());
      hits.push(...list);
      pending.push(...list);
    }
    let alive = match.players.filter((p, i) => !data[i * 16 + 11]);
    const falling = match.players.some(
      (_, i) => !data[i * 16 + 11] && attitude[i * 8 + 2] < -0.5,
    );
    if (alive.length <= 1 && !falling) {
      match.winner = alive[0]?.name || "";
      if (alive.length) alive[0].wins++;
      match.end = match.round === cfg.rounds ? 360 : 180;
    }
  }
  if ((match.end || match.tick) % 3 === 0) {
    broadcast({
      match,
      hits: pending,
      attitude: Array.from(attitude.subarray(0, match.players.length * 8)),
      frame: Array.from(data.slice(0, match.players.length * 16)),
    });
    pending = [];
  }
}
let watching = -1;
function cycleDriver(direction) {
  if (!match) return;
  const self = match.players.findIndex((p) => p.slot === me);
  if (self >= 0 && data[self * 16 + 11])
    watching = followDriver(
      data,
      match.players.length,
      self,
      watching,
      direction,
    );
}
$("#watchPrev").onclick = () => cycleDriver(-1);
$("#watchNext").onclick = () => cycleDriver(1);
function paint() {
  const { players, r, round, end, tick, winner } = match;
  let idx = players.findIndex((p) => p.slot === me),
    k = idx * 16;
  const target = followDriver(data, players.length, idx, watching);
  watching = target === idx ? -1 : target;
  const j = target * 16;
  const camera = orbit.step(
    target,
    data[j + 2],
    Math.hypot(data[j + 3], data[j + 4]),
    cameraInput.x,
    cameraInput.y,
    cameraInput.dt,
    +$("#sensitivity").value,
    dragging,
  );
  if (behind || cameraInput.rear) camera.yaw = data[j + 2] + Math.PI;
  radar(players, target, r, camera.yaw);
  soundFrame(
    match,
    data,
    attitude,
    hits,
    target,
    idx,
    wasm.surface(cfg.map, r, data[j], data[j + 1]),
    camera.yaw,
  );
  const driver = players[target],
    power = powers[driver.power - 1];
  $("#bonus").hidden = !power || !!data[j + 11];
  if (power) {
    $("#bonus").style.color = power.color;
    $("#bonus").textContent =
      power.name.toUpperCase() +
      "  •  " +
      Math.ceil((driver.until - tick) / 60) +
      "s";
  }
  render(
    players,
    data,
    cfg.map,
    r,
    $("#labels").children,
    hits,
    target,
    far,
    camera,
    attitude,
    wasm,
    match.drops,
  );
  hits = [];
  const wear = Math.min(
    100,
    Math.round(
      (data[j + 12] + data[j + 13] + data[j + 14] + data[j + 15]) * 50,
    ),
  );
  const out = !!data[k + 11];
  $("#speed").textContent = Math.round(
    Math.hypot(data[j + 3], data[j + 4]) * 3.6,
  );
  $("#wear").value = wear;
  $("#percent").textContent = wear + "%";
  $("#damage").classList.toggle("critical", wear > 65);
  const alert = $("#alert");
  alert.textContent = out
    ? ""
    : attitude[idx * 8 + 5] > 0.2
      ? "BURNOUT"
      : Math.abs(attitude[idx * 8]) > 1.7
        ? "ROLLING"
        : "";
  let alive = 0;
  players.forEach((p, i) => {
    const row = $("#scores").children[i],
      eliminated = !!data[i * 16 + 11];
    if (!eliminated) alive++;
    row.classList.toggle("eliminated", eliminated);
    row.lastChild.textContent = p.wins;
  });
  $("#game").classList.toggle("watching", out);
  $("#spectator").hidden = !out || alive === 0;
  $("#watchPrev").disabled = $("#watchNext").disabled = alive < 2;
  if (out && alive) $("#watchName").textContent = driver.name;
  $("#hud").textContent =
    "ROUND " + round + " / " + cfg.rounds + "     •     " + alive + " LEFT";
  let msg =
    tick < 0
      ? Math.ceil(-tick / 60)
      : tick < 44
        ? "GO!"
        : tick > 2260 && tick < 2440
          ? "ROOF SHRINKING"
          : "";
  if (!out && attitude[idx * 8 + 2] < -1) alert.textContent = "FALLING";
  else if (!msg && !out && edge(cfg.map, data[k] / r, data[k + 1] / r) > 0.89)
    alert.textContent = "EDGE!";
  if (end) {
    msg = winner ? winner + " wins the round" : "Draw";
    if (round === cfg.rounds && end < 240) {
      let max = Math.max(...players.map((p) => p.wins));
      let best = players.filter((p) => p.wins === max);
      msg = best.length === 1 ? best[0].name + " wins the match" : "Match tied";
    }
  }
  $("#message").textContent = msg;
}
$("#start").onclick = () => {
  if (server || match || connecting) return;
  let players = people.map((p) => ({ ...p, wins: 0 }));
  if (players.length + cfg.bots < 2)
    return note("Invite a friend or add a bot rival");
  for (let i = 0; i < cfg.bots; i++)
    players.push({
      slot: Array.from({ length: 8 }, (_, i) => i).find(
        (n) => !players.some((p) => p.slot === n),
      ),
      name: ["Rex", "Nova", "Ash", "Hex", "Jet", "Ivy", "Max"][i],
      car: allowed()[(i * 5 + 1) % allowed().length],
      bot: true,
      wins: 0,
    });
  begin({ players, round: 0 });
  reset();
  let last = performance.now(),
    lag = 0;
  timer = setInterval(() => {
    let now = performance.now();
    lag += Math.min(250, now - last);
    last = now;
    while (match && lag >= 1000 / 60) {
      lag -= 1000 / 60;
      tick();
    }
  }, 1000 / 60);
};
$("#exit").onclick = () => {
  if (server) {
    location.replace(base);
    location.reload();
  } else finish();
};
function input(k, down) {
  if (!match) return;
  keys = down ? keys | k : keys & ~k;
  if (server?.open) server.send({ keys: keys | pad });
}
for (let event of ["keydown", "keyup"])
  addEventListener(event, (e) => {
    if (
      match &&
      watching >= 0 &&
      event === "keydown" &&
      ["KeyA", "ArrowLeft", "KeyD", "ArrowRight"].includes(e.code)
    ) {
      e.preventDefault();
      if (!e.repeat)
        cycleDriver(e.code === "KeyA" || e.code === "ArrowLeft" ? -1 : 1);
      return;
    }
    let k = {
      Space: 16,
      KeyW: 1,
      ArrowUp: 1,
      KeyS: 2,
      ArrowDown: 2,
      KeyA: 4,
      ArrowLeft: 4,
      KeyD: 8,
      ArrowRight: 8,
    }[e.code];
    if (k && match) {
      e.preventDefault();
      if (!e.repeat) input(k, event === "keydown");
    }
  });
onblur = () => {
  input(31, false);
  behind = dragging = false;
  orbit = new Orbit();
};
for (let b of document.querySelectorAll("#touch button")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    input(+b.dataset.key, true);
  };
  b.onlostpointercapture = () => input(+b.dataset.key, false);
}
onresize = () => {
  if (!match) render([local()], null, cfg.map, radii[cfg.map]);
};
function cameraMode() {
  far = !far;
}
$("#camera").onclick = cameraMode;
addEventListener("keydown", (e) => {
  if (e.code === "KeyC" && !e.repeat) cameraMode();
});
addEventListener("keydown", (e) => {
  if (e.code === "KeyQ") behind = true;
});
addEventListener("keyup", (e) => {
  if (e.code === "KeyQ") behind = false;
});
addEventListener("contextmenu", (e) => e.preventDefault(), true);
addEventListener("pointercancel", () => (dragging = false));
addEventListener("pointerdown", (e) => {
  if (match && e.button === 0 && !e.target.closest("button")) dragging = true;
});
addEventListener("pointerup", () => (dragging = false));
addEventListener("pointermove", (e) => {
  if (dragging) orbit.drag(e.movementX, e.movementY);
});
let held = [],
  previous = 0;
function radar(players, target, r, heading) {
  const canvas = $("#radar"),
    c = canvas.getContext("2d"),
    a = heading;
  c.clearRect(0, 0, 180, 180);
  c.save();
  c.translate(90, 90);
  c.rotate(mapRotation(a));
  c.beginPath();
  for (let [x, z] of outlines[cfg.map]) c.lineTo(-x * 58, -z * 58);
  c.closePath();
  c.fillStyle = "#566269d9";
  c.fill();
  c.strokeStyle = "#fff0ca";
  c.lineWidth = 2;
  c.stroke();
  for (const { x, z, scale, across } of banksFor(wasm, cfg.map, r)) {
    c.save();
    c.translate((-x * 58) / r, (-z * 58) / r);
    if (across) c.rotate(Math.PI / 2);
    const unit = (58 * scale) / r;
    c.fillStyle = "#f2bc53";
    c.fillRect(-3 * unit, -5 * unit, 6 * unit, 10 * unit);
    c.restore();
  }
  for (const post of obstacles(cfg.map, r)) {
    c.fillStyle = "#151415";
    c.beginPath();
    c.arc((-post.x * 58) / r, (-post.z * 58) / r, (post.size * 58) / r, 0, 7);
    c.fill();
  }
  for (const item of match.drops || []) {
    c.fillStyle = powers[item.type - 1].color;
    c.beginPath();
    c.arc((-item.x * 58) / r, (-item.z * 58) / r, 4.6, 0, 7);
    c.fill();
  }
  players.forEach((p, i) => {
    if (data[i * 16 + 11]) return;
    c.save();
    c.translate((-data[i * 16] * 58) / r, (-data[i * 16 + 1] * 58) / r);
    c.rotate(arrowRotation(data[i * 16 + 2]));
    c.fillStyle = i === target ? "white" : colors[p.slot];
    c.lineWidth = 2.3;
    c.strokeStyle = "#131412";
    c.beginPath();
    c.moveTo(0, -12);
    c.lineTo(7, 7);
    c.lineTo(0, 4);
    c.lineTo(-7, 7);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
  });
  c.restore();
}
function frame() {
  requestAnimationFrame(frame);
  const g = poll();
  if (g) {
    const edge = (i) => g.buttons[i] && !held[i];
    if (edge(5)) cameraMode();
    if (match && watching >= 0) {
      if (edge(8)) cycleDriver(-1);
      if (edge(9)) cycleDriver(1);
    }
    if (!match && !$("dialog[open]")) {
      if (edge(8)) choose(-1);
      if (edge(9)) choose(1);
      if (edge(7)) $("#start").click();
    }
  }
  held = g?.buttons || [];
  if (!match) return;
  const now = performance.now(),
    dt = Math.min(0.09, (now - previous) / 1000);
  previous = now;
  cameraInput = {
    x: g?.look || 0,
    y: (g?.tilt || 0) * ($("#invert").checked ? -1 : 1),
    dt,
    rear: g?.buttons[6],
  };
  const next = watching >= 0 ? 0 : g?.keys || 0;
  if (next !== pad) {
    pad = next;
    if (server?.open) server.send({ keys: keys | pad });
  }
  paint();
}
frame();

function preview(map) {
  const button = $("#layout"),
    name = $("#map").options[map].text;
  if (button.dataset.map === String(map)) return;
  button.dataset.map = map;
  const r = radii[map],
    points = outlines[map];
  const polygon = points.map(([x, z]) => [-x * r, -z * r].join(",")).join(" ");
  const ramps = banksFor(wasm, map, r)
    .map(
      ({ x, z, across, scale }) =>
        `<g transform="translate(${-x} ${-z}) rotate(${across ? 90 : 0}) scale(${scale})"><rect x="-4" y="-6" width="8" height="12" rx="1" fill="#ffb632"/><path d="M-3 -4L0 -1L3 -4M-3 4L0 1L3 4" stroke="#63310b" fill="none"/></g>`,
    )
    .join("");
  const posts = obstacles(map, r)
    .map(
      ({ x, z, size }) =>
        `<circle cx="${-x}" cy="${-z}" r="${size}" fill="#ff735b" stroke="#411f1d" stroke-width=".55"/>`,
    )
    .join("");
  const svg = `<svg viewBox="-${r + 5} -${r + 5} ${2 * r + 10} ${2 * r + 10}" aria-hidden="true"><polygon points="${polygon}" fill="#40717d90" stroke="#abe7ee" stroke-width="1.25"/><path d="M-3 0H3 M0 -3V3" stroke="#fff9" stroke-width=".7"/>${ramps}${posts}</svg>`;
  button.innerHTML = svg + "<span>PREVIEW +</span>";
  button.setAttribute("aria-label", "Preview " + name);
  $("#arenaName").textContent = name;
  $("#plan").innerHTML = svg;
  $("#dimensions").textContent =
    2 * r +
    " × " +
    Math.round(2 * r * Math.max(...points.map((p) => p[1]))) +
    " m";
  $("#route").textContent = [
    "Square parking deck. Use the open corners to line up a side hit.",
    "Circular helipad. Every push away from the center brings the edge closer.",
    "Two piers meet across a narrow central span. Catch rivals as they cross.",
    "Four arms meet at the crossroads. Watch the inside corners when turning.",
    "An octagonal platform above the canyon. The cut corners shorten diagonal escapes.",
    "Two wide starting areas above the lake. The ramps flank the narrow middle lane.",
    "A hexagonal offshore deck. Race down the center or push rivals toward the narrow tips.",
  ][map];
}
$("#layout").onclick = () => $("#atlas").showModal();
$("#closeMap").onclick = () => $("#atlas").close();
