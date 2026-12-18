/* Afterlight. Deterministic drawings in a 1440 × 900 space. Each mark carries
   its own pigment, focus, amplitude, phase and speed. Only the clock moves. */

export function ink(seed, capacity) {
  const { max, min, PI } = Math;
  const tau = PI * 2,
    clamp = (a) => max(0, min(a, 1));
  let state = (6877 + seed * 7919) >>> 0;
  function r() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  }
  const range = (a, b) => a + r() * (b - a);
  const n = () => (r() + r() + r() + r() - 2) * 1.78;
  const pick = (list) => list[Math.floor(r() * list.length)];
  const colour = (hex) => [hex >> 16, (hex >> 8) & 255, hex & 255];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const ice = colour(0x90deff),
    silver = colour(0xe2f3ff),
    blue = colour(0x5f8ae5),
    iris = colour(0xa196fa);
  const gold = colour(0xe7aa68),
    shell = colour(0xffd3b5),
    ivory = colour(0xfff5da),
    rose = colour(0xf68882);
  const stride = 12;
  let data = new Float32Array(capacity * stride),
    used = 0;
  // Negative sizes aren't meaningful. Very faint marks disappear in an 8-bit buffer.
  function dot(x, y, d, a, c, kind = 0, ax = 0, ay = 0, phase = 0, freq = 0) {
    if (a < 0.002 || d < 0.1 || x < -480 || x > 1920 || y < -420 || y > 1380) return;
    if (used === data.length) {
      const bigger = new Float32Array(data.length * 2);
      bigger.set(data);
      data = bigger;
    }
    data[used++] = x;
    data[used++] = y;
    data[used++] = d;
    data[used++] = a;
    data[used++] = c[0] / 255;
    data[used++] = c[1] / 255;
    data[used++] = c[2] / 255;
    data[used++] = kind;
    data[used++] = ax;
    data[used++] = ay;
    data[used++] = phase;
    data[used++] = freq;
  }
  function glint(x, y, d, a, c, ax = 0, ay = 0, ph = 0, sp = 0) {
    dot(x, y, d, a, c, 0, ax, ay, ph, sp);
    dot(x, y, d * 6, a * 0.1, c, 1, ax, ay, ph, sp);
    if (d > 2.8) dot(x, y, d * 6, a * 0.38, c, 2, ax, ay, ph, sp);
  }
  function mote(x, y, d, a, c) {
    const phase = r() * tau,
      sp = range(0.07, 0.19);
    if (d > 2.7) glint(x, y, d, a, c, 5, 7, phase, sp);
    else dot(x, y, d, a, c, r() < 0.14 ? 1 : 0, 5, 7, phase, sp);
  }
  function air(c, count, avoid) {
    for (let i = 0; i < count; i++) {
      const x = range(-280, 1740),
        y = range(-260, 1150);
      if (avoid && avoid(x, y)) continue;
      const a = (0.05 + 0.45 * r() ** 3) * (0.25 + 0.75 * clamp((x - 220) / 680));
      mote(x, y, 0.52 + 2.5 * r() ** 6, a, mix(c, silver, r() * 0.75));
    }
  }

  const readPoints = () => data.subarray(0, used);
  return {
    dot,
    glint,
    air,
    colour,
    mix,
    pick,
    r,
    n,
    range,
    clamp,
    gold,
    silver,
    ice,
    iris,
    ivory,
    shell,
    rose,
    blue,
    readPoints,
  };
}
