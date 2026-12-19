import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { outline } from './outline.mjs';
import { svg, group, rect, circle, path, line, seq, arc, tau, at } from '../drawing.mjs';
import { draftFrame } from '../draft.mjs';
import { afterlight } from '../afterlight.mjs';
import recorded from './reference/measurements.json' with { type: 'json' };
import tokens from '../../../tokens/aura.tokens.json' with { type: 'json' };

// The same optical frame in all three views. Coordinates below are Flutter logical
// pixels in the recorded host. Crop the setting label and the surrounding sheet.
const specs = {
  switch: [319, 125, 4.2, 'On', '42 × 25 track, 19 diameter thumb'],
  button: [180, 125, 1.54, 'Primary', '48 high, 14 corner radius'],
  'progress-ring': [180, 125, 0.786, '73% complete', '160 diameter, 12 wide arc'],
  rating: [180, 125, 0.716, 'Three of five', '40 icon size, 78 between centres'],
  'range-picker': [180, 125, 0.7, 'Budget', '11 stops, 20 high track'],
  avatar: [180, 125, 1.53, 'Extra large', '80 diameter, two initials'],
  'date-picker': [180, 376.4, 0.512, 'October 12–16', 'Seven columns, 38 diameter endpoints'],
};
export const measuredSubjects = Object.entries(specs).map(([id, [, , , variant, detail]]) => ({ id, variant, detail }));
const chalk = '#ecf5ff',
  copper = '#ffb37c',
  blue = '#96ceed',
  dark = '#142339',
  hatch = 'url(#hatch)';
const guide = (d, a = 0.52) => line(d, blue, 0.75, a);
const axis = (x, y, w = 10) => guide(`M${x - w} ${y}h${2 * w}M${x} ${y - w}v${2 * w}`, 0.78);
const dim = (x, y, w, angle = 0) =>
  group(
    `translate(${x} ${y})rotate(${angle})`,
    line(`M0 0H${w}M0-4V4M${w}-4V4M3 -2L0 0 3 2M${w - 3} -2L${w} 0 ${w - 3} 2`, copper, 1),
  );
const pin = (x, y, r = 2.6) => circle(x, y, r, dark, copper, 1.25);
const ticks = (x, y, w, n) =>
  seq(n + 1, (i) => line('M' + (x + (i * w) / n) + ' ' + y + 'v' + (i % 5 ? 3 : 7), blue, 0.82, 0.68));

