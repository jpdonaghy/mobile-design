const { sin, cos, pow, sqrt, exp, abs, max, PI, hypot, floor } = Math;
const tau = 2 * PI;

// A single shoaling section of a sloped beach. Depth-averaged mass and
// cross-shore momentum use hydrostatic reconstruction and local Rusanov
// fluxes. After spin-up, record one period for every slice of the wave.
let shoreCache;
function shoreline() {
  if (shoreCache) return shoreCache;
  const N = 256,
    frames = 192,
    dx = 0.2,
    g = 9.81,
    period = 8.4,
    sub = 9,
    dt = period / (sub * frames);
  const field = new Float32Array(N * frames * 4),
    row = () => new Float64Array(N + 2);
  const bed = row(),
    h = row(),
    q = row(),
    u = row(),
    f = row(),
    lm = row(),
    rm = row();
  const min = Math.min,
    max = Math.max,
    sqrt = Math.sqrt;
  for (let j = 0; j <= N + 1; j++) {
    bed[j] = max(-4, (j * dx - 36) * 0.135);
    h[j] = max(0, -bed[j]);
  }
  for (let k = 0; k < sub * frames * 6; k++) {
    const phase = (k / (sub * frames)) % 1;
    const eta = 1.28 * Math.exp(-(((phase - 0.21) / 0.078) ** 2)) - 0.24;
    const forward = 4 * Math.sqrt(g * (4 + eta)) - 2 * sqrt(g * 4);
    const backward = q[1] / h[1] - 2 * sqrt(g * h[1]);
    h[0] = (forward - backward) ** 2 / (16 * g);
    q[0] = 0.5 * h[0] * (forward + backward);
    for (let j = 0; j <= N + 1; j++) u[j] = h[j] > 0.001 ? q[j] / h[j] : 0;
    for (let j = 0; j <= N; j++) {
      const z = max(bed[j], bed[j + 1]),
        l = max(0, h[j] + bed[j] - z),
        r = max(0, h[j + 1] + bed[j + 1] - z);
      const a = u[j],
        b = u[j + 1],
        speed = max(Math.abs(a) + sqrt(g * l), Math.abs(b) + sqrt(g * r));
      f[j] = 0.5 * (a * l + b * r - speed * (r - l));
      const m = 0.5 * (a * a * l + b * b * r + 0.5 * g * (l * l + r * r) - speed * (b * r - a * l));
      lm[j] = m + 0.5 * g * (h[j] * h[j] - l * l);
      rm[j] = m + 0.5 * g * (h[j + 1] * h[j + 1] - r * r);
    }
    for (let j = 1; j <= N; j++) {
      h[j] = max(0, h[j] + (dt / dx) * (f[j - 1] - f[j]));
      q[j] =
        h[j] < 0.001
          ? 0
          : (q[j] + (dt / dx) * (rm[j - 1] - lm[j])) / (1 + (0.032 * dt * Math.abs(u[j])) / max(0.013, h[j]));
    }
    if (k % sub === 0 && k >= 5 * sub * frames) {
      const t = (k / sub) % frames;
      let front = N;
      while (front > 1 && h[front] < 0.038) front--;
      for (let j = 0; j < N; j++) {
        const i = 4 * (t * N + j);
        field[i] = bed[j] + h[j];
        field[i + 1] = u[j];
        field[i + 2] = h[j];
        field[i + 3] = front * dx;
      }
    }
  }
  // Locate the advancing bore by the steepest negative surface gradient.
  // Store a single row of depth, height, velocity and wet edge. The rest
  // of the simulation is discarded before the drawing enters the GPU.
  const table = new Float32Array(frames * 4);
  for (let frame = 0; frame < frames; frame++) {
    const f = (frame + 40) % frames,
      row = f * N * 4;
    const p = frame / frames,
      estimate = (74 - 32 * p) * p;
    let at = 1,
      score = -Infinity;
    for (let i = 1; i < N - 3; i++) {
      const k = row + 4 * i;
      if (field[k + 2] < 0.025) continue;
      const value = field[k] - field[k + 12] - 0.005 * (i * dx - estimate) ** 2;
      if (value > score) {
        score = value;
        at = i;
      }
    }
    const sample = row + 4 * max(0, at - 5);
    table[frame * 4] = at * dx;
    table[frame * 4 + 1] = max(0.04, field[sample] - max(0, bed[max(0, at - 5)]));
    table[frame * 4 + 2] = field[sample + 1];
    table[frame * 4 + 3] = field[row + 3];
  }
  const out = new Float32Array(table.length);
  for (let i = 0; i < frames; i++)
    for (let j = -4; j <= 4; j++) {
      for (let c = 0; c < 4; c++) {
        const q = c === 3 ? (i + j + frames) % frames : min(frames - 1, max(0, i + j));
        out[i * 4 + c] += (table[q * 4 + c] * (5 - Math.abs(j))) / 25;
      }
    }
  return (shoreCache = out);
}

