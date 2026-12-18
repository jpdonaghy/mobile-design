const { sin, cos, sqrt, exp, abs, max, min, PI, hypot } = Math;
const tau = 2 * PI;
const bell = (x) => exp(-x * x);

export function moonJelly({ dot, air, colour, mix, r, n, range, clamp, silver, ice, iris, shell, blue }) {
  const cx = 1002,
    cy = 376,
    ux = 0.844,
    uy = 0.536;
  const dark = colour(0x5465ce),
    lavender = colour(0xc3aafa),
    teal = colour(0x66e6f8);
  air(ice, 1500);
  function mark(x, y, size, a, c, kind = 0, extra = 0, ph = 0) {
    const flex = clamp((y + 220) / 245);
    const tail = max(0, y) / 540;
    const dx = (-x * (0.012 + 0.033 * flex)) / (1 + tail * 4);
    const dy = 7 * flex;
    dot(cx + ux * x - uy * y, cy + uy * x + ux * y, size, a, c, kind, dx, dy, extra, ph);
  }
  function bell(t, v) {
    const edge = v ** 8;
    const cr = cos(t * 16 + 0.24 * sin(t * 8));
    const rad = (1 - 0.035 * cos(2 * v * PI)) * (1 + edge * (0.012 * cr + 0.023 * sin(5 * t + 0.5))) * sin(v * 1.71);
    const x = 262 * rad * cos(t),
      z = rad * sin(t);
    const y = -216 * cos(v * 1.71) + z * 69 + edge * (6 * cr + 2 * cos(32 * t) + 3.5 * sin(5 * t));
    return [x, y, z];
  }
  // Trailing marginal threads, with eddies travelling down their length.
  for (let k = 0; k < 66; k++) {
    const t = (tau * (k + r() * 0.7)) / 66,
      [x0, y0, z] = bell(t, 1);
    const len = range(200, 670) * (1 - 0.26 * abs(x0 / 260)),
      phase = t * 2 + n(),
      f = range(1, 2.3);
    const width = range(10, 51),
      drift = range(-110, 75),
      a = range(0.15, 0.59) * (z > 0 ? 1 : 0.64);
    const tint = k % 10 === 0 ? shell : mix(blue, ice, r());
    const count = Math.ceil(len * range(0.46, 0.98));
    for (let i = 0; i < count; i++) {
      const u = (i + r() * 0.6) / count,
        l = len * u;
      const x =
        x0 * (1 - 0.48 * u) +
        drift * u +
        width * (sin(phase + u * f * 5) - sin(phase)) * u -
        0.00053 * l * l +
        24 * sin(l * 0.016) * u;
      const y = y0 + l + sin(phase + u * 8) * 9 * u;
      mark(x + n() * 0.6, y, range(0.65, 1.7), a * (1 - u ** 1.8) * range(0.45, 1), tint, 0, u * 23, phase);
    }
  }
  // The four folded oral arms are ruched ribbons, lit along their hems.
  for (let k = 0; k < 4; k++) {
    const p = k * 1.72,
      len = [573, 405, 510, 342][k],
      bias = [-65, -15, 78, 35][k];
    const woven = mix(ice, lavender, k / 3);
    for (let i = 0; i < 5350; i++) {
      const u = r(),
        l = len * u,
        edge = r() < 0.38,
        w = edge ? (r() > 0.5 ? 1 : -1) : range(-1, 1);
      const curl = phaseAt(u, p),
        ridge = w * (22 + 22 * (1 - u)) * (0.7 + 0.3 * sin(16 * u + p)) * (1 - u ** 2.7);
      const x =
        bias * (1 + 0.3 * u) -
        0.00064 * l * l +
        sin(9 * u + p) * 38 * (0.25 + u) +
        ridge * (0.39 + 0.65 * cos(curl)) +
        sin(curl) * 8 +
        n() * 1.4;
      const y = -38 + l + cos(12 * u + p) * 8 + ridge * sin(curl) + n() * 1.1;
      const a = (0.14 + 0.21 * r()) * (edge ? 1.55 : 0.73) * (0.75 + 0.25 * cos(curl)) * (1 - u ** 2);
      mark(x, y, range(0.65, 2.15), a, edge && k === 1 ? shell : woven, 0, 12 * u, p);
      if (i % 11 === 0) mark(x, y, range(5, 16), a * 0.23, woven, 1, 12 * u, p);
    }
  }
  function phaseAt(u, p) {
    return p + u * 29 + 2.1 * sin(12 * u + p) + 0.55 * sin(37 * u);
  }
  for (let i = 0; i < 22300; i++) {
    const t = r() * tau,
      v = sqrt(r()),
      [x, y, z] = bell(t, v);
    const rim = abs(cos(t)) ** 8,
      light = 0.33 + 0.67 * (0.5 - 0.5 * cos(t + 0.24));
    const tonal = mix(dark, ice, clamp(0.38 + 0.4 * z + 0.32 * cos(t * 8) * sin(4 * v) + 0.27 * v));
    const a = (0.05 + 0.19 * r()) * (0.75 + rim + light + 0.6 * cos(16 * t) ** 8) * (0.5 + 0.5 * v);
    mark(x + n() * 0.65, y + n() * 0.65, range(0.7, 2.15), a, tonal);
    if (i % 9 === 0) mark(x, y, range(7, 24), a * 0.18, tonal, 1);
  }
  for (let k = 0; k < 96; k++) {
    const t0 = (tau * k) / 96,
      strong = k % 6 === 0,
      short = k % 2 === 1;
    const count = strong ? 510 : 112;
    for (let i = 0; i < count; i++) {
      const v = 1 - (short ? 0.47 : 1) * r(),
        t = t0 + 0.035 * sin(PI * v * 2 + 3 * t0) * sin(PI * v) + n() * (strong ? 0.004 : 0.002);
      const [x, y, z] = bell(t, v);
      const fade = (0.38 + 0.52 * v) * (0.58 + 0.4 * z);
      mark(
        x + n() * 0.35,
        y + n() * 0.38,
        range(0.65, strong ? 1.8 : 1.18),
        fade * range(0.3, strong ? 1 : 0.73),
        strong ? silver : teal,
      );
    }
  }
  // Spotted exumbrella, nested velum, and a double row of luminous cilia.
  for (let i = 0; i < 540; i++) {
    const t = r() * PI,
      v = range(0.21, 0.96),
      [x, y] = bell(t, v);
    const size = range(0.65, 3.15);
    mark(x, y, size, range(0.16, 0.69), r() < 0.14 ? shell : silver);
    if (size > 2.6) mark(x, y, size * 4, 0.1, ice, 1);
  }
  for (let i = 0; i < 8200; i++) {
    const t = r() * tau,
      v = i % 3 === 0 ? 1 : 1 - r() ** 2 * 0.095;
    const [x, y, z] = bell(t, v);
    const col = mix(lavender, ice, 0.5 + 0.5 * cos(5 * t));
    const b = (0.4 + 0.6 * clamp(z + 0.35)) * (0.3 + 0.7 * cos(16 * t) ** 2);
    mark(x + n() * 0.73, y + n() * 0.92, range(0.72, 2.4), b * range(0.24, 0.88), r() < 0.16 ? shell : col);
    if (i % 6 === 0) mark(x, y, range(8, 21), b * 0.08, col, 1);
  }
  for (let i = 0; i < 4400; i++) {
    const t = r() * tau,
      v = r(),
      s = sin(t * 4);
    const rad = (66 + 35 * s) * (0.6 + 0.4 * v);
    mark(
      cos(t) * rad + n() * 2,
      -64 + sin(t) * rad * 0.64 + v * 31 + n() * 2,
      range(0.6, 2),
      range(0.075, 0.29),
      mix(iris, shell, v * 0.78),
    );
  }
  for (let i = 0; i < 1100; i++) {
    const x = range(-335, 315),
      y = range(-150, 590);
    if (y < 0 && abs(x) < 248) continue;
    mark(x, y, range(0.5, 2.8), r() ** 2 * 0.39, ice, 0, range(2, 19), r() * tau);
  }
}