// Capture the actual ink of the initials, readout and rating glyphs. Body text
// and dates can become ticks or broken rules. The geometry stays in host space.
const cache = new Map();
export function measuredGeometry(id, stamp) {
  if (!Object.hasOwn(specs, id)) throw Error('Unknown specimen ' + id);
  if (!cache.has(id) || (stamp !== undefined && cache.get(id).stamp !== stamp))
    cache.set(id, { stamp, plate: build(id) });
  return cache.get(id).plate;
}
export async function component(id) {
  const geometry = await measuredGeometry(id);
  geometry.afterlight ??= await afterlight(id, geometry);
  return geometry;
}
async function build(id) {
  const m = recorded[id],
    [cx, cy, s] = specs[id];
  const bytes = await readFile('tools/art/geometry/reference/' + id + '.png');
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const ratio = info.width / 360;
  const X = (x) => 150 + (x - cx) * s,
    Y = (y) => 90 + (y - cy) * s;
  const pos = (x, y, content) => group(`translate(${X(x)} ${Y(y)}) scale(${s})`, content);
  const glyph = (x, y, w, h, threshold = 110, inverted = false) => {
    const mask = (a, b) =>
      data[3 * ((Math.round(y * ratio) + b) * info.width + Math.round(x * ratio) + a)] > threshold !== inverted;
    return outline(Math.round(w * ratio), Math.round(h * ratio), mask, 1 / ratio);
  };
  // Draw both treatments from each path. Draft's guides never enter the
  // particle exposure, and no floating ornaments change the component shape.
  let drawing = '',
    marks = '',
    orb;
  const dual = (a, b) => {
    drawing += a;
    marks += b;
  };
  const body = (x, y, w, h, r, fill = 'none', tone = '#161616') =>
    dual(
      rect(X(x), Y(y), w * s, h * s, r * s, fill, chalk, 1.42),
      rect(X(x), Y(y), w * s, h * s, r * s, tone, '#fff', 1.85),
    );
  const label = (x, y, w, h, cut, invert, fill = chalk) => {
    const ink = glyph(x, y, w, h, cut, invert);
    dual(pos(x, y, path(ink, fill)), pos(x, y, path(ink, '#fff', '#fff', 0.52 / s)));
  };
  const ruled = (x, y, w, k = 2.4) =>
    dual(line(`M${X(x)} ${Y(y)}h${w * s}`, blue, k, 0.81), line(`M${X(x)} ${Y(y)}h${w * s}`, '#ccc', k));
  const refClip =
    id === 'switch'
      ? '<clipPath id="window"><rect x="289" y="106" width="65" height="40"/></clipPath>'
      : id === 'date-picker'
        ? '<clipPath id="window"><rect x="0" y="209" width="360" height="315"/></clipPath>'
        : '';
  const image = `<image width="360" height="${info.height / ratio}" ${refClip ? 'clip-path="url(#window)"' : ''} xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="data:image/png;base64,${bytes.toString('base64')}"/>`;
  const reference = await sharp(Buffer.from(svg(rect(0, 0, 300, 180, 0, '#111421') + pos(0, 0, image), refClip)), {
    density: 216,
  })
    .png()
    .toBuffer();

  if (id === 'switch') {
    const w = m['track-width'],
      h = m['track-height'],
      r = m['thumb-size'] / 2;
    const dx = w / 2 - tokens.spacing.constants.switchInset - r;
    const knob = X(cx + dx),
      start = X(cx - dx),
      l = X(cx - w / 2),
      t = Y(cy - h / 2);
    drawing += guide(`M${l - 15} 90H${300 - l + 15}M${start} 19V159M${knob} 19V159`);
    body(cx - w / 2, cy - h / 2, w, h, h / 2);
    drawing +=
      rect(l + s, t + s, (w - 2) * s, (h - 2) * s, (h / 2 - 1) * s, 'none', blue, 0.75, 0.62) +
      '<g stroke-dasharray="2 4">' +
      circle(start, 90, r * s, 'none', blue, 0.8, 0.65) +
      '</g>' +
      axis(start, 8) +
      circle(knob, 90, r * s, hatch, chalk, 1.55) +
      axis(knob, 13) +
      pin(knob, 90) +
      dim(start, 24, knob - start) +
      dim(300 - l + 12, t, h * s, 90) +
      ticks(l, 151, w * s, 35);
    orb = [knob, 90, r * s];
  } else if (id === 'button') {
    const w = m['container.width'],
      h = m.height,
      r = m.corner,
      l = 150 - (w * s) / 2,
      t = 90 - (h * s) / 2;
    drawing += guide(`M${l} 30V148M${300 - l} 30V148M29 ${t}H270M29 ${180 - t}H270`);
    body(cx - w / 2, cy - h / 2, w, h, r, '#172940', '#262626');
    const labelW = m['label.width'] * s;
    drawing +=
      dim(l, 36, w * s) +
      dim(300 - l + 15, t, h * s, 90) +
      guide(`M${150 - labelW / 2} 68v77M${150 + labelW / 2} 68v77M${l + 10} 99H${290 - l}`) +
      dim(l, 141, m['side-padding'] * s) +
      dim(150 + labelW / 2, 141, m['side-padding'] * s) +
      axis(l + r * s, t + r * s, 8) +
      line(arc(l + r * s, t + r * s, r * s, Math.PI, tau * 0.75), copper, 1.8);
    label(128, 112, 104, 26, 130, true);
  } else if (id === 'progress-ring') {
    const r = (m.size * s) / 2,
      t = 12 * s,
      mid = r - t / 2,
      a = -tau / 4,
      b = a + 0.73 * tau;
    drawing +=
      axis(150, 90, 76) +
      seq(50, (i) =>
        line(
          'M' + at(150, 90, r + 4, (i * tau) / 50) + 'L' + at(150, 90, r + (i % 5 ? 6 : 10), (i * tau) / 50),
          blue,
          0.9,
          0.65,
        ),
      );
    dual(
      circle(150, 90, r, 'none', blue, 0.9) +
        circle(150, 90, r - t, 'none', blue, 0.9) +
        line(arc(150, 90, mid, a, b), hatch, t) +
        line(arc(150, 90, mid, a, b), chalk, t, 0.52) +
        pin(...at(150, 90, mid, a)) +
        pin(...at(150, 90, mid, b)),
      circle(150, 90, mid, 'none', '#555', t) + line(arc(150, 90, mid, a, b), '#ddd', t),
    );
    label(150, 101, 60, 25);
    ruled(156, 138, 48, 1.65);
  } else if (id === 'rating') {
    const cell = m['row-height'],
      pitch = (m['row.width'] - cell) / 4,
      d = 40;
    drawing += guide(`M18 ${Y(cy - d / 2)}H282M18 ${Y(cy + d / 2)}H282M12 90H288`);
    const star = glyph(4, 105, 40, 40, 120);
    for (let j = 0; j < 5; j++) {
      const c = cell / 2 + j * pitch,
        x = X(c);
      drawing += guide('M' + x + ' 47v87') + circle(x, 90, (d * s) / 2, 'none', blue, 0.68, 0.67);
      dual(
        pos(c - d / 2, cy - d / 2, path(star, j < 3 ? hatch : dark, j < 3 ? chalk : blue, 1.6)),
        pos(c - d / 2, cy - d / 2, path(star, j < 3 ? '#fff' : 'none', j < 3 ? '#fff' : '#eee', 2.3)),
      );
      if (j < 3) drawing += circle(x, 90, 1.75, copper);
    }
    drawing += dim(X(24), 57, pitch * s) + ticks(X(24), 121, pitch * s * 4, 40);
  } else if (id === 'range-picker') {
    const w = m['track-pill.width'],
      h = m.track,
      trackY = cy - 7,
      dy = Y(trackY),
      pitch = (w - h) / 10;
    const low = 2 * pitch + h / 2,
      high = low + m['selection-pill.width'] - h;
    const a = X(low),
      b = X(high);
    drawing += guide(`M${a} 38V139M${b} 38V139`) + dim(a, 45, b - a);
    body(0, trackY - h / 2, w, h, m.corner);
    for (let j = 0; j < 11; j++) {
      const x = X(h / 2 + pitch * j),
        len = m['mark-height'] * s;
      dual(line(`M${x} ${dy - len / 2}v${len}`, blue, 1.05), line(`M${x} ${dy - len / 2}v${len}`, '#aaa', 1.1));
    }
    dual(
      rect(X(low - h / 2), dy - (h * s) / 2, (high - low + h) * s, h * s, (h * s) / 2, hatch, copper, 1.25),
      rect(X(low - h / 2), dy - (h * s) / 2, (high - low + h) * s, h * s, (h * s) / 2, '#bbb', '#fff', 0.8),
    );
    for (const [j, x] of [a, b].entries()) {
      dual(
        circle(x, dy, (m.handle * s) / 2, dark, chalk, 1.35),
        circle(x, dy, (m.handle * s) / 2, '#000', '#fff', 1.2),
      );
      const tagY = trackY - h / 2 - m['tag-gap'] - m['value-tag.height'] / 2;
      ruled((j ? high : low) - m['value-tag.width'] / 2, tagY, m['value-tag.width'], 2.8);
    }
    ruled(0, 67, 46);
    ruled(w - 64, 67, 64);
    for (const x of [0, w]) {
      ruled(x ? x - 27 : 0, 158, 27, 1.4);
      ruled(x ? x - 48 : 0, 182, 48, 3.4);
    }
    drawing += ticks(X(0), dy + 16, w * s, 40);
  } else if (id === 'avatar') {
    const r = (m.diameter * s) / 2;
    drawing += axis(150, 90, r + 15) + guide(`M63 ${90 - r}H234M63 ${90 + r}H234M${150 - r} 19V162M${150 + r} 19V162`);
    dual(circle(150, 90, r, 'none', chalk, 1.5), circle(150, 90, r, '#333', '#fff', 2));
    drawing += dim(228, 90 - r, r * 2, 90) + guide('M69 75H218M69 106H218') + pin(150 - r, 90) + pin(150 + r, 90);
    label(158, 107, 44, 36, 163, false);
  } else if (id === 'date-picker') {
    const step = m['weekday-band.width'] / 7,
      r = (s * m.circle) / 2,
      cell = m['cell-height'];
    const first = m.side + step / 2,
      x = X(first + step),
      w = s * m['range-band.width'];
    drawing +=
      seq(7, (j) => guide('M' + X(first + j * step) + ' 21v138', 0.33)) +
      seq(5, (i) => guide('M60 ' + Y(cy + (i - 2) * cell) + 'H240', 0.28)) +
      dim(x, 157, w);
    dual(rect(x, 90 - r, w, 2 * r, 0, hatch, 'none'), rect(x, 90 - r, w, 2 * r, 0, '#999'));
    for (let day = 1; day <= 31; day++) {
      const col = (day + 3) % 7,
        row = Math.floor((day + 3) / 7) - 2;
      const px = X(first + col * step),
        py = Y(cy + row * cell);
      if (day === 12 || day === 16 || day === 1)
        dual(
          circle(px, py, r, dark, day === 1 ? blue : copper, 1.2),
          circle(px, py, r, day === 1 ? 'none' : '#aaa', '#fff', 1.6),
        );
      dual(
        circle(px, py, 2.25, day === 12 || day === 16 ? copper : chalk, 'none', 0, day > 25 ? 0.45 : 1),
        circle(px, py, 2.9, '#fff'),
      );
    }
    drawing += dim(54, Y(cy - cell * 2), s * cell, 90);
  }
  return { reference, draft: draftFrame(drawing), marks, orb };
}