// Round IV. Smooth the solution once in the worker. Only the strand line
// is circular. Repeating a crest position would join the beach to the horizon.
let fluidCache;
export function fluidShore() {
  if (fluidCache) return fluidCache;
  const input = shoreline(),
    count = input.length / 4;
  const output = new Float32Array(input.length);
  const edgeAt = (i) => input[4 * ((i + count) % count) + 3];
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 4; c++) {
      const sigma = [2.25, 2.15, 2.25, 3.9][c],
        radius = Math.ceil(sigma * 3);
      let sum = 0,
        weight = 0;
      for (let j = -radius; j <= radius; j++) {
        const t = i + j,
          w = Math.exp(-0.5 * (j / sigma) ** 2);
        let value;
        if (c === 3) {
          // The two moving shorelines merge with a common tangent.
          const a = edgeAt(t),
            b = edgeAt(t + count / 2) - 1.85;
          value = 0.5 * (a + b + Math.hypot(a - b, 0.54));
        } else value = input[4 * Math.max(0, Math.min(count - 1, t)) + c];
        sum += w * value;
        weight += w;
      }
      output[i * 4 + c] = sum / weight;
    }
  }
  fluidCache = output;
  return output;
}

const bell = (x) => exp(-x * x);
export function shorebreak({ dot, air, colour, mix, r, n, range, clamp, silver, ice, ivory, shell }) {
  const sea = colour(0x338bb4),
    mint = colour(0x7cfae2),
    white = colour(0xe3ffff),
    turquoise = colour(0x21c6c4),
    sand = colour(0xe69f6d);
  air(ice, 440, (_x, y) => y > 280);
  const table = fluidShore();
  // Reference pose for spatial matching to the lettering and still views.
  function mark(s, v, d, a, c, kind, b, j) {
    let phase = (1.41 - 0.081 * s + 0.003 * sin(6.3 * s) + 0.0017 * sin(13 * s)) % 1;
    phase -= 0.028 * sin(tau * (phase - 0.41));
    const index = 4 * floor(phase * 192);
    const q = table[index],
      h = table[index + 1],
      wet = table[index + 3];
    const fall = clamp((phase - 0.357) * 8.4) * v;
    let depth = q,
      height = h * (0.52 + 0.83 * bell(s * 1.27));
    if (kind <= 21) {
      depth += v * v * 4.7 - 1.47 * sin(PI * v);
      height *= 0.5 + 0.5 * cos(PI * v);
    } else if (kind === 22) {
      depth += fall * 2.5;
      height = max(0, height + 1.15 * fall - 4.905 * fall * fall);
    } else if (kind === 23) height += v * 0.56 - 0.72 * v * v;
    else if (kind === 24) {
      depth += 2 + v * 3;
      height = v * (1 - v) * 0.39;
    } else {
      depth = kind === 25 ? v : wet - v * 5.7;
      height = 0;
    }
    const x = 974 + (s * 508 * 38) / (64 - depth) + (kind < 26 ? -(depth - 25) * 21 : 0) + b,
      y = 355 + 3.3 * depth + 0.111 * depth * depth + 3 * s - (119 + 2.9 * depth) * height + j;
    dot(x, y, d, a, c, kind, s, v, b, j);
  }
  // Lines and suspended grains inside the water. The same particles
  // travel over the crest so an unbroken swell has a moving surface.
  for (let i = 0; i < 36200; i++) {
    const s = range(-1.37, 1.47),
      v = r(),
      d = range(0.65, 2.1),
      shine = 0.61 + 0.27 * cos(s * 119 + v * 3) + 0.22 * cos(s * 44);
    const tone = mix(turquoise, sea, clamp(0.24 + 0.34 * sin(s * 17) + 0.21 * n()));
    mark(s, v, d, range(0.24, 0.87) * shine, tone, 20, n() * 1.5, n() * 2.5);
  }
  for (let m = 0; m < 103; m++) {
    const s = range(-1.29, 1.34),
      weight = range(0.23, 0.74);
    for (let i = 0; i < 126; i++)
      mark(s + n() * 0.0017, r(), range(0.61, 1.71), weight, mix(mint, ice, r()), 21, n(), n());
  }
  for (let i = 0; i < 21200; i++) {
    const s = range(-1.33, 1.6),
      v = r() < 0.31 ? r() : 1 - r() ** 4;
    mark(s, v, range(0.73, 2.31), range(0.28, 0.93), mix(mint, white, r()), 22, n() * 2.15, n() * 2.96);
  }
  for (let i = 0; i < 10500; i++)
    mark(range(-1.23, 1.3), r(), range(0.61, 2.47), range(0.22, 0.91), mix(white, ice, r()), 23, n(), n() * 1.1);
  for (let i = 0; i < 14900; i++)
    mark(range(-1.26, 1.47), r(), range(0.73, 2.32), range(0.18, 0.96), mix(white, mint, r()), 24, n(), n() * 5);
  for (let i = 0; i < 11300; i++)
    mark(
      range(-1.27, 1.38),
      range(16, 42),
      range(0.63, 2.25),
      range(0.12, 0.5),
      mix(ice, sea, r()),
      25,
      n() * 3,
      n() * 1.6,
    );
  // Strand line and branching remnants of the previous wave.
  for (let i = 0; i < 16900; i++) {
    const s = range(-0.925, 0.99),
      v = r() ** 3,
      c = mix(mint, ivory, 0.46 + 0.53 * r());
    mark(s, v, range(0.7, 2.1), range(0.23, 0.82) * (1 - v * 0.56), c, v < 0.16 ? 26 : 27, n() * 3.4, n() * 0.91);
  }
  // A second, smaller pulse follows the first as the foam retreats.
  for (let i = 0; i < 35300; i++) {
    const s = range(-1.43, 1.58),
      v = r(),
      kind = i % 10 < 5 ? 30 : i % 10 < 8 ? 32 : i % 10 === 8 ? 33 : 34;
    dot(
      974 + s * 445,
      385 + v * 97,
      range(0.73, 2.23),
      range(0.29, 0.86),
      kind === 30 ? turquoise : mix(mint, white, r()),
      kind,
      s,
      v,
      n() * 1.65,
      n() * 2.9,
    );
  }
  for (let i = 0; i < 134; i++) {
    const s = range(-0.89, 0.84),
      v = range(0.08, 1.9),
      len = range(0.012, 0.13),
      ph = r() * tau;
    for (let j = 0; j < 65; j++) {
      const t = range(-1, 1);
      mark(
        s + len * t,
        v + 0.09 * sin(5 * t + ph),
        range(0.58, 1.85),
        (0.28 + 0.39 * r()) * (1 - t * t),
        mix(silver, mint, r()),
        28,
        n(),
        n(),
      );
    }
  }
  for (let i = 0; i < 7500; i++) {
    const x = range(160, 1740),
      y = 652 + (x - 970) * 0.039 + abs(n()) * 94;
    const light = 0.28 + 0.55 * bell((x - 1055) / 161) + 0.18 * sin(x * 0.04);
    dot(x, y, range(0.58, 1.85), r() * 0.68 * light, mix(sand, shell, r() * 0.56));
  }
}

