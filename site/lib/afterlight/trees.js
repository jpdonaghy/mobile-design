const { sin, cos, exp, abs, PI, hypot, floor } = Math;
const tau = 2 * PI;

// One skyline for the lithographic marks, still image and moving sky.
// The GPU samples the profile *after* drifting the light, so every fold
// disappears behind the same stationary peak as the curtain moves.
let skyline;
export function mountainProfile() {
  if (skyline) return skyline;
  const peaks = [
    [0, 441],
    [114, 393],
    [144, 416],
    [179, 407],
    [245, 469],
    [280, 444],
    [298, 452],
    [337, 412],
    [393, 481],
    [411, 493],
    [496, 463],
    [552, 404],
    [581, 420],
    [616, 398],
    [637, 424],
    [681, 386],
    [704, 382],
    [762, 320],
    [786, 355],
    [802, 352],
    [851, 411],
    [887, 434],
    [904, 426],
    [945, 467],
    [966, 455],
    [989, 457],
    [1033, 409],
    [1051, 425],
    [1086, 397],
    [1117, 383],
    [1132, 359],
    [1143, 362],
    [1180, 302],
    [1196, 324],
    [1207, 319],
    [1231, 364],
    [1249, 357],
    [1274, 383],
    [1310, 410],
    [1344, 433],
    [1362, 419],
    [1384, 424],
    [1442, 362],
    [1496, 438],
    [1556, 412],
    [1588, 435],
    [1631, 403],
    [1661, 451],
    [1709, 471],
    [1812, 386],
    [1841, 410],
    [1875, 391],
    [2048, 476],
  ];
  const out = new Float32Array(2048 * 4);
  for (let x = 0, j = 1; x < 2048; x++) {
    if (x > peaks[j][0]) j++;
    const [x0, y0] = peaks[j - 1],
      [x1, y1] = peaks[j];
    const crag =
      3.1 * Math.sin(0.18 * x) + 1.5 * Math.sin(0.421 * x) + 0.87 * Math.sin(1.078 * x) + 0.56 * Math.cos(2.49 * x);
    out[x * 4] = y0 + ((x - x0) * (y1 - y0)) / (x1 - x0) + crag;
  }
  return (skyline = out);
}
function summit(x) {
  const h = mountainProfile(),
    j = Math.max(0, Math.min(2046, Math.floor(x)));
  return h[j * 4] + (x - j) * (h[j * 4 + 4] - h[j * 4]);
}

