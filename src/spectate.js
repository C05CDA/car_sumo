// Match snapshots keep player order. Only the local viewer owns the selection.
export function followDriver(state, count, self, current, direction = 0) {
  const active = (i) => i >= 0 && i < count && !state[i * 16 + 11];
  if (active(self)) return self;
  if (!direction && active(current)) return current;
  const step = direction || 1;
  let index =
    current >= 0 && current < count ? current : step > 0 ? count - 1 : 0;
  for (let n = 0; n < count; n++) {
    index = (index + step + count) % count;
    if (active(index)) return index;
  }
  return self;
}