export function passage({ dot, air, colour, mix, r, n, range, clamp, silver, iris, ivory, shell, rose, readPoints }) {
  const cx = 1108,
    cy = 341,
    R = 141;
  const amber = colour(0xffba74),
    copper = colour(0xef7958),
    mauve = colour(0xb787b5),
    indigo = colour(0x6667a3);
  air(shell, 683, (x, y) => y > 499 || hypot(x - cx, y - cy) < R + 11);
  // The bright upper limb, dark basalt plains and a band of thin haze
  // give the moon a mass of its own. Leave a gap over the far water.
  function basin(x, y) {
    const v = 4 * sin(x * 0.27 + y * 0.18) + 2 * cos(0.47 * x - y * 0.22) + 6 * sin(0.18 * y);
    const p = (a, b, c, d) => bell((x - a + v) / c) * bell((y - b - v * 0.36) / d);
    return clamp(
      p(-67, -42, 44, 48) +
        p(-38, -36, 29, 31) +
        p(26, -56, 34, 32) +
        p(59, -18, 36, 31) +
        p(-67, 32, 39, 26) +
        p(-25, 7, 18, 21) +
        p(88, -48, 16, 14) +
        p(85, 32, 14, 17),
    );
  }
  for (let i = 0; i < 31600; i++) {
    const t = tau * r(),
      radius = sqrt(r()) * R,
      x = cos(t) * radius,
      y = sin(t) * radius;
    const v = clamp(0.6 - (0.52 * y) / R + (0.16 * x) / R + 0.09 * n());
    const veil = 0.78 - 0.34 * bell((y - 78 + sin(x * 0.026) * 5) / 6) - 0.28 * bell((y - 97 - 0.055 * x) / 2);
    const value = veil * (1 - 0.59 * basin(x, y)) * (1 - 0.17 * (radius / R) ** 5);
    const tone = v < 0.5 ? mix(copper, amber, 2 * v) : mix(amber, ivory, 2 * v - 1);
    dot(cx + x, cy + y, range(0.64, 2.04), value * range(0.24, 0.94), tone);
    if (i % 15 === 0) dot(cx + x, cy + y, range(6, 27), value * 0.066, tone, 1);
  }
  for (let i = 0; i < 13700; i++) {
    const t = tau * r(),
      h = r() ** 3 * 121,
      radius = R + n() * 0.49 + h;
    const c = mix(amber, ivory, 0.64 - 0.3 * sin(t));
    dot(
      cx + radius * cos(t),
      cy + radius * sin(t),
      range(0.65, 1.78),
      r() * 0.54 * exp(-h / 25) * (0.75 - 0.5 * sin(t)),
      c,
    );
  }
  // The river opens below the moon. Opposing promontories frame the
  // reflected path and break into islands as they come towards us.
  function headland(left, x1, baseline, height, tint, growth) {
    // Carry every ridge, its shoreline and its reflection past the crop.
    const x0 = left ? -24 : 1944,
      span = x1 - x0;
    const top = (u) =>
      baseline -
      height *
        (1 - u) ** 0.76 *
        (0.83 +
          0.13 * sin(11 * u + height) +
          0.11 * cos(u * 23) +
          0.051 * sin(47 * u + 1.78) +
          0.028 * cos(91 * u) +
          0.014 * sin(u * 284));
    for (let i = 0; i < 6100; i++) {
      const u = r(),
        x = x0 + u * span,
        y = top(u),
        d = r() ** 1.74;
      const a =
        (0.24 + 0.45 * r()) *
        (1 - 0.75 * d) *
        (0.96 - 0.58 * u ** 4) *
        (0.64 + 0.24 * sin(x * 0.026) + 0.12 * sin(x * 0.17));
      const l = mix(tint, shell, clamp(0.34 * (1 - d) + 0.36 * u));
      dot(x, y + d * (baseline - y) + n() * 0.84, range(0.63, 1.93), a, l);
      if (i % 4 === 0) dot(x, baseline + n() * 1.27, range(0.74, 2.09), range(0.06, 0.39), l);
      if (i % 3 === 0)
        dot(
          x + n() * 3.1,
          baseline + (baseline - y) * r() * 0.57,
          range(0.62, 1.79),
          a * 0.45,
          tint,
          0,
          4,
          0.5,
          x * 0.01,
          0.29,
        );
    }
    if (growth)
      for (let i = 0; i < 195; i++) {
        const u = r(),
          x = x0 + span * u,
          y = top(u) + 1,
          H = (1 - u * 0.9) * range(5, 29);
        for (let j = 0; j < H * 0.93; j++) {
          const t = r();
          dot(x + n() * t * 0.115 * H, y - (1 - t) * H, range(0.6, 1.76), range(0.12, 0.54), mix(tint, mauve, r()));
        }
      }
  }
  headland(true, 1060, 535, 136, mauve, false);
  headland(false, 1118, 539, 182, rose, false);
  headland(true, 902, 576, 117, indigo, true);
  headland(false, 1197, 604, 124, indigo, true);
  headland(true, 722, 666, 113, indigo, true);
  for (let i = 0; i < 284; i++) {
    const t = r() ** 1.41,
      y = 537 + t * 228,
      x = cx + n() * (47 + 83 * t),
      len = range(7, 97) * (1 + t * 0.54);
    const light = (0.33 + 1.11 * bell((x - cx) / 86)) * (1 - 0.83 * t);
    const c = mix(copper, ivory, clamp(0.73 - 0.71 * t + n() * 0.19));
    for (let j = 0; j < 59; j++) {
      const u = range(-1, 1);
      dot(
        x + u * len,
        y + n() * (0.52 + t),
        range(0.54, 2.17),
        light * r() * (1 - u * u),
        c,
        0,
        4 + 7 * t,
        0.53,
        y * 0.29,
        0.32,
      );
    }
  }
  for (let i = 0; i < 4800; i++) {
    const x = range(0, 1920),
      y = 550 + r() ** 2 * 212;
    dot(x, y, range(0.59, 2.01), r() ** 2 * 0.29, mix(iris, rose, r()), 0, 4, 0.74, y * 0.16, 0.25);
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

  const flockStart = readPoints().length;
  for (const b of [
    [1342, 237, 0.34, 2.5, 0.29],
    [1274, 177, 0.31, 3, 0.33],
    [1150, 304, 0.53, 0.95, 0.28, true],
    [1067, 365, 0.37, 3.15, -0.34, true],
    [1183, 387, 0.33, 1.71, -0.34, true],
    [968, 153, 0.56, 5.12, 0.29],
    [635, 391, 0.5, 5.12, -0.36],
    [767, 299, 1.09, 1.56, -0.28],
    [859, 418, 0.65, 0.71, 0.51],
  ])
    crane(...b);
  {
    // Project the whole flock farther away without changing a single
    // feather, phase, or point in the landscape.
    const p = readPoints();
    for (let i = flockStart; i < p.length; i += 12) {
      p[i] = 983 + (p[i] - 983) * 0.85;
      p[i + 1] = 316 + (p[i + 1] - 316) * 0.85;
      p[i + 2] *= 0.85;
      p[i + 9] *= 0.85;
    }
  }
}