function branches({ dot, mix, r, n, range, clamp }) {
  const bez = (a, b, c, d, t) => a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * (1 - t) * t * t + d * t ** 3;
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

  return branch;
}
export function willow({ dot, glint, air, colour, mix, r, n, range, clamp, ice, ivory, readPoints }) {
  const branch = branches({ dot, mix, r, n, range, clamp });

  // Compress the original willow's framing just enough to see the pool.
  // Reflect samples of that exact tree instead of a second set of branches.
  function canopy() {
    const chartreuse = colour(0xd5ed7f),
      jade = colour(0x63cc98),
      bark = colour(0xaa8c75);
    air(chartreuse, 830, (_x, y) => y > 640);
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
          const t = r();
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
  }
  canopy();
  const tree = readPoints(),
    level = 575;
  const green = colour(0x91ca82),
    turq = colour(0x5ac2b4),
    glow = colour(0xe7f992);
  for (let i = 0; i < tree.length; i += 12) {
    if (tree[i + 11] !== 0 && Math.abs(tree[i + 11] - 0.37) > 0.0001) continue;
    tree[i] = 974 + (tree[i] - 974) * 0.87;
    tree[i + 1] = level + (tree[i + 1] - 675) * 0.858;
    tree[i + 2] *= 0.93;
    if (tree[i + 1] > level + 2) tree[i + 3] *= 0.08;
  }
  for (let i = 0; i < tree.length; i += 12) {
    if (tree[i + 7] === 1 || tree[i + 1] > level || tree[i + 1] < 94) continue;
    if (r() > (tree[i + 1] > 445 ? 0.61 : 0.175)) continue;
    const z = clamp((level - tree[i + 1]) / 495);
    const y = level + (level - tree[i + 1]) * 0.51;
    const x = tree[i] + (tree[i] - 974) * z * 0.075;
    const c = [255 * tree[i + 4], 255 * tree[i + 5], 255 * tree[i + 6]];
    const a = tree[i + 3] * (1.18 - 0.62 * z);
    dot(x + n() * (1 + z * 4), y + n() * 0.61, tree[i + 2] * 1.2, a, mix(c, turq, 0.44), 41, z, 0, 0, 0);
  }
  // Flecks of light on the small crosswind ripples, densest by the roots.
  for (let i = 0; i < 408; i++) {
    const z = r() ** 1.8,
      y = level + z * 243,
      x = i < 205 ? 965 + n() * 230 : 974 + (i % 2 ? 1 : -1) * range(310, 1010);
    const len = range(5, 59) * (1 + z * 0.78),
      c = mix(ice, green, r());
    for (let j = 0; j < 29; j++) {
      const f = range(-1, 1);
      dot(
        x + f * len,
        y + n() * 0.62,
        range(0.73, 1.94),
        (0.42 + 0.24 * r()) * (1 - z * 0.59) * (1 - f * f),
        c,
        41,
        z,
      );
    }
  }
  const strikes = [
    [706, 610, 144, 0],
    [1245, 600, 118, 1],
    [813, 679, 168, 2],
  ];
  for (const [cx, cy, span, which] of strikes) {
    for (let k = 0; k < 3; k++) {
      for (let j = 0; j < 485; j++) {
        const t = r() * tau,
          width = n() * 0.0068;
        const rad = 0.42 - 0.063 * k + width;
        const c = mix(ice, glow, 0.52 + 0.39 * cos(t)),
          a = (0.17 + 0.68 * abs(sin(t))) * range(0.24, 0.64) * (1 - k * 0.168);
        dot(
          cx + span * cos(t) * rad,
          cy + span * sin(t) * rad * 0.139,
          range(0.65, 1.63),
          a,
          c,
          42,
          which,
          t,
          k,
          width,
        );
      }
    }
    for (let i = 0; i < 130; i++) {
      const t = tau * r(),
        h = r();
      dot(cx + cos(t) * 2, cy - 23 * h, range(0.65, 1.46), r() * 0.43, glow, 43, which, cos(t) * r() * 1.75, h, t);
    }
  }
  for (let i = 0; i < 114; i++) {
    const x = 957 + n() * 212,
      y = 398 + n() * 129;
    glint(x, y, range(1.21, 3.31), range(0.19, 0.8), glow, 8, 7, r() * tau, 0.22);
  }

  // The far shore is two low reed beds with a gap behind the roots. Broken
  // reflections and crosswind streaks carry the pool out of the frame.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 285; i++) {
      const distance = range(290, 990);
      const x = 974 + side * distance;
      const bed = 0.57 + 0.26 * sin(x * 0.023) + 0.17 * cos(x * 0.052);
      const bank = level - 4 - 6 * bed;
      const height = clamp((distance - 290) / 240) * bed * range(6, 41);
      const tint = mix(turq, green, r());
      const lean = range(-0.32, 0.54);
      for (let j = 0; j < 6; j++) {
        const h = r(),
          px = x + lean * h * h * height;
        const a = range(0.12, 0.58) * (1 - h * 0.57) * (0.28 + bed);
        dot(px, bank - h * height + n() * 0.78, range(0.65, 1.64), a, tint);
        dot(px + n() * 1.8, bank + h * height * 0.64, range(0.78, 1.86), a * 0.7, tint, 41);
      }
    }
  }
}

