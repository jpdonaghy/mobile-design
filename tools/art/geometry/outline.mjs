// Follow the exposed edges of a binary mask. Smooth the stair steps and keep
// an even-odd path so counters (the A and the a, for instance) remain open.
export function outline(width, height, inside, unit = 1) {
  const stride = width + 1,
    borders = new Map();
  const edge = (a, b) => {
    if (!borders.has(a)) borders.set(a, []);
    borders.get(a).push(b);
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!inside(x, y)) continue;
      const a = y * stride + x;
      if (!y || !inside(x, y - 1)) edge(a, a + 1);
      if (x === width - 1 || !inside(x + 1, y)) edge(a + 1, a + stride + 1);
      if (y === height - 1 || !inside(x, y + 1)) edge(a + stride + 1, a + stride);
      if (!x || !inside(x - 1, y)) edge(a + stride, a);
    }
  const contours = [];
  for (const root of borders.keys()) {
    let p = root;
    const run = [];
    do {
      run.push([p % stride, Math.floor(p / stride)]);
      const next = borders.get(p),
        from = p;
      p = next.pop();
      if (!next.length) borders.delete(from);
    } while (p !== root);
    if (run.length < 8) continue;
    const smoothed = run.map((_, i) => {
      const sum = [0, 0];
      for (let j = -2; j <= 2; j++) {
        const q = run[(i + j + run.length) % run.length];
        sum[0] += q[0];
        sum[1] += q[1];
      }
      return sum.map((v) => v / 5);
    });
    const points = smoothed.filter((q, i) => {
      if (!i) return true;
      const a = smoothed[i - 1],
        b = smoothed[(i + 1) % smoothed.length];
      return Math.abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])) > 0.001 || i % 9 === 0;
    });
    contours.push('M' + points.map(([x, y]) => [+(x * unit).toFixed(2), +(y * unit).toFixed(2)]).join('L') + 'Z');
  }
  return contours.join('');
}
