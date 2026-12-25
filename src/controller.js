// Read the device that actually changed, including pads connected before page load.
const $ = (s) => document.querySelector(s);
const dialog = $("#controls"),
  pick = $("#device"),
  status = $("#padStatus"),
  readout = $("#readout");
const actions = [
  "Accelerate",
  "Brake / reverse",
  "Left",
  "Right",
  "Handbrake",
  "Change camera",
  "Look back",
  "Start",
  "Previous car",
  "Next car",
  "Look left",
  "Look right",
  "Look up",
  "Look down",
];
let selected,
  active,
  previous = new Map(),
  binding = -1,
  rest,
  profile = {},
  padId,
  blocked = false;
const level = (b) =>
  typeof b === "number" ? b : b?.value || (b?.pressed ? 1 : 0);
function sample(p) {
  return [...Array.from(p.buttons, level), ...p.axes];
}
function select(p) {
  padId = p?.id;
  binding = -1;
  profile = JSON.parse(localStorage.getItem("controller:" + padId) || "{}");
  draw();
}
function draw() {
  $("#bind").replaceChildren(
    ...actions.map((name, i) => {
      const b = document.createElement("button"),
        m = profile[i];
      b.textContent =
        binding === i
          ? "Move or press…"
          : name +
            (m
              ? " · " + (m.button != null ? "B" + m.button : "A" + m.axis)
              : "");
      b.disabled = !padId;
      b.onclick = () => {
        binding = i;
        rest = previous.get(active);
        draw();
      };
      return b;
    }),
  );
}
pick.onchange = () => {
  selected = pick.value === "" ? undefined : +pick.value;
  active = selected;
  binding = -1;
};
$("#controller").onclick = () => {
  draw();
  dialog.showModal();
};
$("#closePad").onclick = () => dialog.close();
dialog.onclose = () => (binding = -1);
$("#defaults").onclick = () => {
  profile = {};
  binding = -1;
  localStorage.removeItem("controller:" + padId);
  draw();
};
function value(p, m) {
  if (m.button != null) return level(p.buttons[m.button]);
  return Math.max(
    0,
    Math.min(1, ((p.axes[m.axis] ?? m.base) - m.base) / m.range),
  );
}
export function poll() {
  let pads = [];
  try {
    if (!navigator.getGamepads) blocked = true;
    else
      pads = Array.from(navigator.getGamepads()).filter(
        (p) => p && p.connected !== false,
      );
  } catch {
    blocked = true;
  }
  if (!pads.some((p) => p.index === selected)) selected = undefined;
  if (!pads.some((p) => p.index === active)) active = pads[0]?.index;
  for (const p of pads) {
    const values = sample(p),
      old = previous.get(p.index);
    if (
      selected == null &&
      binding < 0 &&
      values.some(
        (v, i) => Math.abs(v) > 0.12 && Math.abs(v - (old?.[i] ?? 0)) > 0.025,
      )
    )
      active = p.index;
    previous.set(p.index, values);
  }
  const p = pads.find((p) => p.index === active);
  if (p?.id !== padId) select(p);
  const name =
    p?.id ||
    (blocked
      ? "Gamepad access unavailable. Open the HTTPS game directly in Chrome or Firefox."
      : "No pad detected. Click this page, then press a controller button.");
  if (status.textContent !== name) status.textContent = name;
  const label = p ? "PAD " + (active + 1) + " ✓" : "CONTROLLER";
  if ($("#controller").textContent !== label)
    $("#controller").textContent = label;
  if (dialog.open) {
    const devices = pads.map((p) => p.index + " " + p.id).join("|");
    if (pick.dataset.devices !== devices) {
      pick.dataset.devices = devices;
      pick.replaceChildren(
        new Option("Auto • last active", ""),
        ...pads.map((p) => new Option(p.index + 1 + " · " + p.id, p.index)),
      );
      pick.value = selected ?? "";
    }
    if (!p) {
      readout.textContent = "";
      return;
    }
    const values = sample(p),
      n = p.buttons.length;
    readout.textContent =
      "Buttons " +
      values
        .slice(0, n)
        .flatMap((v, i) => (v > 0.1 ? [i] : []))
        .join(" ") +
      "   /   Axes " +
      Array.from(p.axes, (v) => v.toFixed(2)).join(" ");
    if (binding >= 0 && rest) {
      const i = values.findIndex((v, i) =>
        i < n ? v > 0.55 && rest[i] < 0.3 : Math.abs(v - rest[i]) > 0.6,
      );
      if (i >= 0) {
        const base = rest[i],
          sign = Math.sign(values[i] - base);
        profile[binding] =
          i < n ? { button: i } : { axis: i - n, base, range: sign - base };
        localStorage.setItem("controller:" + padId, JSON.stringify(profile));
        binding = -1;
        draw();
      }
    }
    return;
  }
  if (!p) return;
  const b = (i) => level(p.buttons[i]),
    x = p.axes[0] || 0;
  const axis = (i) =>
    p.mapping === "standard" &&
    !Object.values(profile).some((m) => m.axis === i)
      ? p.axes[i] || 0
      : 0;
  const defaults = [
    Math.max(b(7), b(0), b(12)),
    Math.max(b(6), b(1), b(13)),
    Math.max(-x, b(14)),
    Math.max(x, b(15)),
    Math.max(b(5), b(2)),
    b(3),
    b(11),
    Math.max(b(9), b(0)),
    Math.max(b(4), b(14)),
    Math.max(b(5), b(15)),
    Math.max(0, -axis(2)),
    Math.max(0, axis(2)),
    Math.max(0, -axis(3)),
    Math.max(0, axis(3)),
  ];
  let values = defaults.map((v, i) => (profile[i] ? value(p, profile[i]) : v));
  const [gas, brake, left, right, lock] = values;
  const steer = right - left;
  const keys =
    (gas > 0.1 ? 1 : 0) |
    (brake > 0.1 ? 2 : 0) |
    (steer < -0.14 ? 4 : 0) |
    (steer > 0.14 ? 8 : 0) |
    (lock > 0.2 ? 16 : 0) |
    (Math.max(gas, brake) > 0.1
      ? Math.round(63 * Math.max(gas, brake)) << 5
      : 0) |
    (Math.abs(steer) > 0.14 ? Math.round(Math.abs(steer) * 63) << 11 : 0);
  return {
    keys,
    buttons: values.map((v) => v > 0.5),
    look: values[11] - values[10],
    tilt: values[13] - values[12],
  };
}
