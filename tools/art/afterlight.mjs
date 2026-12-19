// Generate a single exposure on the study server. All the browser ever sees
// is a small static print. Reuse the actual gallery's seeded pigments.
import sharp from 'sharp';
import { ink } from '../../site/lib/afterlight/ink.js';
import { svg, rect, circle, seq, at, path, line, tau, star, upperA, lowerA, cal, arrow, group } from './drawing.mjs';

const scale = 2,
  width = 300 * scale,
  height = 180 * scale;
const white = '#ffffff',
  mid = '#777777';
const recipes = {
  typography: path(upperA + lowerA, mid, white, 1.8),
  'date-picker':
    rect(78, 33, 144, 115, 14, 'none', white, 2) +
    line('M78 59H222M104 24V43M196 24V43', white, 3) +
    cal((x, y, i) => circle(x, y, i === 17 ? 7.6 : 2.6, white)) +
    rect(101, 100, 97, 16, 8, 'none', mid, 1),
  'radii-elevation-surfaces': seq(3, (i) =>
    group(
      'translate(0 ' + (i * 35 - 35) + ')',
      path(
        'M60 85 143 45Q150 42 157 45L240 85Q250 90 240 95L157 135Q150 138 143 135L60 95Q50 90 60 85Z',
        'none',
        white,
        1.95,
      ),
    ),
  ),
  switch: rect(64, 46, 172, 88, 44, 'none', white, 2.1) + line('M90 90l9 10 19-23', white, 3.7),
  clock:
    circle(150, 90, 64, 'none', white, 1.45) +
    seq(60, (i) =>
      line(
        'M' + at(150, 90, i % 5 ? 54 : 46, (i * tau) / 60) + 'L' + at(150, 90, 59, (i * tau) / 60),
        white,
        i % 5 ? 1.15 : 2.4,
      ),
    ) +
    line('M122 73 150 90 181 63', white, 3.6) +
    circle(150, 90, 4, white),
  iconography:
    path(star(150, 97, 73, 0.49), mid, white, 2) +
    seq(5, (i) => line('M150 97L' + at(150, 97, 73, tau * (i / 5 - 0.25)), white, 1)),
  'spacing-and-layout':
    seq(5, (i) => rect(52 + i * 41, 47, 31, 78, 6, '#444', white, 1.6)) +
    seq(41, (i) => line('M' + (52 + i * 4.9) + ' 135v' + (i % 5 ? 3 : 7), white, 1.1)),
  rating: seq(5, (i) =>
    path(
      star(48 + i * 51, 105 - 24 * Math.sin((Math.PI * i) / 4), i === 2 ? 31 : 22, 0.53),
      i === 4 ? 'none' : mid,
      white,
      1.8,
    ),
  ),
  button:
    rect(65, 55, 170, 70, 35, '#333', white, 2.2) +
    line(arrow, white, 4.4) +
    path('M195 97 224 115 209 118 204 134Z', white),
  'composition-and-containment':
    rect(65, 31, 170, 118, 12, 'none', white, 1.3) +
    [
      [74, 40, 152, 18],
      [74, 66, 45, 74],
      [127, 66, 99, 35],
      [127, 109, 47, 31],
      [182, 109, 44, 31],
    ]
      .map(([x, y, w, h]) => rect(x, y, w, h, 5, '#444', white, 1.45))
      .join(''),
  'range-picker':
    seq(45, (i) =>
      line(
        'M' + (40 + i * 5) + ' 104v-' + (6 + 36 * Math.sin(i * 0.12) ** 2 + 20 * Math.cos(i * 0.31) ** 2),
        i >= 10 && i <= 32 ? white : mid,
        2.25,
      ),
    ) +
    line('M40 121H260', mid, 1.8) +
    line('M90 121H200', white, 3.6) +
    circle(90, 121, 10, white) +
    circle(200, 121, 10, white),
  overlays:
    seq(3, (i) => rect(60 + i * 21, 35 + i * 15, 136, 82, 11, i === 2 ? '#202020' : '#000', white, 2)) +
    line('M116 82H171M116 96H222M116 105H183', white, 2) +
    rect(179, 119, 43, 15, 7, mid, white, 1),
  'interaction-and-accessibility':
    seq(3, (i) => circle(139, 84, 24 + i * 21, 'none', i === 0 ? white : mid, 1.8)) +
    path('M139 84 205 119 175 123 194 151 181 158 163 130 150 151Z', mid, white, 2.2),
  avatar:
    circle(91, 90, 38, 'none', mid, 1.8) +
    circle(209, 90, 38, 'none', mid, 1.8) +
    circle(150, 90, 54, '#151515', white, 2.1) +
    line('M121 109 135 72 148 109M126 98h17M159 73V109H182', white, 5.2) +
    circle(188, 128, 11, white),
  schedule:
    rect(49, 34, 202, 112, 12, 'none', white, 1.6) +
    seq(7, (i) => circle(69 + 27 * i, 50, 2.5, white) + line('M' + (69 + 27 * i) + ' 62v72', '#555', 1)) +
    [
      [60, 71, 44],
      [112, 71, 53],
      [155, 100, 47],
      [181, 71, 60],
      [70, 100, 72],
    ]
      .map(([x, y, w]) => rect(x, y, w, 17, 5, mid, white, 1.5))
      .join(''),
};