export function totality({ dot, air, colour, mix, pick, r, n, range, clamp, gold, ivory, rose }) {
  const x = 965,
    y = 408,
    R = 197;
  const ember = colour(0xf8834a),
    honey = colour(0xf7b978),
    dusk = colour(0x955376);
  air(gold, 2000, (a, b) => hypot(a - x, b - y) < R + 14);
  function limb(t, h, d, a, c, kind = 0) {
    const rad = R + h;
    dot(
      x + rad * cos(t),
      y + rad * sin(t),
      d,
      a,
      c,
      kind,
      cos(t) * min(5, h * 0.045),
      sin(t) * min(5, h * 0.045),
      t * 4,
      0.22,
    );
  }
  // Wind combs the corona into feathered bundles. Dark lanes run between them.
  for (let j = 0; j < 720; j++) {
    const t0 = r() * tau,
      f = range(-1, 1),
      width = r() ** 2 * 0.014;
    const beam = 0.34 + 0.35 * cos(2 * t0 + 1.1) + 0.21 * sin(5 * t0) + 0.09 * cos(9 * t0);
    const span = range(38, 145) + max(0, beam) * 260;
    const twist = sin(t0 * 6 + 3) * 0.1 + 0.13 * sin(3 * t0) + 0.09 * cos(9 * t0);
    const lit = (0.5 + 0.5 * cos(t0 * 87)) ** 3;
    for (let i = 0; i < 48; i++) {
      const u = r() ** 2,
        h = span * u;
      const t = t0 + twist * u + 0.15 * f * u * u + n() * (width + 0.004 * u);
      const a = (0.11 + 0.26 * lit + 0.16 * beam) * (1 - u) ** 2 * range(0.34, 1);
      limb(t, h, range(0.6, 1.85), a, mix(honey, dusk, sqrt(u)));
      if (i % 8 === 0) limb(t, h, range(5, 16), a * 0.24, ember, 1);
    }
  }
  // Arched loops of plasma along the limb.
  for (let j = 0; j < 96; j++) {
    const t0 = pick([-0.58, -0.43, 2.3, 2.7, 3.52, 4.92, 1.2]) + n() * 0.07;
    const height = range(11, 84) * (0.55 + 0.45 * cos(t0 * 2 + 1.15)),
      w = height * range(0.24, 0.72);
    for (let i = 0; i < 120; i++) {
      const u = r() * PI;
      limb(
        t0 + (w * cos(u)) / R + 0.034 * sin(u * 1.6) + n() * 0.005,
        height * sin(u) + n() * 1.5,
        range(0.6, 1.65),
        range(0.06, 0.29),
        mix(rose, honey, r()),
      );
    }
  }
  for (let i = 0; i < 13100; i++) {
    const t = r() * tau,
      bright = 0.5 + 0.5 * cos(t + 0.59);
    const f = bright ** 10 + 0.38 * (1 - bright) ** 8;
    const h = r() ** 3 * (3.5 + 22 * f + 2 * sin(9 * t));
    limb(
      t,
      h,
      range(0.62, 1.95),
      (0.09 + 0.44 * f + 0.13 * bright) * (0.25 + 0.75 * r()),
      mix(ember, ivory, 1 - clamp(h / 8)),
    );
    if (i % 12 === 0) limb(t, h, range(7, 23), 0.055 + 0.057 * f, gold, 1);
  }
  for (let i = 0; i < 1800; i++) {
    const t = -0.61 + n() * 0.072,
      h = abs(n()) * 5;
    limb(t, h, range(0.5, 2), range(0.08, 0.39), ivory);
    if (i % 9 === 0) limb(t, h, range(9, 56), 0.033, gold, 1);
  }
  const bx = x + R * cos(-0.61),
    by = y + R * sin(-0.61);
  dot(bx, by, 128, 0.86, ivory, 2);
  dot(bx, by, 205, 0.14, ember, 1);
  for (let i = 0; i < 1400; i++) {
    const t = range(-PI, PI);
    limb(t, range(10, 360), range(0.45, 2.5), 0.42 * r() ** 2, gold);
  }
}

