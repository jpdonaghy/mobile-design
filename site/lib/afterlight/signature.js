import { wordmark as lettering } from '../wordmark.ts';
import { ink } from './ink.js';
const { sin } = Math;

export function signature({ dot, air, mix, r, n, range, clamp, gold, silver, ice, iris, shell, rose, blue }) {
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

// Match successive equal-population vertical slices, then sort each slice
// by height. Counting bins keep the work linear, including very dense trees.
// Duplication is balanced by lowering the light shared by each source dot.
let letters, ordered;
export function letterOrigins(points) {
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
    const brush = ink(7, 61000);
    signature(brush);
    letters = brush.readPoints();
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
