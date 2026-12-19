// Each crop picks a real variant from the Flutter visual-regression sheet.
// Bounds are in source pixels (left, top, right, bottom). Trim the outer
// background after cropping, then trace the same silhouette for both inks.
import sharp from 'sharp';
import { existsSync } from 'node:fs';
import { outline } from './geometry/outline.mjs';
import { circle, group, line, path, seq } from './drawing.mjs';
import { draftFrame } from './draft.mjs';

const crops = {
  action_menu: [52, 76, 325, 351],
  action_row: [20, 25, 428, 154],
  action_sheet: [23, 19, 430, 351],
  badge: [401, 73, 474, 109],
  banner: [23, 166, 450, 246],
  big_number: [12, 103, 373, 274],
  big_value: [84, 59, 352, 119],
  binary_choice: [446, 50, 824, 147],
  card: [338, 85, 637, 323],
  checkbox: [55, 97, 251, 171],
  checkbox_group: [18, 49, 395, 275],
  chip: [43, 31, 151, 99],
  chip_rail: [48, 82, 285, 304],
  choice_group: [452, 50, 860, 225],
  choice_picker: [423, 92, 785, 301],
  confirm_dialog: [360, 105, 696, 377],
  contrast_chip: [206, 42, 412, 125],
  date_block: [25, 39, 90, 111],
  date_picker_panel: [26, 33, 379, 384],
  definition_row: [25, 65, 417, 266],
  divider: [30, 60, 332, 185],
  fab: [204, 36, 285, 115],
  field: [242, 79, 459, 195],
  filter_bar: [43, 18, 387, 137],
  filter_sheet: [16, 19, 390, 751],
  fixed_percent_picker: [26, 55, 348, 192],
  focus_and_keyboard: [16, 127, 255, 201],
  full_screen_modal: [20, 17, 365, 602],
  group: [417, 90, 798, 378],
  icon: [24, 19, 202, 133],
  inline_alert: [28, 90, 383, 226],
  inline_fab: [44, 13, 153, 84],
  kicker: [142, 38, 233, 78],
  list: [26, 69, 616, 299],
  list_row: [441, 91, 847, 329],
  motion_primitives: [900, 58, 1248, 243],
  multi_select_sheet: [377, 15, 739, 714],
  nav_pill: [438, 53, 826, 135],
  notification_link: [45, 78, 111, 125],
  page_footer: [30, 180, 447, 268],
  page_indicator: [208, 80, 356, 117],
  paper: [90, 306, 283, 504],
  pinned_host: [60, 54, 344, 183],
  pressable: [41, 31, 195, 111],
  progress_bar: [25, 50, 327, 101],
  quick_links: [205, 108, 390, 172],
  screen: [15, 29, 298, 416],
  search_field: [42, 80, 367, 148],
  section_container: [380, 206, 733, 341],
  section_footer: [23, 97, 372, 151],
  section_header: [1179, 61, 1528, 131],
  section_header_scope: [400, 25, 775, 152],
  segmented_control: [58, 73, 439, 141],
  select_field: [37, 110, 360, 228],
  select_menu: [368, 16, 708, 366],
  select_panel: [1046, 28, 1369, 344],
  selection_mark: [44, 34, 276, 76],
  sequence_rail: [405, 50, 782, 228],
  sheet_actions: [461, 37, 846, 174],
  sheet: [17, 19, 329, 676],
  sheet_header: [15, 186, 465, 265],
  skeleton: [29, 27, 553, 259],
  slide_confirm: [7, 50, 355, 131],
  spinner: [144, 19, 219, 93],
  stat: [218, 51, 419, 183],
  step_indicator: [48, 138, 363, 218],
  table: [30, 36, 444, 252],
  tabs: [444, 30, 857, 80],
  text_button: [66, 216, 136, 276],
  text_input: [279, 16, 538, 114],
  time_picker: [78, 72, 421, 148],
  timeline: [30, 29, 403, 388],
  toast: [15, 124, 337, 198],
  top_nav: [20, 123, 436, 204],
  value_primitives: [111, 96, 183, 144],
  week_picker: [18, 30, 394, 187],
};

