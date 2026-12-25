export const powers = [
  {
    name: "Nitro",
    color: "#ff9c32",
    icon: "»",
    hint: "Faster acceleration and top speed",
  },
  {
    name: "Shield",
    color: "#33ceff",
    icon: "⬡",
    hint: "Less damage and knockback",
  },
  { name: "Grip", color: "#85ef79", icon: "✚", hint: "More traction in turns" },
];
// All random choices and collision checks happen only on the host.
export function resetDrops(match, config) {
  match.drops = [];
  match.nextDrop = 0;
  for (const player of match.players) {
    player.power = 0;
    player.until = 0;
  }
}
export function updateDrops(
  match,
  config,
  data,
  pose,
  physics,
  random = Math.random,
) {
  const { tick, players, r } = match;
  if (!config.frequency) return;
  const clear = (x, z) =>
    Math.hypot(x, z) < 1.5 * r &&
    [
      [0, 0],
      [2.5, 0],
      [-2.5, 0],
      [0, 2.5],
      [0, -2.5],
    ].every(
      ([dx, dz]) => physics.surface(config.map, r, x + dx, z + dz) === 0,
    ) &&
    !obstacles(config.map, r).some(
      (o) => Math.hypot(x - o.x, z - o.z) < o.size + 2,
    );
  match.drops = match.drops.filter((d) => d.expires > tick && clear(d.x, d.z));
  if (tick >= match.nextDrop && r > 8) {
    const types = config.types.map((v, i) => (v ? i + 1 : 0)).filter(Boolean);
    const cap = Math.min(5, Math.ceil(players.length / 2) + 1);
    const count = tick === 0 ? Math.min(cap, 2) : 1;
    for (let j = 0; j < count && match.drops.length < cap; j++) {
      for (let attempt = 0; attempt < 48; attempt++) {
        const x = (random() - 0.5) * r * 1.55,
          z = (random() - 0.5) * r * 1.55;
        if (
          !clear(x, z) ||
          match.drops.some((d) => Math.hypot(x - d.x, z - d.z) < 7) ||
          players.some(
            (p, i) =>
              !data[i * 16 + 11] &&
              Math.hypot(x - data[i * 16], z - data[i * 16 + 1]) < 5,
          )
        )
          continue;
        match.drops.push({
          x,
          z,
          type: types[Math.floor(random() * types.length)],
          expires: tick + 1200,
        });
        break;
      }
    }
    match.nextDrop =
      tick + Math.round(config.frequency * 60 * (0.75 + random() * 0.5));
  }
  for (const p of players) if (p.until <= tick) p.power = 0;
  match.drops = match.drops.filter((d) => {
    let closest = -1,
      dist = 1.98;
    players.forEach((p, i) => {
      if (p.power || data[i * 16 + 11] || Math.abs(pose[i * 8 + 2]) > 1.3)
        return;
      const gap = Math.hypot(d.x - data[i * 16], d.z - data[i * 16 + 1]);
      if (gap < dist) {
        dist = gap;
        closest = i;
      }
    });
    if (closest < 0) return true;
    players[closest].power = d.type;
    players[closest].until = tick + config.duration * 60;
    return false;
  });
}
// Normalized positions keep the barriers and their radar markers in sync.
const layouts = [
  [
    [-0.49, 0.29],
    [0.49, -0.29],
    [-0.49, -0.29],
    [0.49, 0.29],
  ],
  [
    [-0.34, 0.38],
    [0.34, -0.38],
  ],
  [
    [-0.46, -0.27],
    [-0.46, 0.27],
    [0.46, -0.27],
    [0.46, 0.27],
  ],
  [
    [-0.14, 0.43],
    [0.14, -0.43],
    [-0.43, -0.14],
    [0.43, 0.14],
  ],
  [
    [-0.46, 0.18],
    [0.46, -0.18],
    [0, 0.24],
    [0, -0.24],
  ],
  [
    [-0.45, 0.42],
    [0.45, -0.42],
    [-0.17, -0.3],
    [0.17, 0.3],
  ],
  [
    [-0.52, 0],
    [0.52, 0],
    [0, 0.32],
    [0, -0.32],
  ],
];
export function obstacles(map, r) {
  const size =
    Math.max(0, Math.min(1, (r - 16) / 12)) *
    [1.75, 2.05, 1.55, 1.5, 1.9, 1.65, 1.8][map];
  return size
    ? layouts[map].map(([x, z]) => ({ x: x * r, z: z * r, size }))
    : [];
}
