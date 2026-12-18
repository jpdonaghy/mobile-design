/* Studies 8–12. All geometry is built once, in the same units and pigments
   as the first collection. The four motion values vary by subject. */
'use strict';

function drawSecond(id, tools) {
  const { dot, glint, air, colour, mix, pick, r, n, range, clamp, gold, silver, ice, iris, ivory, shell, rose, blue } =
    tools;
  const { sin, cos, sqrt, exp, abs, pow, min, max, hypot, PI, atan2 } = Math,
    tau = PI * 2;
  const bell = (x) => exp(-x * x);
  const bez = (a, b, c, d, t) => a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * (1 - t) * t * t + d * t ** 3;
  function shadow() {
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
      const temperature = clamp(
        1.02 - 1.73 * sqrt(u) + 0.12 * heat - 0.23 * clamp(x / 186) - 0.12 * clamp(abs(x) / 480),
      );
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
          track(
            k,
            x,
            u,
            range(0.56, 1.42),
            a * (1 - t * t) * (0.74 + 0.26 * cos(x * 0.026 + line)),
            0,
            r(),
            n() * 0.39,
          );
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

  function breaker() {
    const surf = colour(0xcefff9),
      teal = colour(0x3dc5c4),
      depth = colour(0x3673b5);
    air(ice, 630, (x, y) => y > 400);
    // Follow a section of the breaking face from the trough up to the lip.
    // Each successive section is further down the line of the wave.
    function curl(u, v) {
      const s = 1 - 0.68 * v * v,
        t = u < 0.6 ? u / 0.6 : (u - 0.6) / 0.4;
      const x = u < 0.6 ? bez(51, 580, 1052, 1032, t) : bez(1032, 1015, 800, 735, t);
      const y = u < 0.6 ? bez(585, 729, 628, 393, t) : bez(393, 184, 187, 338, t);
      return [954 + (x - 954) * s + v * 527, 614 + (y - 614) * s + v * 9];
    }
    // Tracks of entrained air running up the translucent face.
    for (let k = 0; k < 213; k++) {
      const v = (k + r() * 0.86) / 213,
        stripe = k % 12 === 0;
      const light = (0.36 + 0.5 * r() + 0.25 * cos(v * 67 + sin(v * 27) * 4)) * (stripe ? 1.56 : 1);
      const jitter = 0.72 + r() ** 2 * 4.1;
      for (let i = 0; i < (stripe ? 475 : 228); i++) {
        const u = r(),
          [x, y] = curl(u, v);
        const dx = n() * jitter,
          dy = n() * jitter;
        const h = clamp(0.94 - v * 0.98 + 0.12 * cos(18 * v) + 0.16 * light);
        const c = mix(depth, teal, h);
        const d = range(0.65, 1.92);
        const a = light * range(0.21, 0.68) * (1 - v * 0.59);
        dot(x + dx, y + dy, d, a, mix(c, surf, stripe ? 0.53 : 0.19), 4, u, v, dx, dy);
        if (i % 19 === 0) dot(x + dx, y + dy, d * 9, a * 0.16, c, 14, u, v, dx, dy);
      }
    }
    // The edge turns into irregular tongues of foam. The few pale paths
    // underneath pick out the hollow of the barrel.
    for (let k = 0; k < 45; k++) {
      // Tracer filaments turn under the crest with the flow.
      const v = (k / 45) ** 1.45 * 0.94,
        j = range(0.3, 1.1),
        l = range(0.2, 0.76);
      for (let i = 0; i < 512; i++) {
        const u = r(),
          [x, y] = curl(u, v),
          dx = n() * j,
          dy = n() * j;
        dot(x + dx, y + dy, range(0.68, 1.49), l * (1 - v * 0.54), mix(teal, surf, r()), 9, u, v, dx, dy);
      }
    }
    for (let k = 0; k < 81; k++) {
      const v = range(-0.021, 0.058),
        a = range(0.2, 0.73);
      const sigma = 1 + 8 * r() ** 2,
        shift = range(-4, 4);
      for (let i = 0; i < 138; i++) {
        const u = r(),
          [x, y] = curl(u, v);
        const dx = n() * sigma,
          dy = n() * sigma + shift;
        dot(x + dx, y + dy, range(0.54, 2.03), a, mix(teal, surf, r()), 5, u, v, dx, dy);
      }
    }
    // The falling sheet thins to droplets. All jet paths start tangent to
    // the moving lip and accelerate downward.
    for (let k = 0; k < 94; k++) {
      const v = r() ** 2.33,
        vel = range(0.35, 1.43),
        seed = r() * tau;
      const [x, y] = curl(1, v);
      const count = Math.round(range(76, 175));
      for (let i = 0; i < count; i++) {
        const t = r(),
          speed = vel + n() * 0.056,
          spread = n() * (3 + 9 * t);
        const a = range(0.18, 0.7) * (1 - 0.67 * v);
        const distance = t * (1 - 0.64 * v * v);
        dot(
          x - 84 * speed * distance + spread,
          y + distance * (123 * speed + 167 * t) + spread,
          range(0.65, 2.66),
          a,
          mix(ice, surf, r()),
          6,
          t,
          v,
          speed,
          spread + 4 * sin(seed),
        );
      }
    }
    // Spindrift thrown back from the crest by the offshore wind.
    for (let i = 0; i < 8200; i++) {
      const v = r() ** 1.7 * 0.81,
        t = r(),
        speed = 0.26 + r() ** 2;
      const [x, y] = curl(0.814, v);
      const bias = n() * 22;
      dot(
        x + bias + speed * 177 * t,
        y - 259 * t * speed + 237 * t * t,
        range(0.49, 2.22),
        range(0.14, 0.79) * (1 - v * 0.83),
        r() < 0.14 ? ivory : surf,
        7,
        t,
        v,
        speed,
        bias,
      );
    }
    // Superposed trochoidal swells. Shorter waves travel more slowly.
    for (let k = 0; k < 63; k++) {
      const z = r(),
        a = range(8, 29),
        wave = range(0.006, 0.016),
        phase = z * 6.1,
        high = k % 7 === 0;
      const count = high ? 700 : 265;
      for (let i = 0; i < count; i++) {
        const x = range(-140, 1780),
          y = 572 + z * 252 + n() * 2;
        const l = high ? 0.82 : range(0.16, 0.52);
        dot(
          x,
          y,
          range(0.67, 2.11),
          l * (1 - 0.68 * z),
          mix(depth, surf, high ? 0.64 : r() * 0.49),
          8,
          a,
          wave,
          phase,
          z,
        );
      }
    }
  }

  function passage() {
    const apricot = colour(0xffae6f),
      ember = colour(0xf27b6b),
      wisteria = colour(0x978ab7);
    const cx = 1124,
      cy = 386,
      R = 169;
    air(shell, 680, (x, y) => y > 496);
    // A low disk of broken warm light over the estuary.
    for (let i = 0; i < 32100; i++) {
      const t = tau * r(),
        rho = R * sqrt(r()),
        x = rho * cos(t),
        y = rho * sin(t);
      const hue = clamp(0.41 - (0.5 * y) / R);
      const haze = 0.68 + 0.22 * sin(y * 0.69 + 0.42 * cos(x * 0.046)) ** 3;
      dot(cx + x, cy + y, range(0.63, 2.14), range(0.2, 0.89) * haze * (1 - y * 0.0018), mix(ember, ivory, hue));
    }
    for (let i = 0; i < 9300; i++) {
      const t = tau * r(),
        rad = R + r() ** 3 * 168 + n() * 0.74;
      dot(
        cx + cos(t) * rad,
        cy + sin(t) * rad,
        range(0.64, 2.13),
        r() * 0.58 * exp(-(rad - R) * 0.023),
        mix(apricot, ivory, r()),
      );
    }
    for (let i = 0; i < 1860; i++) {
      const t = tau * r(),
        rho = R * sqrt(r());
      dot(cx + rho * cos(t), cy + rho * sin(t), range(8, 38), range(0.009, 0.052), apricot, 1);
    }
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 4630; i++) {
        const x = range(230, 1730),
          v = r() ** 2;
        const y =
          575 +
          23 * k -
          64 * bell((x - 1410 + k * 205) / 154) -
          65 * bell((x - 746 + k * 47) / 208) +
          14 * sin(0.017 * x + 3 * k) +
          6 * cos(x * 0.037 + 0.5 * k) +
          3 * sin(x * 0.087 + 6 * k);
        dot(
          x,
          y + v * 48 + n() * 1.42,
          range(0.7, 1.93),
          range(0.05, 0.62) * (1 - v),
          mix(rose, wisteria, 0.32 + 0.27 * k),
        );
      }
    }
    for (let k = 0; k < 128; k++) {
      const q = r(),
        y = 599 + q * 235,
        offset = n() * 54;
      const x0 = cx + offset * (1 + q),
        len = range(38, 286);
      for (let i = 0; i < 83; i++) {
        const u = range(-1, 1),
          x = x0 + u * len;
        dot(
          x,
          y + n() * 1.02,
          range(0.58, 2.04),
          r() * 0.61 * (1 - abs(u)) * (1 - q),
          mix(rose, ivory, r()),
          0,
          7,
          1,
          y * 0.17,
          0.16,
        );
      }
    }
    flock();
  }

  function flock() {
    for (const bird of [
      [1308, 211, 0.36, 2.5, 0.29],
      [1249, 142, 0.29, 3, 0.33],
      [1204, 390, 0.43, 3.83, -0.13, true],
      [1109, 329, 0.54, 0.9, 0.25, true],
      [1161, 461, 0.34, 1.7, -0.46, true],
      [1042, 413, 0.39, 3.15, -0.34, true],
      [963, 188, 0.62, 5.12, 0.29],
      [643, 407, 0.53, 5.1, -0.36],
      [774, 310, 1.1, 1.56, -0.28],
      [859, 455, 0.71, 0.7, 0.51],
    ])
      crane(...bird);
  }

  // Crane viewed slightly from above. The wrist leads the primaries and the
  // opposing wings bank at different heights around the same shoulder.
  function crane(x, y, size, phase, tilt, back = false) {
    const apricot = colour(0xffae6f),
      wisteria = colour(0x978ab7);
    const speed = 1.12 + 0.35 / (0.55 + size) + r() * 0.11,
      ink = colour(0x1b1826);
    const count = (f) => Math.round(f * size ** 1.57);
    function mark(u, v, d, a, c, span = 0) {
      const h = abs(span),
        b = span < 0 ? -1 : 1;
      const swing = sin(phase - 0.63 * h);
      const lift = -(0.69 * swing + 0.14 + tilt * b) * 114 * h - 9 * sin(PI * h);
      const sweep = b * (66 - 16 * swing * swing) * h;
      const xx = x + (u + sweep) * size,
        yy = y + (v + lift) * size;
      dot(
        xx,
        yy,
        d * (0.71 + 0.36 * size),
        a * (back ? 1 : 0.68),
        back ? ink : c,
        back ? 12 : 11,
        span,
        size,
        phase,
        speed,
      );
    }
    // Long legs, neck, crown and tapering bill.
    function stroke(xa, ya, xb, yb, w1, w2, a, c, arc = 0) {
      const len = hypot(xa - xb, ya - yb),
        N = count(len * (1.9 + w1 * 0.85));
      for (let i = 0; i < N; i++) {
        const t = r(),
          w = (1 - t) * w1 + t * w2;
        mark(
          xa * (1 - t) + xb * t,
          ya * (1 - t) + yb * t + range(-1, 1) * w + arc * sin(t * PI),
          range(0.82, 1.94),
          a * range(0.45, 1.03),
          c,
        );
      }
    }
    for (const s of [-1, 1]) stroke(12, 1, 108 + s * 3, 13 + s * 1.95, 1.2, 0.42, 0.7, apricot, 1.15);
    stroke(-80, -11, -41, -6, 2.8, 2.6, 0.86, ivory, -0.65);
    stroke(-41, -6, -7, 0, 2.6, 7.3, 0.69, silver, 1.65);
    stroke(-111, -12, -83, -12, 0.1, 2.3, 0.9, apricot);
    for (let i = 0; i < count(114); i++) {
      const t = tau * r(),
        rho = sqrt(r());
      mark(-80 + 6 * rho * cos(t), -12 + 4.7 * rho * sin(t), range(0.77, 1.65), 0.91, sin(t) < -0.42 ? rose : ivory);
    }
    for (const side of [-1, 1]) {
      const near = side === 1;
      // Splayed primary tips, separated at the leading edge, then a row
      // of overlapping secondaries, with shorter coverts above them.
      for (let j = 0; j < 26; j++) {
        const primary = j < 10,
          f = j / 9;
        const end = primary ? 1.01 - 0.24 * f + 0.068 * sin(f * PI) : 0.78 - (j - 9) * 0.044;
        const root = primary ? 0.53 - 0.045 * f : max(0.019, end - 0.09);
        const tip = primary ? -14 + 77 * f : 64 - (j - 9) * 1.96;
        const base = primary ? -17 + 25 * f : -13 + 9 * (1 - end);
        const width = primary ? 5.6 : 6.86;
        for (let i = 0; i < count(primary ? 144 : 106); i++) {
          const t = r(),
            h = root + (end - root) * t;
          const b = range(-1, 1) * width * (0.42 + 0.58 * sin(PI * t)) * (1 - t ** 7);
          const u = base + (tip - base) * t - 7 * sin(PI * t) + b;
          const v = -3 - 11 * sin(h * PI) + t * (primary ? 6 : 13) + b * 0.41 + n() * 1.01;
          const col = mix(near ? shell : wisteria, ivory, (1 - t) * 0.85);
          const a = (near ? 0.58 : 0.39) * (0.34 + 0.6 * r()) * (primary ? 0.84 : 1) * (i % 4 === 0 ? 1.75 : 0.87);
          mark(u, v, range(0.68, 1.81), a, col, side * h);
        }
      }
      for (let i = 0; i < count(1570); i++) {
        const h = 0.71 * r(),
          u = r(),
          xx = -18 - 6 * sin(h * PI) + u * (38 - 21 * h);
        mark(
          xx,
          -3 - 11 * sin(h * PI) + n() * 2.3 + 5 * u,
          range(0.73, 1.72),
          range(0.21, 0.59) * (near ? 1 : 0.54),
          mix(shell, ivory, 1 - u),
          side * h,
        );
      }
    }
    for (let i = 0; i < count(1150); i++) {
      const t = r(),
        s = range(-1, 1);
      mark(
        -31 + t * 81,
        s * 10.8 * sin(pow(t, 0.74) * PI) + t * 3.7,
        range(0.73, 1.87),
        range(0.26, 0.68),
        mix(wisteria, ivory, 0.55 - 0.43 * s),
      );
    }
  }

  // Hand-placed scaffolds carry the silhouette. A continuous change in
  // width, grain and illumination gives the wood a lit and a shaded edge.
  function branch(path, base, tip, ink, lit, energy = 1) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = path;
    const length = hypot(x0 - x1, y0 - y1) + hypot(x1 - x2, y1 - y2) + hypot(x2 - x3, y2 - y3);
    const count = length * (0.71 + base * 0.23);
    for (let i = 0; i < count; i++) {
      const t = r(),
        s = 1 - t,
        k = range(-1, 1);
      const x = bez(x0, x1, x2, x3, t),
        y = bez(y0, y1, y2, y3, t);
      const dx = (x1 - x0) * s * s + 2 * (x2 - x1) * s * t + (x3 - x2) * t * t;
      const dy = (y1 - y0) * s * s + 2 * (y2 - y1) * s * t + (y3 - y2) * t * t;
      const d = hypot(dx, dy) || 1;
      const w = (base * s + tip * t) * (k + 0.054 * sin(t * 19)) * (1 + 0.09 * sin(t * 14));
      const edge = abs(k) ** 4,
        l = (0.21 + 0.48 * edge + 0.31 * clamp(-k)) * (0.7 + 0.3 * cos(k * 28 + t * 3));
      dot(
        x - (w * dy) / d + n() * 0.46,
        y + (w * dx) / d + n() * 0.49,
        range(0.68, 1.94),
        energy * l * range(0.24, 0.84),
        mix(ink, lit, edge * 0.45 + 0.2),
      );
    }
  }

  function willow() {
    const chartreuse = colour(0xd5ed7f),
      jade = colour(0x63cc98),
      sky = colour(0x81c9cf),
      bark = colour(0xaa8c75);
    air(chartreuse, 830, (x, y) => y > 640);
    // Old wood, a broad root flare, a split trunk and arched boughs.
    const timber = (p, w, t = 1) => branch(p, w, t, bark, ivory);
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const x = 974 + s * range(42, 161);
        timber([978 + n() * 18, 612 + n() * 13, 961, 659, 978 + s * 47, 670, x, 674 + n() * 4], range(3, 12), 0.3);
      }
    timber([978, 669, 1010, 575, 875, 532, 951, 379], 35, 12);
    timber([972, 645, 949, 535, 1060, 498, 1034, 343], 22, 9);
    timber([934, 535, 915, 436, 858, 445, 802, 343], 15, 7);
    timber([931, 489, 863, 373, 985, 334, 940, 236], 13, 4);
    timber([988, 536, 1047, 432, 1153, 471, 1189, 292], 11, 4);
    timber([1015, 474, 1064, 409, 1006, 357, 1086, 238], 7);
    timber([945, 408, 1008, 359, 1021, 280, 1017, 187], 7);
    const groups = [
      [809, 363, 653, 311, 298, 79],
      [855, 405, 711, 260, 278, 68],
      [902, 404, 787, 215, 249, 77],
      [944, 306, 866, 176, 236, 62],
      [952, 318, 929, 142, 177, 77],
      [966, 359, 994, 176, 191, 66],
      [1043, 367, 1079, 159, 215, 75],
      [1067, 308, 1162, 215, 256, 66],
      [1167, 376, 1247, 269, 279, 67],
      [1180, 353, 1296, 348, 298, 62],
      [1118, 421, 1143, 294, 221, 89],
      [919, 405, 811, 307, 244, 81],
      [1046, 385, 1058, 251, 181, 62],
      [945, 350, 921, 242, 166, 82],
      [810, 358, 724, 376, 240, 69],
      [1180, 365, 1210, 376, 208, 61],
    ];
    for (const [x0, y0, cx, cy, len, w] of groups) {
      const side = Math.sign(cx - 970);
      timber([x0, y0, x0 + side * 28, cy + 41, cx - side * 50, cy - 25, cx, cy + 12], 6, 0.9);
      // The hanging switches have different lengths, wind response and
      // exposure. Sparse pairs of slender leaves pick out the tips.
      for (let i = 0; i < 42; i++) {
        const f = range(-1, 1),
          dx = w * f;
        const x1 = cx + dx * 0.41,
          y1 = cy + 22 * f * f + n() * 15;
        const L = len * (0.32 + 0.84 * r()),
          dr = side * range(8, 44) + dx;
        const sway = range(3, 11),
          ph = x1 * 0.012 + n() * 0.24;
        const c = mix(jade, chartreuse, r() * 0.86);
        const tint = range(0.26, 0.78) * (i % 6 === 0 ? 1.24 : 0.78),
          bend = n() * 6;
        const count = L * range(0.43, 0.97);
        for (let j = 0; j < count; j++) {
          const t = r(),
            v = 1 - t;
          const x = x1 + dr * (1 - exp(-t * 5.7)) + bend * t * t + 2 * sin(14 * t + ph);
          const y = y1 - 46 * sin(t * PI) * exp(-3.9 * t) + t * L;
          const d = range(0.62, 1.96),
            l = tint * (0.55 + 0.45 * cos(t * 14 + ph) ** 2);
          const grain = mix(c, ivory, clamp(0.53 - t * 0.72 + range(-0.3, 0.36)));
          const leaf = r() < 0.38,
            q = leaf ? range(-1, 1) : 0;
          const wind = sway * t ** 1.62;
          dot(x + n() * 0.7 + q * 3, y + n() * 0.74 + abs(q) * 6, d, l, grain, 0, wind, t, ph, 0.37);
          if (leaf) dot(x + q * 4, y + abs(q) * 6 + 1.7, d * 0.75, l * 0.81, grain, 0, wind, t, ph, 0.37);
          if (r() < 0.019) dot(x, y, range(5, 17), l * 0.14, grain, 1, wind, t, ph, 0.37);
          if (t > 0.89 && y < 650 && r() < 0.075)
            dot(x + n() * 11, y + 25 * r(), range(1, 2.1), r() * 0.74, ivory, 0, wind + 3, t, ph + 0.2, 0.37);
        }
      }
    }
    if (id === 15) return;
    // Reflected light is broken into short glancing, horizontal ribbons.
    for (let i = 0; i < 124; i++) {
      const z = r(),
        x0 = 980 + n() * 178,
        y0 = 678 + z * z * 223,
        span = range(14, 147);
      for (let j = 0; j < 72; j++) {
        const u = range(-1, 1);
        dot(
          x0 + span * u,
          y0 + 1.2 * n(),
          range(0.62, 2.08),
          (0.3 + 0.47 * r()) * (1 - u * u) * (1 - z * 0.63),
          mix(jade, sky, r()),
          0,
          5,
          1,
          y0 * 0.4,
          0.23,
        );
      }
    }
    for (const [cx, cy, span] of [
      [671, 668, 87],
      [1289, 672, 78],
      [782, 708, 104],
    ]) {
      for (let k = 0; k < 3; k++)
        for (let j = 0; j < 300; j++) {
          const t = r() * tau,
            v = 0.22 + k * 0.32;
          dot(
            cx + cos(t) * span * v + n() * 0.38,
            cy + sin(t) * span * 0.1 * v + n() * 0.43,
            range(0.56, 1.51),
            range(0.15, 0.47),
            ice,
            15,
            cx,
            cy,
            v,
            span,
          );
        }
    }
    for (let i = 0; i < 158; i++) {
      const x = 970 + n() * 210,
        y = 393 + n() * 166;
      glint(x, y, range(1.16, 3.18), range(0.18, 0.8), chartreuse, 8, 7, r() * tau, 0.22);
    }
  }
  function pines() {
    const frost = colour(0xcbecf6),
      fog = colour(0x749ebc),
      needle = colour(0x65a8a7),
      rock = colour(0x837992);
    air(silver, 1750, (x, y) => y > 603);
    const moonX = 1198,
      moonY = 241;
    for (let i = 0; i < 11700; i++) {
      const angle = r() * tau,
        d = 74 * sqrt(r()),
        x = d * cos(angle),
        y = d * sin(angle);
      if (hypot(x + 26, y + 15) < 76) continue;
      dot(
        moonX + x,
        moonY + y,
        range(0.67, 2.13),
        range(0.19, 0.64) * (0.72 + (0.32 * y) / 74),
        mix(shell, ivory, r()),
      );
      if (i % 6 === 0) dot(moonX + x, moonY + y, range(6, 18), 0.054, shell, 1);
    }
    // Several distant ridges erode into mist at their feet.
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 6910; i++) {
        const x = range(175, 1760),
          v = r() ** 2;
        const y =
          562 +
          k * 66 -
          178 * bell((x - 1380 + k * 224) / 188) -
          140 * bell((x - 570 - k * 125) / 211) +
          38 * sin(x * 0.011 + 2.8 * k) +
          9 * cos(x * 0.034) +
          6 * sin(x * 0.073 + 1.3 * k) +
          3 * cos(x * 0.124);
        dot(x, y + v * 140 + n() * 1.33, range(0.7, 1.91), range(0.12, 0.48) * (1 - v) ** 2, mix(fog, iris, 0.21 * k));
      }
    }
    const ridge = (x) =>
      696 - 43 * bell((x - 967) / 197) + 0.00076 * (x - 947) ** 2 + 11 * sin(x * 0.036) + 3 * sin(x * 0.132);
    for (let i = 0; i < 13300; i++) {
      const x = 956 + n() * 194,
        z = r() ** 2;
      dot(
        x,
        ridge(x) + z * 116 + 1.75 * n(),
        range(0.61, 2.18),
        range(0.14, 0.65) * (1 - z),
        mix(rock, frost, (1 - z) * 0.49),
      );
    }
    function pine(x, H, lean, dimmer) {
      const y = ridge(x) + 13;
      const trunk = (t) => x + lean * t ** 2 + sin(t * 8) * H * 0.013;
      const w = H * 0.019;
      for (let k = 0; k < 8; k++) {
        const a = k / 8,
          b = (k + 1) / 8;
        branch(
          [trunk(a), y - a * H, trunk(a), y - (a + 0.05) * H, trunk(b), y - (b - 0.04) * H, trunk(b), y - b * H],
          w * (1 - a),
          w * (1 - b),
          rock,
          shell,
          dimmer * 1.8,
        );
      }
      const count = H * 0.14;
      for (let k = 0; k < count; k++) {
        const side = k % 2 === 0 ? 1 : -1,
          t = 0.19 + (0.81 * (k + r())) / count,
          u = 1 - t;
        const length = H * pow(u, 0.62) * range(0.161, 0.406) * (side > 0 ? 0.76 : 1.05);
        const x0 = trunk(t),
          y0 = y - H * t,
          turn = n() * 0.11;
        const slope = range(0.056, 0.33) + 0.24 * sin(7 * t);
        const px = (f) => x0 + side * length * f + 3 * sin(f * 6);
        const py = (f) => y0 + length * (slope * f - 0.35 * f ** 3 + 0.067 * sin(4 * f) + turn * f);
        if (length < 1) continue;
        branch(
          [x0, y0, px(0.42), py(0.42) + length * 0.046, px(0.73), py(0.78), px(1), py(1)],
          2.9 * u + 0.37,
          0.27,
          rock,
          frost,
          0.8 * dimmer,
        );
        if (t < 0.32 && r() < 0.64) continue;
        const seed = r(),
          density = range(0.41, 1.21);
        for (let j = 0; j < length * 0.33 + 3; j++) {
          const f = range(0.11, 1.04),
            sz = H * (0.014 + 0.023 * r()) * (1 - 0.66 * f);
          const a = range(0.15, 0.52) * dimmer * density;
          const tint = mix(needle, frost, 0.12 + 0.48 * seed);
          for (let i = 0; i < sz * 1.91 + 3; i++) {
            const z = r(),
              dx = n() * sz * 0.41 + side * z * sz * 0.65,
              dy = -z * sz * (1 + 0.4 * r()) + n() * 1.7;
            const c = z > 0.72 && seed > 0.41 ? mix(frost, ivory, r() * 0.41) : tint;
            dot(
              px(f) + dx,
              py(f) + dy,
              range(0.65, 2.09),
              a * (0.67 + z * 0.74),
              c,
              0,
              1.6 * f,
              -0.4 * f,
              y0 * 0.008,
              0.25,
            );
          }
        }
      }
    }
    for (const [x, h, l, d] of [
      [694, 203, -7, 0.55],
      [785, 304, -24, 0.65],
      [1229, 255, -33, 0.56],
      [1332, 184, -17, 0.47],
      [1134, 347, -13, 0.83],
      [880, 395, -53, 0.89],
      [1010, 549, -36, 1.16],
    ])
      pine(x, h, l, d);
    for (let i = 0; i < 560; i++) {
      const x = 1000 + n() * 271,
        y = 462 + n() * 172;
      glint(x, y, range(0.58, 2.64), r() * 0.64, ice, 13, 23, r() * tau, range(0.07, 0.18));
    }
  }

  if (id >= 13) {
    if (typeof drawThird === 'undefined') importScripts('third.js');
    drawThird(id, { ...tools, crane, branch, willow, bez, bell });
  } else [shadow, breaker, passage, willow, pines][id - 8]();
}
if (typeof window !== 'undefined') window.drawSecond = drawSecond;