export async function afterlight(id, measured) {
  const photo = await exposureFor(id, measured);
  return photo.webp({ quality: 88, alphaQuality: 86, effort: 3 }).toBuffer();
}

export async function exposureFor(id, measured) {
  const { r, n, range, colour, mix, silver, iris, blue, ice, rose, gold, ivory } = ink(
    [...id].reduce((s, c) => s + c.charCodeAt(0), 0),
    1,
  );
  const mint = colour(0x65ffd4),
    violet = colour(0xce83ff);
  const [left, right] =
    {
      typography: [iris, rose],
      switch: [ice, mint],
      'date-picker': [rose, gold],
      'time-off': [ice, colour(0xffac74)],
      clock: [gold, ivory],
      iconography: [ice, violet],
      rating: [rose, gold],
      button: [iris, violet],
      'range-picker': [ice, mint],
      avatar: [iris, rose],
      'radii-elevation-surfaces': [ice, iris],
    }[id] ||
    (measured?.palette
      ? [
          [blue, ice],
          [ice, mint],
          [iris, rose],
          [rose, gold],
          [ice, iris],
          [iris, violet],
        ][measured.palette % 6]
      : [blue, ice]);
  // Linear light. A soft shoulder keeps the bright knots white without clipping their fringes.
  const exposure = new Float32Array(width * height * 3);
  const emit = (x, y, radius, tint, intensity) => {
    x *= scale;
    y *= scale;
    const radiusPx = radius * scale,
      m = Math.max(0.68, radiusPx),
      falloff = 1 / (m * m);
    for (let j = Math.max(0, Math.ceil(y - m)); j <= Math.min(height - 1, y + m); j++) {
      for (let i = Math.max(0, Math.ceil(x - m)); i <= Math.min(width - 1, x + m); i++) {
        const v = 1 - ((i - x) ** 2 + (j - y) ** 2) * falloff;
        if (v <= 0) continue;
        const l = v * v * intensity,
          k = 3 * (j * width + i);
        for (let chan = 0; chan < 3; chan++) exposure[k + chan] += l * (tint[chan] / 255) ** 2;
      }
    }
  };
  function point(x, y, tint, amount = 1, spread = 0.42) {
    const mist = r() < (measured ? 0.085 : 0.17);
    const w = mist ? range(1, 12) * r() + 1 : spread;
    x += n() * w;
    y += n() * w;
    const bright = r() ** 9,
      rad = 0.42 + r() * 0.47 + bright * 0.66;
    const energy = (0.54 + r() * 0.92 + bright * 0.92) * amount * (mist ? 0.54 : 1);
    emit(x, y, rad, tint, energy);
    if (bright > 0.76) emit(x, y, rad * 4, tint, 0.052 * energy);
  }
  function globe(x, y, radius, tint) {
    for (let i = 0; i < 3200; i++) {
      const a = r() * tau,
        d = Math.sqrt(1 - r() ** 3);
      const shine = Math.max(0, -d * Math.sin(a + 0.56));
      point(...at(x, y, radius * d, a), mix(tint, silver, shine ** 3), 0.16 + 0.29 * d ** 6 + shine ** 5 * 0.72);
    }
  }
  for (let i = 0; i < 270; i++) emit(range(12, 288), range(5, 175), range(0.32, 1.22), mix(silver, left, r()), r() * 0.55);
  if (measured || recipes[id]) {
    // Sample the illustration itself, including the thin structural strokes.
    const mask = await sharp(Buffer.from(svg(measured?.marks ?? recipes[id])), { density: 72 * scale })
      .flatten({ background: '#000' })
      .greyscale()
      .raw()
      .toBuffer();
    for (let y = 1; y < height - 1; y++)
      for (let x = 1; x < width - 1; x++) {
        const k = y * width + x,
          f = mask[k] / 255;
        if (!f) continue;
        const edge = Math.max(0, mask[k] - Math.min(mask[k + 1], mask[k - 1], mask[k + width], mask[k - width])) / 255;
        // Small labels and dividers need a continuous direction under the dust.
        if (measured) {
          const ink = mix(left, right, x / width);
          emit(x / scale, y / scale, 0.69, ink, 0.17 * f ** 2 + 0.19 * edge);
        }
        if (r() > (measured ? 0.52 : 0.37) * f ** 1.8 + 0.38 * edge) continue;
        const shade = Math.min(1, Math.max(0, (x / width - 0.14) * 1.38 + r() * 0.28 - 0.15));
        const color = mix(mix(left, right, shade), silver, r() ** 5 * 0.88);
        point(x / scale, y / scale, color, 0.54 + 0.51 * f, measured ? 0.19 : 0.42);
      }
    if (measured?.orb) globe(...measured.orb, mint);
    else if (!measured && id === 'switch') globe(191, 90, 33, mint);
  } else if (id === 'color') {
    const palette = [rose, gold, colour(0xfcea82), mint, ice, blue, iris, violet, rose];
    for (let i = 0; i < 9100; i++) {
      const spoke = Math.floor(r() * 36),
        dist = 17 + Math.sqrt(r()) * 51;
      const angle = ((spoke + r() * 0.51) * tau) / 36 + dist * 0.014;
      const hue = ((angle / tau) % 1) * 8;
      point(...at(150, 90, dist, angle), mix(palette[Math.floor(hue)], palette[Math.floor(hue) + 1], hue % 1), 0.64);
    }
  } else if (id === 'glass-material') {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 2450; i++) {
        const t = r(),
          u = r(),
          s = r() > 0.5,
          border = r() > 0.26 ? Math.round(t) : t;
        const x = s ? border : u,
          y = s ? u : border;
        point(71 + j * 31 + x * 95, 57 + j * 5 + y * 96 - x * 36, [blue, ice, iris][j], 0.72);
      }
    globe(150, 90, 30, ice);
  } else if (id === 'motion') {
    for (let i = 0; i < 5900; i++) {
      const t = r(),
        phase = n() * (1 - t);
      point(
        22 + 204 * t,
        95 - 34 * Math.sin(t * 7.4 - 0.79 + phase * 0.57) + phase * 9,
        mix(iris, ice, t),
        0.12 + t * 0.7,
        1.3,
      );
    }
    globe(226, 84, 15, ice);
  } else if (id === 'progress-ring') {
    for (let i = 0; i < 6600; i++) {
      const t = r(),
        a = -tau * 0.25 + t * tau;
      point(...at(150, 90, 54 + n() * 3.6, a), mix(iris, mint, t), t < 0.745 ? 0.58 : 0.064);
    }
    globe(96, 92, 8, silver);
  } else if (id === 'theming') {
    for (let i = 0; i < 7200; i++) {
      const a = r() * tau,
        d = 62 * Math.sqrt(1 - r() ** 2);
      const [x, y] = at(150, 90, d, a);
      const eclipse = (x - 182) ** 2 + (y - 75) ** 2 < 53 ** 2;
      point(x, y, x < 150 ? gold : ice, eclipse ? 0.04 : 0.23 + 0.58 * (d / 62) ** 8);
    }
  } else throw Error('No Afterlight plate for ' + id);
  const bytes = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const glow = Math.max(
      0,
      Math.min(
        1,
        (width / 2 - Math.abs((i % width) - width / 2)) / 26,
        (height / 2 - Math.abs(Math.floor(i / width) - height / 2)) / 20,
      ),
    );
    const light = Math.max(exposure[i * 3], exposure[i * 3 + 1], exposure[i * 3 + 2]);
    if (!light) continue;
    bytes[i * 4 + 3] = Math.round(255 * glow * (1 - Math.exp(-1.56 * light)));
    for (let j = 0; j < 3; j++)
      bytes[i * 4 + j] = Math.round(255 * Math.sqrt((1 - Math.exp(-exposure[i * 3 + j])) / (1 - Math.exp(-light))));
  }
  return sharp(bytes, { raw: { width, height, channels: 4 } });
}