export function northernLights({ dot, glint, air, colour, mix, r, n, range, clamp, silver, ice, ivory }) {
  const branch = branches({ dot, mix, r, n, range, clamp });

  const pine = colour(0x225e88),
    spruce = colour(0x38bead),
    peach = colour(0x79c5bf),
    sun = colour(0xffdbb3),
    bark = colour(0x6a6187);
  function polarSky() {
    const mint = colour(0x68ffbc),
      sea = colour(0x15dba0),
      aqua = colour(0x40cedf),
      periwinkle = colour(0x797ddf),
      orchid = colour(0xd787eb),
      frost = colour(0xbae9fc);
    air(silver, 2540, (x, y) => y > summit(x) - 10);
    for (let i = 0; i < 64; i++) {
      const x = range(0, 1920),
        y = range(48, 370);
      if (y > summit(x) - 25) continue;
      glint(x, y, range(1.65, 3.66), range(0.3, 0.92), mix(ivory, ice, r()));
    }
    // The low, diffuse band continues down beyond the pass. Leave an
    // allowance for drift so no gap opens behind either side of a peak.
    for (let i = 0; i < 26000; i++) {
      const u = r(),
        x = 1920 * u,
        h = r() ** 1.28;
      const y = 498 - h * (269 + 53 * sin(u * 11 + 1));
      if (y > summit(x) + 36) continue;
      const a = (0.26 + 0.74 * sin(PI * u)) * (1 - h) * range(0.28, 0.89);
      const c = mix(mint, periwinkle, clamp(-0.49 + h * 1.89 - 0.16 * sin(14 * u)));
      dot(x, y, range(0.86, 2.22), a * 1.51, c, 54, u, h, 1.5);
      if (i % 6 === 0) dot(x, y, range(12, 26), a * 0.225, c, 55, u, h, 1.5);
    }
    // A sheet seen obliquely turns toward the eye at the bends, where
    // the overlapping rays naturally gather light.
    const folds = [
      [-54, 359, 87, 366, 101, 291, 199, 318],
      [199, 318, 304, 347, 390, 474, 505, 430],
      [505, 430, 615, 388, 717, 421, 795, 423],
      [795, 423, 916, 426, 888, 373, 969, 355],
      [969, 355, 1078, 331, 988, 218, 1101, 242],
      [1101, 242, 1174, 258, 1219, 408, 1343, 408],
      [1343, 408, 1440, 408, 1540, 286, 1627, 303],
      [1627, 303, 1742, 325, 1807, 422, 1989, 431],
    ];
    // Ease the sampling density down towards both edges. The five central
    // folds keep their original colour and fluting coordinates (u = 0…1).
    for (let i = 0; i < 87500; i++) {
      const s = range(-1, 1),
        v = 4 + 2.96 * s + 1.04 * s ** 3,
        u = (v - 2) / 5;
      const j = floor(v),
        k = v - j,
        l = 1 - k,
        f = folds[j];
      const at = (b) => f[b] * l * l * l + 3 * f[b + 2] * l * l * k + 3 * f[b + 4] * l * k * k + f[b + 6] * k * k * k;
      const x = at(0),
        base = at(1) + 3.7 * sin(37 * u) + 1.46 * sin(113 * u);
      const rib = 0.5 + 0.5 * cos(u * 441 + 3.7 * sin(107 * u) + 1.3 * sin(257 * u));
      const plume = 0.5 + 0.5 * sin(47 * u + 1.84 * sin(24 * u));
      const ray = 0.52 + 0.23 * sin(1196 * u + sin(574 * u)) + 0.25 * cos(1651 * u);
      const length = 174 + 74 * plume + 49 * ray + 22 * cos(31 * u);
      const h = r() < 0.31 ? -(r() ** 1.15) * 0.81 : r() ** 1.28;
      const climb = h * length;
      // Rays converge toward the magnetic zenith, well above the picture.
      const px = x + (1033 - x) * climb * 0.00067 - climb * 0.124 + n() * (0.7 + 1.32 * abs(h));
      const py = base - climb + n() * (2.24 + 5.9 * abs(h));
      if (py > summit(px) + 38) continue;
      const edge = 0.5 + 0.5 * clamp(sin(PI * u));
      // At the two tightest turns, taper the density as the rays
      // converge, retaining the flare without a vertical seam.
      const velocity = 3 * (l * l * (f[2] - f[0]) + 2 * l * k * (f[4] - f[2]) + k * k * (f[6] - f[4]));
      const light =
        (0.08 + 1.23 * rib * rib + 0.53 * ray) *
        (0.65 + 0.43 * plume) *
        edge *
        (0.07 + 0.93 * clamp(abs(velocity) / 197));
      const fall = h < 0 ? 1.11 * exp(h * 1.71) : (1 - h) ** 1.12;
      const a = range(0.4, 1.24) * light * fall * clamp((py - 47) / 97);
      const low = mix(sea, mint, clamp(0.45 + 0.51 * cos(17 * u) - 1.01 * abs(h)));
      const high = mix(periwinkle, orchid, clamp(0.43 + 0.68 * cos(15 * u)));
      const c =
        h < 0
          ? mix(low, aqua, clamp(-h * 2.2))
          : mix(mix(low, aqua, clamp(2 * h - 0.35)), high, clamp(2.58 * h - 0.58 + 0.16 * sin(27 * u)));
      dot(px, py, range(0.79, 2.22), a, c, 54, v / folds.length, h, 0);
      if (i % 9 === 0) dot(px, py, range(8, 21), a * 0.226, c, 55, v / folds.length, h, 0);
    }

    // Narrow facets of snow and broken blue scree lead down from the
    // ridge. Keep the shadow planes close to the colour of the canvas.
    const shadow = colour(0x555798),
      glacier = colour(0x679ad1);
    for (let i = 0; i < 29200; i++) {
      const x = range(0, 1920),
        h = r() ** 2.19 * 177,
        y = summit(x) + h;
      const shade = clamp(0.45 + (summit(x - 10) - summit(x + 10)) * 0.024 + 0.19 * sin(0.085 * x + 0.08 * h));
      const fracture = 0.53 + 0.47 * cos(0.26 * x + 0.22 * h + 1.8 * sin(x * 0.067 + h * 0.12));
      const snow = shade * exp(-h * 0.031) * (0.19 + 0.81 * fracture);
      const c = mix(mix(shadow, glacier, shade), frost, snow);
      const a = range(0.24, 0.76) * (0.32 + shade * 0.56 + snow * 0.87) * (1 - h / 177);
      dot(x, y + n() * 0.55, range(0.66, 1.77), a, c);
    }
  }

  polarSky();
  const land = (x) =>
    672 + 0.00078 * (x - 1011) ** 2 + 9 * sin(x * 0.034) + 3.4 * cos(x * 0.062) + 1.7 * sin(x * 0.118);
  for (let i = 0; i < 9780; i++) {
    const x = 1002 + n() * 198,
      h = r() ** 2 * 82,
      y = land(x) + h;
    dot(
      x,
      y + n() * 1.7,
      range(0.61, 2.17),
      range(0.13, 0.71) * (1 - h / 82),
      mix(pine, sun, clamp(0.68 + 0.29 * sin(x * 0.04) - h * 0.013)),
    );
  }
  function spruceTree(x, H, lean, brightness) {
    const y = land(x) + 6,
      width = H * 0.0138;
    const trunk = (q) => x + lean * q ** 1.8 + H * 0.005 * sin(9 * q);
    for (let m = 0; m < 9; m++) {
      const a = m / 9,
        b = (m + 1) / 9;
      branch(
        [trunk(a), y - a * H, trunk(a), y - (a + 0.034) * H, trunk(b), y - (a + 0.079) * H, trunk(b), y - b * H],
        width * (1 - a) + 0.34,
        width * (1 - b) + 0.34,
        bark,
        sun,
        brightness * 2.6,
      );
    }
    // Boughs emerge in irregular tiers. The longer low branches sag
    // under their own weight, then turn up where the new growth begins.
    const tiers = Math.round(11 + H * 0.028);
    for (let k = 0; k < tiers; k++) {
      const level = 0.136 + (0.84 * (k + 0.28 * r())) / tiers;
      const family = range(0.8, 1.09);
      for (const side of [-1, 1]) {
        if (k < tiers * 0.18 && r() < 0.34) continue;
        const q = level + range(-0.015, 0.015),
          f = 1 - q;
        const baseX = trunk(q),
          baseY = y - H * q;
        const extent = H * 0.227 * f ** 0.78 * family * range(0.71, 1.12) * (side < 0 ? 1.04 : 0.96);
        const sag = f * range(0.45, 0.78) + 0.02,
          up = range(0.12, 0.29) + (1 - f) * 0.22;
        const xAt = (t) => baseX + extent * t * side;
        const yAt = (t) => baseY + extent * (sag * (1 - (1 - t) ** 1.6) - up * t ** 3);
        const mood = range(0.57, 1.12) * brightness;
        const frost = range(0.17, 0.73);
        // The bark is visible between the tiers.
        branch(
          [baseX, baseY, xAt(0.27), yAt(0.27), xAt(0.76), yAt(0.76), xAt(1), yAt(1)],
          0.58 + f * 2.1,
          0.26,
          bark,
          peach,
          mood * 0.97,
        );
        const twigs = Math.ceil(5 + extent * 0.18);
        for (let j = 0; j < twigs; j++) {
          const u = (j + r() * 0.7) / twigs;
          const len = H * (0.024 + 0.026 * f) * range(0.49, 1.17) * (1.19 - 0.61 * u) * (0.51 + 0.58 * f ** 0.35);
          const high = j % 3 !== 0;
          const tint = mix(pine, spruce, frost);
          const warmth = clamp(0.08 + 0.68 * u + (side > 0 ? 0.06 : -0.26) + 0.11 * r() - 0.19 * f);
          const needleCount = Math.ceil(len * 2.37 + 4);
          for (let m = 0; m < needleCount; m++) {
            const t = r(),
              s = range(-1, 1),
              depth = len * s * (1 - t * 0.79);
            const px = xAt(u) + side * (t * len * 0.69 + depth * 0.21);
            const py = yAt(u) + len * (high ? -0.73 * t + 0.13 * sin(t * PI) : 0.61 * t) + depth * 0.22;
            const bright = high && t > 0.57 && s < 0.3;
            const c = bright ? mix(peach, sun, 0.28 + 0.6 * u) : mix(tint, peach, clamp(warmth * (0.23 + 0.71 * t)));
            const a = (bright ? 0.62 : 0.49) * range(0.48, 1.27) * mood * (0.57 + 0.59 * u);
            dot(px + n() * 0.6, py + n() * 0.63, range(0.68, 2.14), a, c, 53, side * u, px * 0.004 + q, 0.34, 0);
          }
        }
      }
    }
  }
  const forest = [
    [631, 179, 7, 0.3],
    [695, 221, -9, 0.39],
    [810, 173, 8, 0.46],
    [866, 233, -17, 0.63],
    [961, 123, 7, 0.5],
    [1109, 137, -9, 0.41],
    [1206, 315, 11, 0.79],
    [1337, 230, -18, 0.43],
  ];
  for (const p of forest) spruceTree(...p);
  for (let i = 0; i < 114; i++) {
    const x = 1015 + n() * 230,
      y = 567 + n() * 129;
    glint(x, y, range(0.73, 2.56), r() * 0.68, mix(peach, sun, r()), 7, 17, r() * tau, range(0.06, 0.15));
  }
}