export function goldenPath(id) {
  if (!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid golden id ' + id);
  return 'packages/aura/test/goldens/' + id.replaceAll('-', '_') + '_dark.png';
}
export function hasGolden(id) {
  return /^[a-z0-9-]+$/.test(id) && existsSync(goldenPath(id));
}
const blue = '#93c4ee',
  chalk = '#e1f2ff',
  copper = '#ffa76e';

// Isolate the small groups of connected ink that make up a line of type.
// At tile size each line becomes a rule at its actual width and baseline.
function lettering(tones, w, h, scale) {
  const visited = new Uint8Array(w * h),
    words = [];
  for (let i = 0; i < tones.length; i++) {
    if (visited[i] || tones[i] < 145) continue;
    const run = [i];
    let l = w,
      r = 0,
      top = h,
      bottom = 0;
    visited[i] = 1;
    for (let j = 0; j < run.length; j++) {
      const at = run[j],
        x = at % w,
        y = Math.floor(at / w);
      l = Math.min(l, x);
      r = Math.max(r, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (const n of [at - w, at + w, at - 1, at + 1]) {
        if (!visited[n] && tones[n] >= 145 && Math.abs((n % w) - x) < 2) {
          visited[n] = 1;
          run.push(n);
        }
      }
    }
    if (bottom - top > 22 || r - l > 70 || run.length < 2) continue;
    if (r - l >= 14 && bottom - top >= 14 && Math.abs(r - l - (bottom - top)) < 3) continue;
    words.push({ l, r, top, bottom });
  }
  const lines = [];
  for (const letter of words.sort((a, b) => a.l - b.l)) {
    let row = lines.find(
      (o) =>
        letter.l - o.r <= 9 &&
        letter.bottom >= o.top - 2 &&
        letter.top <= o.bottom + 2 &&
        Math.max(o.bottom, letter.bottom) - Math.min(o.top, letter.top) <= 22,
    );
    if (!row) {
      lines.push({ ...letter, n: 1 });
      continue;
    }
    row.r = Math.max(row.r, letter.r);
    row.top = Math.min(row.top, letter.top);
    row.bottom = Math.max(row.bottom, letter.bottom);
    row.n++;
  }
  let strokes = '';
  for (const { l, r, top, bottom, n } of lines) {
    if ((n < 2 && r - l < 24) || r - l < 9 || bottom - top < 5 || (bottom - top) * scale > 24) continue;
    const lo = Math.max(0, l - 1),
      hi = Math.min(w - 1, r + 1);
    const mid = (top + bottom + 1) / 2;
    const row = Math.max(0, top - 2);
    for (let x = lo; x <= hi; x++) {
      const bg = tones[row * w + x];
      for (let y = Math.max(0, top - 1); y <= Math.min(h - 1, bottom + 1); y++) tones[y * w + x] = bg < 130 ? bg : 0;
    }
    strokes += 'M' + (l * scale).toFixed(1) + ' ' + (mid * scale).toFixed(1) + 'H' + ((r + 1) * scale).toFixed(1);
  }
  return strokes;
}
export async function golden(id) {
  const key = id.replaceAll('-', '_');
  const image = sharp(goldenPath(id));
  // A crop is an optional art direction override. A new golden already has geometry.
  const { width, height } = await image.metadata();
  const [x, y, right, bottom] = crops[key] ?? [0, 0, width, height];
  const {
    data,
    info: { width: w, height: h },
  } = await image
    .extract({ left: x, top: y, width: right - x, height: bottom - y })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // Compare against the actual page colour, including low-contrast surfaces.
  const [red, green, blueChannel] = data;
  const tones = new Uint16Array(w * h);
  let x0 = w,
    x1 = 0,
    y0 = h,
    y1 = 0;
  for (let i = 0; i < w * h; i++) {
    const level = Math.abs(data[3 * i] - red) + Math.abs(data[3 * i + 1] - green) + Math.abs(data[3 * i + 2] - blueChannel);
    tones[i] = level;
    if (level < 20) continue;
    x0 = Math.min(x0, i % w);
    x1 = Math.max(x1, (i % w) + 1);
    y0 = Math.min(y0, Math.floor(i / w));
    y1 = Math.max(y1, Math.floor(i / w) + 1);
  }
  if (x1 <= x0 || y1 <= y0) throw Error('Missing Flutter reference for ' + id);
  const s = Math.min(229 / (x1 - x0), 110 / (y1 - y0));
  const a = ((x1 - x0) * s) / 2,
    b = ((y1 - y0) * s) / 2;
  const l = 150 - a,
    t = 90 - b;
  const transform = 'translate(' + (l - x0 * s) + ' ' + (t - y0 * s) + ')';
  // The outer surface, inset fills and high-contrast ink each have their own weight.
  const direct = [
    'kicker',
    'section_header_scope',
    'big_value',
    'text_button',
    'notification_link',
    'icon',
    'nav_pill',
    'date_block',
    'contrast_chip',
    'chip',
    'badge',
    'inline_fab',
    'value_primitives',
    'selection_mark',
    'fab',
    'spinner',
    'page_indicator',
    'quick_links',
    'pressable',
    'slide_confirm',
  ].includes(key);
  const labels = direct ? '' : lettering(tones, w, h, s);
  const contour = (level) => outline(w, h, (x, y) => tones[w * y + x] >= level, s);
  let surface = contour(23),
    fill = contour(105);
  let detail = '';
  if (direct) {
    // Separate the silhouette from the foreground. Trace a single threshold
    // through the antialiased letterforms, without outlining each glyph twice.
    const mono = [
      'kicker',
      'section_header_scope',
      'big_value',
      'text_button',
      'notification_link',
      'icon',
      'spinner',
    ].includes(key);
    const reverse = ['contrast_chip', 'badge', 'inline_fab', 'fab'].includes(key);
    const pixels = await sharp(data, { raw: { width: w, height: h, channels: 3 } })
      .resize(w * 3, h * 3)
      .greyscale()
      .raw()
      .toBuffer();
    const trace = (threshold) => outline(w * 3, h * 3, (x, y) => pixels[y * w * 3 + x] >= threshold, s / 3);
    detail = trace(reverse ? 128 : 135);
    if (mono) surface = fill = '';
    else if (reverse) {
      surface = detail;
      fill = detail;
      detail = '';
    } else if (['date_block', 'chip', 'pressable', 'quick_links', 'value_primitives'].includes(key)) fill = '';
    else fill = contour(78);
  }
  const body = group(
    transform,
    path(surface, '#1a2c46', chalk, direct ? 0.87 : 1.26) +
      path(fill, 'url(#hatch)', chalk, 0.93) +
      line(labels, blue, 2.9) +
      path(detail, chalk),
  );
  const marks = group(
    transform,
    path(surface, '#202020', '#fff', 1.62) +
      path(fill, '#5a5a5a', '#fff', 1.4) +
      line(labels, '#eee', 3) +
      path(detail, '#fff'),
  );
  const axis = t > 57 ? 90 - b - 15 : 90 - b - 10;
  const guides =
    line(
      'M' +
        l +
        ' ' +
        (axis - 7) +
        'V' +
        (180 - axis + 7) +
        'M' +
        (300 - l) +
        ' ' +
        (axis - 7) +
        'V' +
        (180 - axis + 7) +
        'M' +
        (l - 15) +
        ' ' +
        t +
        'H' +
        (315 - l) +
        'M' +
        (l - 15) +
        ' ' +
        (180 - t) +
        'H' +
        (315 - l),
      blue,
      0.74,
      0.48,
    ) +
    group(
      'translate(' + l + ' ' + axis + ')',
      line('M0 0h' + a * 2 + 'M0 -4V4M' + a * 2 + ' -4V4M4 -2L0 0 4 2M' + (2 * a - 4) + ' -2l4 2 -4 2', copper, 0.95),
    ) +
    seq(21, (i) => line('M' + (l + (2 * a * i) / 20) + ' ' + (180 - axis) + 'v' + (i % 5 ? 3 : 6), blue, 0.8, 0.69)) +
    circle(300 - l, 180 - t, 2.1, '#162130', copper, 1.15);
  return { draft: draftFrame(guides + body), marks };
}