export function wish({ dot, air, mix, r, n, range, clamp, gold, silver, ice, ivory, shell }) {
  const x = 969,
    y = 362,
    R = 229;
  air(ice, 870);
  for (let i = 0; i < 2800; i++) {
    const u = r(),
      v = range(-1, 1);
    dot(
      x + 157 * u + 86 * sin(4.5 * u) + n() * 0.5 + v * (4 + u * 2),
      y + u * 578,
      range(0.6, 1.67),
      range(0.07, 0.44) * (0.3 + 0.7 * v * v),
      v > 0 ? gold : ice,
    );
  }
  function seed(px, py, t, len, w, a, flight = 0, phase = 0) {
    const dx = cos(t),
      dy = sin(t),
      bend = range(-0.1, 0.1);
    const spot = (u, v, d, b, c) =>
      dot(px + u * dx - v * dy, py + u * dy + v * dx, d, b * a, c, 0, flight, flight * 0.46, phase, 0.145);
    const c = mix(shell, silver, r());
    for (let j = 0; j < 54; j++) {
      const u = r();
      spot(u * len, sin(u * PI) * bend * len + n() * 0.47, range(0.54, 1.48), range(0.19, 0.71), c);
      if (j % 2 === 0) spot(u * len * 0.21, n() * 1.4, range(0.64, 1.62), 0.5, gold);
    }
    const spread = range(0.74, 1.24);
    for (let l = 0; l < 19; l++) {
      const ang = (tau * l) / 19,
        rad = range(0.66, 1.18) * w;
      const h = rad * (spread + 0.38 * cos(ang));
      const tilt = 0.18 * sin(ang);
      for (let k = 0; k < 13; k++) {
        const u = r(),
          end = sqrt(u);
        const s = u * rad * sin(ang);
        spot(
          len + h * (end * 0.72 - u * 0.23) + s * tilt + n() * 0.37,
          s + n() * 0.42,
          range(0.56, 1.39),
          range(0.17, 0.73) * (0.58 + u * 0.42),
          c,
        );
      }
      spot(len + h * 0.49 + rad * sin(ang) * tilt, rad * sin(ang), range(1, 2), range(0.3, 0.75), ivory);
    }
    spot(len, 0, 2.1, 0.79, silver);
  }
  for (let i = 0; i < 136; i++) {
    const a = i * 2.399963,
      z = 1 - (2 * (i + 0.5)) / 136,
      f = sqrt(1 - z * z);
    if (cos(a) < -0.28 && sin(a) < 0.33 && r() < 0.45) continue;
    const len = range(0.86, 1.02) * R * f;
    seed(x + cos(a) * f * 32, y + sin(a) * f * 32, a, len, range(16, 33), 0.27 + 0.52 * f + 0.18 * z);
  }
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.2) / 13;
    seed(
      787 - t * 466 + n() * 31,
      clamp(0.9 - t * 0.69 + n() * 0.31) * 178 + 149,
      range(3.28, 4.82),
      range(40, 73),
      range(17, 32),
      range(0.46, 0.93),
      26 + t * 24,
      r() * tau,
    );
  }
  for (let i = 0; i < 2400; i++) {
    const a = tau * r(),
      rad = range(24, 223);
    dot(x + rad * cos(a), y + rad * sin(a), range(0.6, 1.88), 0.25 * r(), ice);
  }
}

