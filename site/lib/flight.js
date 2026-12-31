// One reversible clock. All DOM measurements are made at the two resting
// layouts. The only painted surface in motion is bounded by the journey.
const clamp = n => Math.max(0, Math.min(1, n));
const mix = (x, y, t) => x + (y - x) * t;
function smooth(a, b, t) {
  const p = clamp((t - a) / (b - a));
  return p * p * (3 - 2 * p);
}
const box = el => el.getBoundingClientRect();
const cx = b => b.x + b.width / 2;
const cy = b => b.y + b.height / 2;
// Keep only the current subject for Back / Replay. The collection itself
// may live through hundreds of navigations.
let currentPrint;

// Sample the tiny static print once, never the gallery's WebGL or Flutter
// surfaces. A seeded choice of ink keeps the return trip exactly reversible.
export function prepareInk(image) {
  if (currentPrint?.src === image.src) return currentPrint;
  if (!image.complete || !image.naturalWidth) return { points: [] };
  const draft = image.src.includes('/draft-');
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 360;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { points: [] };
  let pixels;
  try {
    ctx.drawImage(image, 0, 0, 600, 360);
    pixels = ctx.getImageData(0, 0, 600, 360);
  } catch {
    // A blocked image read still allows the frame and title to travel.
    return { points: [] };
  }
  const data = pixels.data;
  const ink = [];
  // The WebPs are printed on opaque stock. Lift only the ink, so a dark
  // rectangle never crosses the phone as its screen comes into the light.
  const [r, g, b] = draft ? [19, 30, 50] : [17, 21, 36];
  for (let i = 0; i < data.length; i += 4) {
    const a = Math.max((data[i] - r) / (255 - r), (data[i+1] - g) / (255 - g), (data[i+2] - b) / (255 - b));
    if (a < .05) { data[i+3] = 0; continue; }
    if (!draft && a > .3) ink.push(i);
    data[i] = r + (data[i] - r) / a;
    data[i+1] = g + (data[i+1] - g) / a;
    data[i+2] = b + (data[i+2] - b) / a;
    data[i+3] = 255 * a * Math.min(1, (a - .05) * 15);
  }
  ctx.putImageData(pixels, 0, 0);
  const points = [];
  let seed = 37;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  for (let j = 0; ink.length && j < Math.min(ink.length, 720); j++) {
    const i = ink[Math.floor(rand() * ink.length)];
    const k = 246 / Math.max(data[i], data[i + 1], data[i + 2]);
    points.push({
      x: (i / 4 % 600) / 2 - 150, y: Math.floor(i / 2400) / 2 - 90,
      lag: rand(), dx: (rand() - .5) * 74, dy: (rand() - .5) * 119,
      r: j % 27 === 0 ? 2.4 : .72 + rand() * 1.1,
      color: 'rgb(' + [0, 1, 2].map(n => Math.round(data[i + n] * k)).join(',') + ')',
    });
  }
  currentPrint = { src: image.src, points, canvas };
  return currentPrint;
}

// Frame in the 300 × 180 print, excluding technical annotations. The Flutter
// slot includes the entire settings row for Switch and the labels for Range.
const shapes = {
  button: [204.1, 73.92, 21.56],
  switch: [176.4, 105, 52.5],
  'progress-ring': [125.76, 125.76, 62.88],
  avatar: [122.4, 122.4, 61.2],
  rating: [252, 28.64, 0],
  'range-picker': [252, 14, 7],
};
function landing(host) {
  const id = host.dataset.specimen;
  const b = box(host);
  const [top, bottom, left, right] = (host.dataset.lit || '.38 .62 .12 .88').split(' ').map(Number);
  const unit = b.height / 720;
  const target = {
    x: b.x + b.width * (left + right) / 2, y: b.y + b.height * (top + bottom) / 2,
    w: (right - left) * b.width, h: (bottom - top) * b.height,
  };
  if (id === 'switch') {
    const inset = 41 * unit;
    target.x = b.x + (getComputedStyle(host).direction === 'rtl' ? b.width * left + inset : b.width * right - inset);
    target.w = 42 * unit;
    target.h = 25 * unit;
  } else if (id === 'range-picker') {
    target.y -= 2 * unit;
    target.h = 20 * unit;
  } else if (id === 'rating') {
    target.h = 34 * unit;
    target.w *= .975;
  }
  return target;
}

