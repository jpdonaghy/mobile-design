/* Afterlight. Deterministic drawings in a 1440 × 900 space. Each mark carries
   its own pigment, focus, amplitude, phase and speed. Only the clock moves. */
'use strict';

function drawPlate(id, lettering) {
  const { sin, cos, pow, sqrt, exp, abs, max, min, PI, atan2, hypot } = Math;
  const tau = PI * 2,
    clamp = (a) => max(0, min(a, 1));
  let state = (6877 + ({ 15: 11, 17: 13, 18: 14 }[id] ?? id) * 7919) >>> 0;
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
  let data = new Float32Array((id >= 13 ? 188000 : id >= 8 ? 151000 : 72000) * stride),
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

  // The bell is an oblate dome seen from below. The same scalloped edge
  // terminates the radial canals, lace and fine marginal tentacles.
  function pelagia() {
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

  function totality() {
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

  function tide() {
    const foam = colour(0xafefed),
      deep = colour(0x368caf),
      aqua = colour(0x62d6da);
    air(ice, 640, (x, y) => y > 530);
    // Long breaking swell. Interleaved threads pass through one another
    // where the wave pitches forward. The crests split into blown spray.
    for (let k = 0; k < 156; k++) {
      const t = k / 155,
        ridge = k % 18 === 0,
        seed = r(),
        shift = range(-1.3, 1.3);
      const phase = t * 9.8 + sin(t * 22) * 0.65;
      const count = ridge ? 895 : 347;
      const light = 0.28 + 0.72 * pow(0.5 + 0.5 * cos(phase * 2.27), 3);
      for (let i = 0; i < count; i++) {
        const x = range(-250, 1760);
        const X = (x - 875) / 325,
          roll = exp(-0.72 * X * X);
        const crest = exp(-(((x - 960 + 90 * sin(phase * 0.67)) / 238) ** 2));
        const y =
          547 +
          266 * t +
          43 * sin(x * 0.005 + phase * 0.62) +
          33 * cos(x * 0.0063 - 2.8 * t) -
          roll * (192 + 115 * sin(phase * 0.46) + 46 * sin(phase + x * 0.0045)) -
          crest * 51 * cos(phase * 1.4) +
          15 * sin(x * 0.011 + phase * 1.4) * sin(t * PI) +
          shift;
        const drift = 1.5 + 8 * t,
          grain = range(0.52, 1.9) + t * 0.32;
        const hue = clamp(0.69 - t * 0.7 + 0.23 * sin(x * 0.006 + phase) + 0.16 * seed);
        const c = mix(deep, foam, hue);
        const a = (ridge ? 0.57 : 0.34) * (0.27 + roll * 0.65 + light) * (0.49 + 0.51 * seed) * (1 - 0.32 * t);
        dot(x, y + n() * (ridge ? 0.58 : 1.4), grain, a, c, 0, drift, 10 + crest * 8, phase * 0.32, 0.24);
        if (r() < 0.046) dot(x, y, range(6, 25), a * 0.14, aqua, 1, drift, 10 + crest * 8, phase * 0.32, 0.24);
        if (k < 28 && r() < 0.26 && roll > 0.2) {
          const height = r() ** 3 * (14 + 108 * crest);
          dot(
            x + height * 0.53 + n() * 3,
            y - height,
            range(0.5, 2.25),
            range(0.06, 0.55) * roll,
            r() < 0.14 ? ivory : ice,
            0,
            12,
            16,
            phase * 0.32,
            0.24,
          );
        }
      }
    }
    // Fine curl along the lip. A few broken strings peel away to windward.
    for (let k = 0; k < 34; k++) {
      const span = range(260, 838),
        t = k / 33,
        start = range(398, 934);
      const drift = range(-7, 7),
        softness = range(0.3, 1);
      for (let i = 0; i < 299; i++) {
        const u = r(),
          x = start + u * span;
        const s = (x - 810) / 321;
        const y = 573 - 282 * exp(-s * s) + t * 53 - 20 * sin(3 * s + t * 5) + n() * (0.8 + 3 * t) + drift;
        const a = sin(u * PI) * softness * (1 - t * 0.74) * (0.58 + 0.4 * cos(s * 5));
        dot(x, y, range(0.53, 1.72), a, mix(ice, ivory, t * 0.59), 0, 4, 14, t, 0.24);
      }
    }
    for (let i = 0; i < 5200; i++) {
      const x = range(-150, 1650),
        v = r(),
        y = 543 + v * 310 + 24 * sin(x * 0.01 + v * 5);
      dot(x, y, range(0.6, 2.6), r() ** 3 * 0.27, mix(blue, aqua, r()), 0, 8, 9, v * 3, 0.24);
    }
  }

  function passage() {
    const x0 = 985,
      y0 = 386,
      R = 81,
      plum = colour(0x9f89c9);
    air(shell, 670);
    for (let i = 0; i < 5500; i++) {
      const t = tau * r(),
        rad = R * sqrt(r());
      dot(
        x0 + rad * cos(t),
        y0 + rad * sin(t),
        range(0.6, 2.15),
        range(0.19, 0.63) * (0.8 - 0.33 * sin(t)),
        mix(rose, ivory, r()),
      );
    }
    for (let i = 0; i < 1650; i++) {
      const t = tau * r(),
        rad = R + abs(n()) ** 2 * 20;
      dot(x0 + rad * cos(t), y0 + rad * sin(t), range(0.7, 1.9), r() * 0.34, shell);
    }
    dot(x0, y0, 235, 0.105, rose, 1);
    // Three distant, broken ridgelines. The last light catches their contours.
    for (let k = 0; k < 4; k++) {
      const f = (x) =>
        567 +
        k * 59 -
        80 * exp(-(((x - 1230 + 120 * k) / 286) ** 2)) +
        48 * sin(x * 0.005 + 2 * k) +
        16 * sin(x * 0.011 + 7 * k) +
        7 * sin(x * 0.029 + 8 * k) +
        3 * sin(x * 0.053 + k);
      for (let i = 0; i < 5350; i++) {
        const x = range(-330, 1820),
          h = r() ** 2 * 119;
        const a = 0.56 * exp(-h * 0.027) * (0.52 + 0.48 * r()) * (0.4 + 0.6 * clamp(x / 700));
        dot(x, f(x) + h + n() * 1.7, range(0.65, 2), a, mix(plum, shell, 0.7 - k * 0.21));
      }
    }
    // A flight path coils, doubles back and opens out. Near birds have
    // individual beating wings. Distant birds resolve into a single grain.
    for (let i = 0; i < 15400; i++) {
      const u = r(),
        q = sin(PI * u),
        t = u * 6.5;
      const x = 289 + 1210 * u + q * 87 * sin(t * 1.65 + 0.9);
      const y = 505 - 315 * u + q * 126 * sin(t * 1.42 - 1.1);
      const width = q * (51 + 37 * cos(t * 2.4)) + 4;
      const v = n(),
        off = n();
      const px = x + v * width * 0.45 + off * 14,
        py = y + v * width * 0.56 + off * 11 * cos(t * 2.8);
      const near = r(),
        d = near ** 9 * 3 + 0.68 + r() * 0.84;
      const c = mix(iris, ivory, clamp(0.75 + v * 0.28 - 0.28 * sin(t)));
      const a = (0.27 + 0.49 * near) * (0.48 + 0.52 * q) * (0.85 + 0.25 * sin(6 * u - v));
      dot(px, py, d, a, c, d > 2.5 ? 3 : 0, 8 + 9 * q, 9 + 4 * q, u * 7 + v * 0.17, 0.22);
    }
    for (let i = 0; i < 96; i++) {
      const x = range(570, 1520),
        y = range(105, 430);
      dot(x, y, range(3, 11), range(0.32, 0.81), mix(shell, silver, r()), 3, 13, 6, x * 0.007, 0.25);
    }
  }

  function orbit() {
    const cx = 1012,
      cy = 381,
      R = 128,
      angle = -0.297,
      ca = cos(angle),
      sa = sin(angle);
    const lapis = colour(0x7191e6),
      copper = colour(0xe78761);
    air(iris, 1750, (x, y) => hypot(x - cx, y - cy) < R + 3);
    function light(x, y, d, a, c, s = 0, phase = 0) {
      if (x * x + y * y < (R - 1) ** 2) return;
      dot(cx + x * ca - y * sa, cy + x * sa + y * ca, d, a, c, s, 0, 0, phase, 0.1);
    }
    // An analytic projection concentrates the samples in the arcs we can see.
    // No ray table or geometry behind the shadow is needed for this proof.
    for (let i = 0; i < 39600; i++) {
      const t = range(0, tau),
        u = r() ** 1.65,
        rad = R + 24 + u * 740,
        z = sin(t);
      const x = cos(t) * rad,
        front = z > 0;
      const rise = sqrt(max(0, 1 - (x / (R + 54 + u * 107)) ** 2));
      const y = z * (rad * 0.175 + 7) + n() * (2 + rad * 0.006) - (front ? -1 : 1) * rise ** 1.7 * (front ? 100 : 126);
      const bands = 0.36 + 0.64 * (0.5 + 0.5 * sin(98 * sqrt(u) + 0.57 * sin(t * 3) + sin(54 * u))) ** 3;
      const a = (0.2 + 0.43 * (0.5 - 0.5 * cos(t))) * bands * (1 - u ** 1.3);
      const col = mix(x < 0 ? copper : lapis, ivory, clamp(0.74 - 1.68 * u - 0.29 * cos(t)));
      light(x, y, range(0.52, 1.94), a, col, 0, t + u * 27);
      if (i % 17 === 0) light(x, y, range(6, 18), a * 0.17, col, 1, t + u * 27);
    }
    for (let k = 0; k < 64; k++) {
      const rad = R + 22 + r() ** 1.4 * 569,
        t0 = r() * tau,
        span = range(0.12, 2.86);
      for (let i = 0; i < 170; i++) {
        const u = r(),
          t = t0 + u * span,
          x = cos(t) * rad,
          z = sin(t);
        const half = R + 54 + (rad - R - 24) * 0.145,
          rise = pow(max(0, 1 - (x / half) ** 2), 0.85);
        const y = z * (rad * 0.175 + 7) - (z > 0 ? -100 : 126) * rise;
        light(x, y + n() * 0.55, range(0.56, 1.32), 0.36 * sin(u * PI) * (1 - rad / 980), x < 0 ? shell : ice, 0, t);
      }
    }
    for (let i = 0; i < 7900; i++) {
      const t = tau * r(),
        hot = pow(0.5 - 0.5 * cos(t - 0.04), 14),
        rad = R + r() ** 3 * (4 + 16 * hot) + n() * 0.65;
      const c = mix(iris, ivory, hot + 0.2);
      light(cos(t) * rad, sin(t) * rad, range(0.62, 1.85), (0.14 + 0.43 * hot) * r(), c);
      if (i % 8 === 0) light(cos(t) * rad, sin(t) * rad, range(5, 28), 0.065 * hot, gold, 1);
    }
    for (let i = 0; i < 12800; i++) {
      const x = range(-926, 694),
        f = exp(-(((x + 163) / 165) ** 2));
      const y = 20 + 0.00025 * x * x + n() * (1.2 + abs(x) * 0.013) * (1 + 2 * r() ** 4);
      // Accretion stream crosses the near face.
      const c = mix(x > 0 ? lapis : gold, ivory, f);
      const b = (0.18 + 0.6 * f) * exp(-abs(x) / 406);
      dot(cx + x * ca - y * sa, cy + x * sa + y * ca, range(0.54, 1.65), r() * b, c, 0, 0, 0, x * 0.006, 0.18);
    }
  }

  function maple() {
    const scarlet = colour(0xef4633),
      flame = colour(0xfe9652),
      bark = colour(0xa796b4);
    air(gold, 740);
    // Paths carry the weight of the limbs. The light grazes the upper edge
    // of the wood. Fine branches and leaves are grown from the tips.
    function limb(points, w0, w1, tint = bark) {
      const [a, b, c, d] = points;
      const len = hypot(b[0] - a[0], b[1] - a[1]) + hypot(c[0] - b[0], c[1] - b[1]) + hypot(d[0] - c[0], d[1] - c[1]);
      const count = Math.ceil(len * (0.78 + 0.19 * w0));
      for (let i = 0; i < count; i++) {
        const t = r(),
          u = 1 - t;
        const coord = (j) => a[j] * u ** 3 + 3 * b[j] * t * u * u + 3 * c[j] * t * t * u + d[j] * t ** 3;
        const dx = (b[0] - a[0]) * u * u + 2 * (c[0] - b[0]) * u * t + (d[0] - c[0]) * t * t;
        const dy = (b[1] - a[1]) * u * u + 2 * (c[1] - b[1]) * u * t + (d[1] - c[1]) * t * t;
        const h = hypot(dx, dy) || 1;
        const s = range(-1, 1),
          w = (w0 * u + w1 * t) * s * (0.96 + 0.057 * sin(t * 13));
        const x = coord(0) - (w * dy) / h,
          y = coord(1) + (w * dx) / h;
        const l = (0.32 + 0.68 * abs(s) ** 3) * (w0 < 3 ? 0.45 : w0 < 12 ? 0.63 : 1);
        dot(
          x + n() * 0.57,
          y + n() * 0.57,
          range(0.65, 2.04),
          l * range(0.24, 0.77),
          mix(tint, shell, s * s * 0.48),
          0,
          0,
          0,
          0,
          0,
        );
      }
    }
    for (let i = 0; i < 5600; i++) {
      const x = 1058 + n() * 266,
        y = 694 + (x - 1072) ** 2 * 0.00048 + 11 * sin(x * 0.02) + r() ** 2 * 79;
      dot(x, y, range(0.58, 2.5), r() ** 2 * 0.41, r() < 0.14 ? flame : bark);
    }
    limb(
      [
        [1115, 713],
        [966, 616],
        [1172, 581],
        [1014, 484],
      ],
      38,
      22,
    );
    limb(
      [
        [1014, 484],
        [928, 430],
        [1018, 391],
        [900, 321],
      ],
      22,
      9,
    );
    limb(
      [
        [1056, 527],
        [952, 447],
        [804, 541],
        [685, 427],
      ],
      13,
      3,
    );
    limb(
      [
        [962, 411],
        [1006, 322],
        [1129, 373],
        [1161, 259],
      ],
      12,
      4,
    );
    limb(
      [
        [1071, 611],
        [1128, 503],
        [1270, 574],
        [1329, 410],
      ],
      9,
      2,
    );
    limb(
      [
        [950, 371],
        [884, 327],
        [815, 413],
        [709, 318],
      ],
      8,
      2,
    );
    for (let i = 0; i < 8; i++) {
      const x = range(893, 1290);
      limb(
        [
          [1100 + n() * 13, 686 + n() * 13],
          [1092, 706],
          [(1100 + x) * 0.5, 696 + n() * 15],
          [x, 712 + n() * 15],
        ],
        range(3, 11),
        0.6,
      );
    }
    const sprays = [
      [685, 427, 620, 421, 82, 1],
      [744, 467, 751, 383, 110, 0.84],
      [848, 485, 836, 424, 89, 0.72],
      [709, 318, 663, 261, 103, 0.83],
      [823, 359, 773, 294, 101, 0.99],
      [902, 323, 895, 200, 140, 1],
      [955, 384, 977, 255, 96, 0.67],
      [1088, 336, 1166, 284, 86, 0.83],
      [1161, 260, 1101, 212, 121, 0.96],
      [1048, 358, 1214, 339, 110, 1],
      [1076, 513, 1046, 387, 73, 0.82],
      [1264, 486, 1299, 417, 92, 0.72],
      [1205, 515, 1192, 457, 104, 1],
      [1092, 371, 1002, 334, 65, 0.68],
      [902, 477, 795, 499, 74, 0.87],
      [950, 371, 821, 343, 88, 0.56],
      [1161, 260, 992, 185, 76, 0.78],
      [1078, 498, 1103, 430, 54, 0.62],
    ];
    for (const [bx, by, tx, ty, rad, intensity] of sprays) {
      limb(
        [
          [bx, by],
          [bx + (tx - bx) * 0.55, by - 13],
          [tx + 24, ty + 43],
          [tx, ty + 4],
        ],
        4,
        1.2,
      );
      const slope = range(-0.26, 0.25);
      for (let k = 0; k < 12; k++) {
        const u = range(-1, 1),
          x = tx + u * rad,
          y = ty + u * u * rad * 0.26 + u * rad * slope + n() * 14;
        const size = range(0.18, 0.46) * rad;
        limb(
          [
            [tx + n() * 5, ty + 14],
            [tx + (x - tx) * 0.52, ty + 31],
            [x + 14, y + 9],
            [x, y],
          ],
          1.14,
          0.3,
        );
        const hue = range(0, 0.64),
          lum = range(0.5, 1);
        for (let i = 0; i < size * 5.7; i++) {
          const a = tau * r(),
            d = sqrt(r()) * (0.92 + 0.18 * sin(5 * a) + 0.1 * sin(9 * a)),
            lx = x + size * d * cos(a) + n() * 3,
            ly = y + size * 0.7 * d * sin(a) + n() * 3;
          const h = clamp(0.19 - 0.26 * sin(a) * d + 0.18 * sin(lx * 0.039) + hue * 0.64);
          const c = mix(scarlet, flame, h);
          const alpha = range(0.25, 0.81) * lum * intensity * (1 - 0.42 * sin(a) * d);
          const diam = range(0.75, 2.56);
          dot(lx, ly, diam, alpha, c, 0, 0, 0, 0, 0);
          if (i % 9 === 0) dot(lx - 1.2, ly - 0.8, diam * 0.71, alpha * 0.66, shell);
          if (i % 29 === 0) dot(lx, ly, 13, 0.027, c, 1);
        }
      }
    }
    // A few isolated leaves move together in the wake of a gust.
    for (let i = 0; i < 560; i++) {
      const x = range(148, 1160),
        k = (1150 - x) / 1050;
      const y = 380 + sin(x * 0.009) * 69 + 157 * k + n() * 69,
        p = r() * tau;
      const d = range(0.7, 3.4);
      dot(x, y, d, 0.68 * r(), r() < 0.5 ? flame : rose, 0, range(20, 70), range(6, 25), p, range(0.1, 0.24));
    }
  }

  function wish() {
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

  function signature() {
    const { width: w, height: h, rows } = lettering;
    const field = new Uint8Array(w * h);
    rows.split(';').forEach((line, y) => {
      if (!line) return;
      const spans = line.split(',').map((v) => parseInt(v, 36));
      for (let n = 0; n < spans.length; n += 2) field.fill(1, y * w + spans[n], y * w + spans[n] + spans[n + 1]);
    });
    const inside = (x, y) => (x >= 0 && x < w && y >= 0 && y < h && field[y * w + x]) || 0;
    air(iris, 970);
    const tones = [ice, blue, iris, rose, gold, shell];
    const scale = 1.44;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!inside(x, y)) continue;
        const a = x * scale + 720 - (w * scale) / 2,
          b = y * scale + 408 - (h * scale) / 2;
        const edge = !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        const k = clamp((x / w) * 0.8 + (y / h) * 0.2) * 4.99;
        const ink = mix(tones[Math.floor(k)], tones[Math.ceil(k)], k % 1);
        const value = 0.5 + 0.5 * sin(0.15 * (x + 0.45 * y) + 0.8 * sin(0.1 * y + x * 0.01));
        if (edge || r() < 0.59)
          dot(
            a + n() * 0.61,
            b + n() * 0.61,
            range(0.65, 2.21),
            edge ? 0.82 : range(0.16, 0.59) * (0.5 + value),
            mix(ink, silver, 0.5 + 0.35 * value),
            0,
            0,
            0,
            x * 0.008,
            0.19,
          );
        if (edge) {
          const u = inside(x - 1, y) - inside(x + 1, y),
            v = inside(x, y - 1) - inside(x, y + 1);
          for (let j = 0; j < 6; j++) {
            const f = r() ** 2,
              d = f * 95,
              q = range(-0.4, 0.4);
            dot(
              a + d * (u * 0.65 + q) + n() + f * f * 76,
              b + d * (v * 0.65 + q) + n() - f * f * 48,
              range(0.62, 2.04),
              range(0.16, 0.68) * (1 - f),
              ink,
              0,
              f * 11,
              f * 7,
              x * 0.03 + f * 3,
              0.26,
            );
          }
          if (r() < 0.28) dot(a, b, range(6, 25), 0.048, ink, 1);
        }
      }
  }
  if (id < 8) [pelagia, totality, tide, maple, passage, orbit, wish, signature][id]();
  else {
    if (typeof drawSecond === 'undefined') importScripts('second.js');
    drawSecond(id, {
      readPoints: () => data.subarray(0, used),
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
    });
  }
  return data.subarray(0, used);
}

// Match successive equal-population vertical slices, then sort each slice
// by height. Counting bins keep the work linear, including very dense trees.
// Duplication is balanced by lowering the light shared by each source dot.
let letters, ordered;
function letterOrigins(points, wordmark) {
  function order(p) {
    const count = p.length / 12,
      bins = new Uint32Array(1024);
    const rank = new Uint32Array(count),
      sorted = new Uint32Array(count);
    const bin = (i, axis) => Math.min(1023, Math.max(0, (p[i * 12 + axis] * (axis ? 0.8 : 0.5) + 120) | 0));
    function distribute(start, end, input, out, axis) {
      bins.fill(0);
      for (let i = start; i < end; i++) bins[bin(input ? input[i] : i, axis)]++;
      let cursor = start;
      for (let j = 0; j < bins.length; j++) {
        const value = bins[j];
        bins[j] = cursor;
        cursor += value;
      }
      for (let i = start; i < end; i++) {
        const k = input ? input[i] : i;
        out[bins[bin(k, axis)]++] = k;
      }
    }
    distribute(0, count, null, rank, 0);
    for (let q = 0; q < 54; q++)
      distribute(Math.floor((count * q) / 54), Math.floor((count * (q + 1)) / 54), rank, sorted, 1);
    return sorted;
  }
  if (!letters) {
    letters = drawPlate(7, wordmark);
    ordered = order(letters);
  }
  const target = order(points),
    from = new Float32Array(target.length * 8);
  const scale = ordered.length / target.length;
  for (let k = 0; k < target.length; k++) {
    const src = Math.floor(k * scale);
    const i = ordered[src] * 12,
      j = target[k] * 8;
    const copies = Math.ceil((src + 1) / scale) - Math.ceil(src / scale);
    for (let v = 0; v < 8; v++) from[j + v] = letters[i + v];
    from[j + 3] *= scale > 1 ? scale : 1 / Math.max(1, copies);
  }
  return from;
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data: { id, lettering } }) => {
    const start = performance.now();
    const points = drawPlate(id, lettering);
    const from = id !== 7 && lettering ? letterOrigins(points, lettering) : null;
    self.postMessage(
      { id, points, from, profile: id >= 13 ? plateProfile(id) : null, cost: performance.now() - start },
      from ? [points.buffer, from.buffer] : [points.buffer],
    );
  };
}