export function eventHorizon({ dot, air, colour, mix, r, n, range, clamp, gold, iris, ivory, rose }) {
  const cx = 974,
    cy = 384,
    R = 148,
    theta = -0.284,
    ca = cos(theta),
    sa = sin(theta);
  const rust = colour(0xe85a38),
    amber = colour(0xffb04a),
    pearl = colour(0xfff5df),
    plum = colour(0xb680a1);
  air(iris, 2380, (x, y) => hypot(x - cx, y - cy) < R + 13);
  const mark = (x, y, d, a, c, f = 0, tx = 0, ty = 0, p = 0, s = 0) => {
    dot(cx + x * ca - y * sa, cy + y * ca + x * sa, d, a, c, f, tx * ca - ty * sa, ty * ca + tx * sa, p, s);
  };
  // Each surface is drawn in narrow nested tracks. The far side is
  // projected high over the shadow, the secondary image folds underneath.
  // Light from the near side crosses both. Position and derivative share
  // the same projection so the grains stream tangent to the curves.
  function surface(u, x, k) {
    const l = abs(x),
      far = R + 28 + u * 278,
      near = R + 7 + u * 38;
    if (k === 0) {
      const half = 157 + u * 1180;
      const h = sqrt(max(0, 1 - (x / half) ** 2));
      return (7 + u * 133) * (0.48 + 0.52 * h) + 10 * bell(x / 237) + 0.000017 * x * x;
    }
    const radius = k === 1 ? far : near,
      z = l / radius;
    const image = radius / sqrt(1 + z * z * 1.42 + z ** 6 * 6.2);
    if (k === 1) return -image - (1 - exp(-z * z)) * (1 + u * 84) * exp(-l / 1590);
    return image * 0.985 + 4 + 4 * u;
  }
  function track(k, x, u, grain, strength, soft, phase, offset = 0) {
    const y = surface(u, x, k) + offset;
    if (k !== 0 && x * x + y * y < (R + 0.75) ** 2) return;
    const heat = bell((x + 151) / 133),
      fade = exp(-abs(x) / (k === 2 ? 234 : 469));
    const doppler = (0.55 + 0.83 * heat + 0.19 * clamp(-x / 158)) * (k === 2 ? 0.61 : 1);
    const temperature = clamp(1.02 - 1.73 * sqrt(u) + 0.12 * heat - 0.23 * clamp(x / 186) - 0.12 * clamp(abs(x) / 480));
    const tone =
      temperature < 0.5 ? mix(x > 0 ? plum : rust, amber, 2 * temperature) : mix(amber, pearl, 2 * temperature - 1);
    const intensity = strength * fade * doppler * (1 - 0.83 * u) * (1 + 0.36 * heat);
    const slope = (surface(u, x + 1, k) - surface(u, x - 1, k)) * 0.5;
    const drift = ((k === 0 ? 1 : -1) * (9 + 19 * u)) / (1 + abs(slope));
    const speed = 0.12 + 0.24 / (0.6 + 2.4 * u + abs(x) / 560);
    mark(x, y, grain, intensity, tone, soft, drift, slope * drift, phase, speed);
  }
  for (const [k, count] of [
    [0, 31400],
    [1, 33200],
    [2, 10400],
  ]) {
    for (let i = 0; i < count; i++) {
      const u = r() ** 2.15;
      const x = (r() - 0.5) * (k === 2 ? 788 : 1770);
      const j = n() * (0.45 + 3 * u + abs(x) * 0.0015);
      const band = 0.4 + 0.73 * (0.5 + 0.5 * sin(130 * sqrt(u) + sin(u * 84) + x * 0.004)) ** 3;
      const a = (0.32 + 0.65 * r()) * (k === 0 ? 0.76 : k === 1 ? 1 : 0.54) * band;
      const phase = r();
      track(k, x, u, range(0.68, 1.99), a, 0, phase, j);
      if (i % 13 === 0) track(k, x, u, range(6, 25), a * 0.13, 1, phase, j);
    }
    // A small number of bright, interrupted filaments hold the edge.
    for (let line = 0; line < (k === 2 ? 12 : 46); line++) {
      const u = line < 4 ? 0.0005 * line : r() ** 2 * 0.92;
      const a = line === 0 ? 0.79 : range(0.27, 0.78),
        x0 = line < 4 ? 0 : range(-515, 452),
        extent = line < 4 ? 689 : range(94, 620);
      for (let i = 0; i < (line < 4 ? 1140 : 245); i++) {
        const t = range(-1, 1),
          x = x0 + t * extent;
        track(k, x, u, range(0.56, 1.42), a * (1 - t * t) * (0.74 + 0.26 * cos(x * 0.026 + line)), 0, r(), n() * 0.39);
      }
    }
  }
  // The innermost edge is deliberately thinner than the disk.
  for (let i = 0; i < 8250; i++) {
    const t = r() * tau,
      hot = (0.5 - 0.5 * cos(t - 0.11)) ** 9;
    const radius = R + 0.41 + r() ** 4 * (2 + hot * 9) + n() * 0.25;
    const x = radius * cos(t),
      y = radius * sin(t);
    const c = mix(mix(rose, amber, 0.6 + 0.32 * sin(t)), ivory, 0.31 + 0.64 * hot);
    mark(x, y, range(0.54, 1.53), (0.17 + 0.53 * hot) * range(0.38, 1.1), c);
    if (i % 6 === 0) mark(x, y, range(6, 25), 0.015 + 0.047 * hot, c, 1);
  }
  // The hot knot at the tangent fans out into an edge-on sheet of gas.
  for (let i = 0; i < 12900; i++) {
    const x = -171 + n() * 138,
      h = bell((x + 158) / 158),
      u = r() ** 2;
    const y = surface(u * 0.29, x, 0) + n() * (1.6 + u * 3);
    const c = mix(amber, pearl, clamp(0.76 - 0.99 * u + h * 0.25));
    const luminosity = (0.25 + 0.51 * h) * (0.9 - 0.7 * u);
    mark(x, y, range(0.65, 1.92), r() * luminosity, c, 0, 16, -0.6, r(), 0.41);
    if (i % 11 === 0) mark(x, y, range(7, 29), luminosity * 0.07, amber, 1);
  }
  // Faint, diffuse light close to the approaching side of the disk.
  for (let i = 0; i < 1000; i++) {
    const x = -151 + n() * 86,
      y = n() * 24;
    if (hypot(x, y) > R + 8) mark(x, y, range(12, 65), r() * 0.012, amber, 1);
  }
  for (let i = 0; i < 6800; i++) {
    const x = n() * 341 - 60,
      y = n() * (42 + abs(x) * 0.165);
    if (hypot(x, y) < R + 8) continue;
    const f = exp(-abs(y) / 80 - abs(x) / 597);
    mark(x, y, range(0.71, 2.1), range(0.04, 0.46) * f, x < 0 ? gold : rose, 0, 15, 1, r(), 0.13);
  }
}