function makeSurface(layer, a, b) {
  const canvas = document.createElement('canvas');
  const margin = 112;
  const x = Math.floor(Math.max(0, Math.min(a.left, b.left) - margin));
  const y = Math.floor(Math.max(0, Math.min(a.top, b.top) - margin));
  const w = Math.ceil(Math.min(innerWidth, Math.max(a.right, b.right) + margin) - x);
  const h = Math.ceil(Math.min(innerHeight, Math.max(a.bottom, b.bottom) + margin) - y);
  if (w <= 0 || h <= 0) return null;
  const ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt(1550000 / (w * h)));
  canvas.width = Math.ceil(w * ratio);
  canvas.height = Math.ceil(h * ratio);
  Object.assign(canvas.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  layer.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(ratio, 0, 0, ratio, -x * ratio, -y * ratio);
  return { ctx, clear: () => ctx.clearRect(x, y, w, h) };
}

// The two registration axes extend from the drawing and fold back into the
// chosen component. No caption, ruler or guide survives on the live phone.
function guides(ctx, pose, to, p, alpha) {
  const { x, y, w, h } = pose;
  const span = 26 + Math.sin(p * Math.PI) * 39;
  const left = x - w / 2, right = x + w / 2, top = y - h / 2, bottom = y + h / 2;
  ctx.globalAlpha = alpha * .62;
  ctx.strokeStyle = '#99d5ff';
  ctx.lineWidth = .85;
  ctx.beginPath();
  for (const edge of [left, right]) {
    ctx.moveTo(edge, top - span); ctx.lineTo(edge, bottom + span);
  }
  for (const edge of [top, bottom]) {
    ctx.moveTo(left - span, edge); ctx.lineTo(right + span, edge);
  }
  ctx.stroke();
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(to.x, y); ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#ffb47b';
  ctx.lineWidth = 1.2;
  const dim = top - span * .56;
  ctx.beginPath();
  ctx.moveTo(left, dim); ctx.lineTo(right, dim);
  for (const edge of [left, right]) {
    ctx.moveTo(edge, dim - 4); ctx.lineTo(edge, dim + 4);
    const sign = edge === left ? 1 : -1;
    ctx.moveTo(edge + 4 * sign, dim - 2.5); ctx.lineTo(edge, dim); ctx.lineTo(edge + 4 * sign, dim + 2.5);
  }
  ctx.stroke();
  ctx.fillStyle = '#ffb47b';
  for (const xx of [left, right]) for (const yy of [top, bottom]) {
    ctx.beginPath(); ctx.arc(xx, yy, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#c4eaff';
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const xx = mix(left, right, i / 20);
    ctx.moveTo(xx, bottom + 13); ctx.lineTo(xx, bottom + (i % 5 ? 16 : 20));
  }
  ctx.stroke();
}

// The study and the live gallery supply their own field and destination.
// The movement, measured shape and print treatment always share one clock.
export function journey({ card, mark, host, phone, title, layer, sky, bars, info, main, controls, timing }, reverse, speed = () => 1) {
  const draft = document.documentElement.dataset.presentation === 'draft';
  const image = card.querySelector('img');
  const from = box(card), art = box(image), label = box(mark), name = box(title);
  const dest = phone ? box(phone) : name;
  const target = phone ? landing(host) : {
    x: name.left + Math.min(name.width / 2, 110), y: cy(name),
    w: Math.min(150, name.width), h: Math.min(82, name.height),
  };
  const id = host?.dataset.specimen;
  const [iw, ih, ir] = shapes[id] ?? [220, 110, 0];
  const startScale = Math.min(art.width / 300, art.height / 180);
  const endScale = shapes[id] ? target.w / iw : Math.min(target.w / iw, target.h / ih);
  const { points, canvas: print } = prepareInk(image);
  const lift = parseFloat(getComputedStyle(card).scale) || 1;
  const size = parseFloat(getComputedStyle(mark).fontSize) / parseFloat(getComputedStyle(title).fontSize);
  const oneLine = name.height < parseFloat(getComputedStyle(title).fontSize) * 1.08;
  const showTitle = name.top < innerHeight - 35;
  const others = [...card.parentElement.children].filter(el => el !== card && !el.hidden).map(el => [el, box(el)])
    .filter(([, b]) => b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth);
  const sourceR = parseFloat(getComputedStyle(card).borderTopLeftRadius);
  const destR = phone ? parseFloat(getComputedStyle(phone).borderTopLeftRadius) : sourceR;
  const prism = getComputedStyle(phone || title);
  const highlight = prism.getPropertyValue('--prism-source').trim() || '#a8d6ff';
  const secondary = prism.getPropertyValue('--prism-secondary').trim() || '#c4afff';
  const paper = prism.getPropertyValue('--flight-paper').trim() || getComputedStyle(image.parentElement).backgroundColor;
  const surface = makeSurface(layer, from, dest);
  // Search can use route timings without changing study playback or the
  // live preview. A reversal changes the clock, never the current pose.
  const duration = timing?.enter ?? (!phone ? 656 : draft ? 950 : 1025);
  const returning = timing?.exit ?? duration;
  const changed = new Map();
  function pose(el, opacity, transform, origin) {
    if (!changed.has(el)) changed.set(el, [el.style.opacity, el.style.transform, el.style.transformOrigin]);
    el.style.opacity = opacity.toFixed(3);
    if (transform) el.style.transform = transform;
    if (origin) el.style.transformOrigin = origin;
  }

  const endX = phone ? cx(dest) : target.x;
  const bend = draft ? 0 : Math.min(55, Math.hypot(target.x - cx(art), target.y - cy(art)) * .12);
  const sourceY = cy(art) - (id === 'range-picker' ? 4.9 * startScale : 0);
  const move = (n) => {
    const a = smooth(.04, .67, n);
    const b = smooth(draft ? .19 : .12, .72, n);
    return {
      x: mix(cx(art), endX, a) + (target.x - endX) * b,
      y: mix(sourceY, cy(dest), a) + (target.y - cy(dest)) * b - 4 * bend * a * (1 - a),
    };
  };
  function draw(t, frame) {
    if (!surface) return;
    const { ctx } = surface;
    surface.clear();
    const arrival = smooth(.38, .8, t);
    const x = mix(cx(from), cx(dest), frame);
    const y = mix(cy(from), cy(dest), frame);
    const width = mix(from.width, dest.width, frame);
    const height = mix(from.height, dest.height, frame);
    const radius = mix(sourceR, destR, frame);
    const l = x - width / 2, top = y - height / 2;
    const appear = smooth(0, .12, t);
    const flare = Math.sin(frame * Math.PI);
    const where = move(t);
    const scale = id === 'button' ? target.h / ih : endScale;
    const s = mix(startScale, scale, smooth(.26, .72, t)) * (1 + .065 * flare);
    const fade = smooth(.51, .755, t);
    // The poster shows a content-sized Button. The same control fills the
    // footer in the real phone. Expand the two straight runs of its outline
    // while keeping both corner radii and the centre lettering in proportion.
    const extension = id === 'button' ? (target.w - iw * scale) * smooth(.26, .72, t) / 2 : 0;
    const spec = {
      ...where, w: mix(iw * s + extension * 2, target.w, fade), h: mix(ih * s, target.h, fade),
    };
    ctx.save();
    // One moving piece of glass. Vary the reflection across the arc, without
    // moving a backdrop filter or scaling the lettering inside the frame.
    if (phone && t < .88) {
      ctx.globalAlpha = appear * (1 - arrival);
      ctx.beginPath();
      ctx.roundRect(l, top, width, height, radius);
      ctx.fillStyle = paper;
      ctx.fill();
      const rim = ctx.createLinearGradient(l, top, l + width, top + height);
      rim.addColorStop(0, highlight);
      rim.addColorStop(.08 + .72 * frame, '#f2faff');
      rim.addColorStop(.17 + .72 * frame, '#7790b04f');
      rim.addColorStop(1, secondary);
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.15;
      ctx.stroke();
      const glow = ctx.createRadialGradient(where.x, where.y, 0, where.x, where.y, width * .74);
      glow.addColorStop(0, highlight + '4c');
      glow.addColorStop(1, highlight + '00');
      ctx.globalAlpha *= flare * .65;
      ctx.fillStyle = glow;
      ctx.fill();
    }
    // Ink follows the centre of the control, independently of the bezel.
    if (print && fade < 1) {
      ctx.globalAlpha = appear * (1 - fade);
      if (extension > 0) {
        const slice = (a, b, left, right) => ctx.drawImage(print, a * 2, 0, (b - a) * 2, 360,
          where.x + (a - 150) * s + left, where.y - 90 * s, (b - a) * s + right - left, 180 * s);
        slice(0, 70, -extension, -extension);
        slice(70, 71, -extension, 0);
        slice(71, 229, 0, 0);
        slice(229, 230, 0, extension);
        slice(230, 300, extension, extension);
      } else {
        ctx.drawImage(print, where.x - 150 * s, where.y - (id === 'range-picker' ? 85.1 : 90) * s, 300 * s, 180 * s);
      }
    }
    const emphasis = smooth(.13, .4, t) * (1 - smooth(.66, .93, t));
    if (draft && emphasis > 0) guides(ctx, spec, target, frame, emphasis);
    if (!draft && emphasis > 0) {
      const spread = Math.sin(frame * Math.PI);
      const trail = Array.from({ length: 25 }, (_, i) => move(t - i / 24 * .126));
      for (const dot of points) {
        const c = trail[Math.floor(dot.lag * 24)];
        const offset = extension ? dot.x * s + Math.sign(dot.x) * extension * clamp(Math.abs(dot.x) - 79) : dot.x / iw * spec.w;
        const tx = c.x + offset + dot.dx * spread * dot.lag;
        const ty = c.y + (dot.y + (id === 'range-picker' ? 4.9 : 0)) / ih * spec.h + dot.dy * spread * dot.lag;
        ctx.globalAlpha = emphasis * (.94 - dot.lag * .58);
        ctx.fillStyle = dot.color;
        ctx.fillRect(tx, ty, dot.r, dot.r);
      }
    }
    if (emphasis && ir) {
      ctx.globalAlpha = emphasis * (draft ? .96 : .68);
      ctx.lineWidth = draft ? 1.35 : 1.05;
      ctx.strokeStyle = draft ? '#ebf8ff' : highlight;
      ctx.beginPath();
      ctx.roundRect(spec.x - spec.w / 2, spec.y - spec.h / 2, spec.w, spec.h, Math.min(spec.h / 2, ir * s));
      ctx.stroke();
    }
    ctx.restore();
  }

  function paint(t) {
    const withdraw = smooth(0, .38, t);
    const frame = smooth(.04, .67, t);
    const words = smooth(.14, .68, t);
    const darken = smooth(.035, .66, t);
    pose(sky, 1 - darken, 'scale(' + (1 + .037 * darken) + ')');
    // Clear the search bar before revealing the section rail in the same space.
    for (const control of controls ?? []) pose(control, smooth(.38, .66, t));
    for (const bar of bars) pose(bar, 1 - withdraw, 'translateY(' + (-17 * withdraw) + 'px) scale(' + (1 - .05 * withdraw) + ')');
    for (const [el, b] of others) {
      const dx = (cx(from) - cx(b)) * .055 * withdraw;
      const dy = (cy(from) - cy(b)) * .055 * withdraw;
      pose(el, 1 - withdraw, 'translate(' + dx + 'px,' + dy + 'px) scale(' + (1 - .095 * withdraw) + ')');
    }
    pose(card, 1 - smooth(.015, .15, t), 'scale(' + lift + ')');
    if (!phone) {
      pose(main, smooth(.4, .92, t));
      draw(t, frame);
      return;
    }
    const intro = smooth(.635, .94, t);
    // The room travels inside the same moving rim. Never scale its contents
    // non-uniformly or show a second bezel at the destination.
    const px = (cx(from) - cx(dest)) * (1 - frame);
    const py = (cy(from) - cy(dest)) * (1 - frame);
    const fit = mix(Math.min(from.width / dest.width, from.height / dest.height), 1, frame);
    pose(phone, smooth(.36, .76, t), 'translate(' + px + 'px,' + py + 'px) scale(' + fit + ')');
    for (const el of info) {
      pose(el, intro, 'translateY(' + ((1 - intro) * 10) + 'px)');
    }
    if (oneLine && showTitle) {
      const x = (label.left - name.left) * (1 - words);
      const y = (label.top + label.height * .17 - name.top) * (1 - words);
      pose(title, smooth(.16, .38, t), 'translate(' + x + 'px,' + y + 'px) scale(' + mix(size, 1, words) + ')', '0 0');
    } else pose(title, smooth(.34, .77, t), 'translateY(' + ((1 - words) * 18) + 'px)');
    draw(t, frame);
  }

  let p = reverse ? 1 : 0;
  let sign = reverse ? -1 : 1;
  let tick, last = performance.now(), resolve, finished = false;
  const done = new Promise(finish => resolve = finish);
  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(tick);
    for (const [el, [opacity, transform, transformOrigin]] of changed) {
      Object.assign(el.style, { opacity, transform, transformOrigin });
    }
    layer.replaceChildren();
    resolve();
  }
  // A lost drawing surface should never hold navigation open.
  function render(t) {
    try { paint(t); }
    catch (error) { finish(); console.warn('Skipping the search transition', error); }
  }
  function run(now) {
    const ms = sign < 0 ? returning : duration;
    p = clamp(p + sign * Math.max(0, now - last) * speed() / ms);
    last = now;
    render(p);
    if (finished) return;
    if (sign === 1 ? p === 1 : p === 0) finish();
    else tick = requestAnimationFrame(run);
  }
  render(p);
  if (!finished) tick = requestAnimationFrame(run);
  return { done, finish, reverse: () => { sign = -1; } };
}
