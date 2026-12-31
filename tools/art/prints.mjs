// This module runs on the build machine only. Cards contain flat 2x prints.
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { exposureFor } from './afterlight.mjs';
import { draft, draftFrame } from './draft.mjs';
import { measuredGeometry, measuredSubjects } from './geometry/subjects.mjs';
import { golden, goldenPath, hasGolden } from './goldens.mjs';
import { arc, at, circle, group, line, path, rect, seq } from './drawing.mjs';

const originals = new Set([
  'color',
  'composition-and-containment',
  'glass-material',
  'iconography',
  'interaction-and-accessibility',
  'motion',
  'overlays',
  'radii-elevation-surfaces',
  'spacing-and-layout',
  'theming',
  'typography',
  'clock',
  'schedule',
]);

// Feature and gallery emblems have no individual Flutter control to trace.
function emblem(id, technical, fallback = true) {
  const ink = technical ? '#e1f2ff' : '#fff';
  const secondary = technical ? '#91bfe7' : '#aaa';
  const focus = technical ? '#ffa76e' : '#fff';
  const shade = technical ? 'url(#hatch)' : '#666';
  const fine = (d, w = 1.65, color = ink) => line(d, color, w);
  const box = (x, y, w, h, r = 8, fill = 'none') => rect(x, y, w, h, r, fill, ink, 1.65);
  const ring = (x, y, r, fill = 'none') => circle(x, y, r, fill, ink, 1.65);
  const rows = (x, y, w, n) => seq(n, (i) => fine('M' + x + ' ' + (y + i * 19) + 'h' + (w - (i % 2) * 18), 2.5, secondary));
  switch (id) {
    case 'part':
      return (
        box(60, 64, 180, 74, 14) +
        box(76, 80, 42, 42, 10, shade) +
        rows(133, 91, 83, 2) +
        fine('M76 54V38M118 54V38M76 45H118M81 42L76 45 81 48M113 42L118 45 113 48', 1.5, focus)
      );
    case 'glass':
      return (
        box(70, 38, 160, 104, 28, shade) +
        circle(135, 83, 41, '#17263a', ink, 1.6) +
        fine(arc(135, 83, 36, 3.5, 5), 2, focus) +
        fine('M164 112 191 139', 5)
      );
    case 'timecard':
      return box(69, 30, 162, 120, 13) + rows(88, 54, 71, 5) + ring(193, 103, 32, shade) + fine('M193 82V103L210 113', 3);
    case 'time-off': {
      // The pole, five gores and scalloped hem tilt as a unit. Only the beach
      // and water stay level. A single drawing drives the two printing methods.
      const stripe = technical ? '#14243b' : '#343434';
      const sail = technical ? shade : '#989898';
      return (
        fine('M53 150Q103 131 158 145T245 151', 2.1) +
        fine('M84 154Q111 147 134 151M177 154l16 2', 1.2, secondary) +
        fine('M163 124q10 4 20-2t20 0 20 0 20 0M179 134h17m8-2h26', 1.55, secondary) +
        group(
          'translate(145 83) rotate(16)',
          fine('M0 -57V61', technical ? 3.1 : 4.1) +
            fine('M-15 -1 0 14 15 -1', 1.45, secondary) +
            path('M0 -50C-40 -50 -69 -31 -80 0Q-68 -11 -54 3Q-45 -33 0 -50Z', sail, ink, 1.9) +
            path('M0 -50Q-45 -33 -54 3Q-36 -11 -19 5Q-17 -31 0 -50Z', stripe, ink, 1.9) +
            path('M0 -50Q-17 -31 -19 5Q0 -11 19 5Q17 -31 0 -50Z', sail, ink, 1.9) +
            path('M0 -50Q17 -31 19 5Q36 -11 54 3Q45 -33 0 -50Z', stripe, ink, 1.9) +
            path('M0 -50Q45 -33 54 3Q68 -11 80 0C69 -31 40 -50 0 -50Z', sail, ink, 1.9) +
            circle(0, -54, 3.2, focus) +
            fine('M-3 16H3', 2.3, focus) +
            (technical ? fine('M-84 0v-6m168 6v-6M-80 0h-9m169 0h9', 1.2, focus) : ''),
        )
      );
    }
    case 'schedule-requests':
      return (
        box(57, 48, 92, 86, 10) + box(161, 48, 82, 86, 10, shade) + fine('M78 80H125L113 68M220 105H178L190 117', 3, focus)
      );
    case 'gallery-playground':
      return path('M150 20 241 65 150 110 59 65Z', shade, ink, 2)
        + fine('M59 89 150 134 241 89M59 113 150 158 241 113', 3, secondary)
        + fine('M119 65 150 49 181 65 150 81Z', 3, focus);
    case 'gallery-build-schedule':
      return box(71, 35, 158, 112, 16) + fine('M71 65H229M108 24V44M192 24V44', 3)
        + path('M136 83 174 105 136 127Z', shade, focus, 3);
    case 'gallery-design-feature':
      return box(51, 30, 77, 120, 13) + box(172, 30, 77, 120, 13)
        + fine('M65 47H94M186 47H215M80 141H99M201 141H220', 2.5, secondary)
        + box(64, 62, 51, 20, 5, shade) + box(64, 90, 51, 20, 5) + box(64, 118, 33, 9, 4)
        + fine('M137 90H163M154 81L163 90 154 99', 2.5, secondary)
        + path('M199 73 229 90 199 107Z', shade, focus, 3);
    case 'gallery-quality':
      return ring(141, 80, 52) + fine('M177 119L215 157', 10, secondary)
        + fine('M108 83H123L133 60L149 103L158 82H175', 4, focus);
    case 'gallery-board':
      return seq(
        3,
        (i) =>
          box(54 + i * 67, 37, 58, 106, 8) +
          box(61 + i * 67, 47, 44, 22 + i * 8, 4, shade) +
          rows(63 + i * 67, 93 + i * 8, 37, 2),
      );
    case 'gallery-decide':
      return (
        box(58, 42, 84, 96, 13) +
        box(158, 42, 84, 96, 13, shade) +
        fine('M82 74 116 107M82 107 116 74M180 89 197 106 223 74', 3.5)
      );
    case 'gallery-room':
      return (
        box(113, 21, 74, 138, 17, shade) +
        box(133, 27, 34, 6, 3) +
        fine('M78 54H64V126H78M222 54H236V126H222') +
        fine('M140 151H160', 2, focus)
      );
    case 'gallery-parts':
      return box(65, 42, 72, 50, 8, shade) + box(149, 42, 86, 20, 10) + box(65, 104, 72, 36, 8) + ring(190, 107, 33, shade);
    case 'gallery-lab':
      return (
        path('M134 34V70L91 133Q85 146 102 146H198Q215 146 209 133L166 70V34Z', shade, ink, 2) +
        fine('M125 34H175M112 103Q129 94 150 104T188 103', 2) +
        ring(154, 119, 6) +
        ring(142, 89, 4)
      );
    case 'gallery-backdrops':
      return box(49, 32, 202, 116, 14) + ring(191, 67, 15, shade)
        + fine('M50 122 103 68 165 130M138 102 158 83 218 147', 3, secondary)
        + box(99, 119, 102, 18, 9, shade);
    case 'gallery-glass':
      return ring(120, 76, 47, shade) + box(120, 69, 100, 78, 20)
        + fine('M84 75Q86 45 117 40M131 91Q132 80 143 80H158', 3, focus);
    case 'gallery-exploded':
      return seq(3, i => fine('M150 ' + (19 + i * 42) + 'l72 29 -72 29 -72 -29Z', 2.5, i === 1 ? focus : ink))
        + fine('M78 57V81M78 99V123M222 57V81M222 99V123', 1.5, secondary);
    case 'gallery-scenes':
      return seq(3, i => box(48 + i * 71, i === 1 ? 28 : 39, 62, 114, 12, i === 1 ? shade : 'none')
        + box(56 + i * 71, i === 1 ? 46 : 57, 46, 25, 4) + rows(57 + i * 71, i === 1 ? 87 : 98, 43, 2));
    case 'gallery-when':
      return box(53, 36, 194, 108, 16) + ring(96, 90, 23, shade)
        + fine('M85 90 94 99 108 81', 3, focus) + rows(143, 73, 79, 3);
    case 'gallery-motion':
      return fine('M58 134C155 134 144 46 242 46', 3, secondary)
        + seq(5, i => ring(63 + 43 * i, [133, 121, 90, 59, 46][i], 6 + 3 * i, i === 4 ? shade : 'none'));
    case 'gallery-maple':
      return path('M150 21 168 56 184 46 179 83 205 64 208 76 232 71 222 93 230 101 185 123 191 136 150 130 109 136 115 123 70 101 78 93 68 71 92 76 95 64 121 83 116 46 132 56Z', shade, ink, 2)
        + fine('M150 53V161M112 94 150 117 188 94', 2, focus);
    case 'gallery-blackhole':
      return ring(150, 90, 45, shade)
        + fine('M48 115C32 89 241 42 252 65S60 144 48 115Z', 2.5, secondary)
        + fine('M48 115Q128 111 252 65M118 79A34 34 0 0 1 180 74', 3, focus);
    case 'gallery-field':
      return (
        box(40, 62, 220, 56, 28, shade) +
        ring(74, 88, 12) +
        fine('M82 96 91 105M108 76V104', 2.5) +
        box(207, 75, 30, 30, 8) +
        fine('M226 81 218 99')
      );
    case 'gallery-logo':
      return seq(6, (i) =>
        seq(5, (k) => circle(...at(103, 134, k * 22 + 12, -1.57 + i * 0.29), 4 + k * 0.65, k === 4 ? focus : secondary)),
      );
    default:
      // Pre-implementation pieces and new features get a schematic made from
      // their own stable identifier. Both treatments share exactly the same lines.
      return fallback ? signaturePlate(id, box, fine, ring, secondary, focus) : undefined;
  }
}

function signaturePlate(id, box, fine, ring, ink, accent) {
  const seed = [...id].reduce((h,c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const n = 3 + seed % 3;
  const w = 152 / n;
  return box(60, 36, 180, 108, 15) + ring(83, 56, 4, accent) + fine('M99 56h52', 2, ink) +
    fine('M74 71h152', 1, ink) + seq(n, i => {
      const h = 14 + ((seed >>> (i * 5)) & 31);
      return box(75 + i * w, 131 - h, w - 7, h, 5, i === seed % n ? accent : 'none');
    });
}

const cache = new Map();
/** Same precedence as geometry. Quality can distinguish generic art without rendering a print. */
export function printSource(id) {
  if (measuredSubjects.some(s => s.id === id)) return 'Measured drawing';
  if (originals.has(id)) return 'Original drawing';
  if (hasGolden(id)) return 'Golden trace';
  return emblem(id, true, false) ? 'Custom illustration' : 'Generic fallback';
}
export function printFiles(id, source = printSource(id)) {
  if (source === 'Golden trace') return [goldenPath(id)];
  if (source === 'Measured drawing') return ['tools/art/geometry/reference/' + id + '.png', 'tools/art/geometry/subjects.mjs'];
  if (source === 'Original drawing') return ['tools/art/draft.mjs', 'tools/art/afterlight.mjs'];
  return ['tools/art/prints.mjs'];
}
async function geometry(id, source, stamp) {
  if (source === 'Measured drawing') return measuredGeometry(id, stamp);
  if (source === 'Original drawing') return;
  const plate = source === 'Golden trace'
    ? await golden(id)
    : {
        draft: draftFrame(
          line('M150 14V166M20 90H280', '#91bfe7', 0.8, 0.54) +
            circle(150, 90, 72, 'none', '#91bfe7', 0.8, 0.59) +
            emblem(id, true),
        ),
        marks: emblem(id, false),
      };
  plate.palette = [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return plate;
}
export async function print(id, style) {
  // Vite cannot invalidate a PNG read directly from disk. Keep both inks on the same
  // drawing, but don't pin a placeholder or an old trace for the entire dev session.
  const source = printSource(id);
  const file = printFiles(id, source)[0];
  const stamp = file.endsWith('.png') ? statSync(file).mtimeMs : source;
  if (cache.get(id)?.stamp !== stamp) cache.set(id, { stamp, plate: geometry(id, source, stamp) });
  const plate = await cache.get(id).plate;
  // Bake in each well's ground. Avoid a second, noisy alpha plane per image.
  const picture =
    style === 'afterlight' ? await exposureFor(id, plate) : sharp(Buffer.from(plate?.draft ?? draft(id)), { density: 144 });
  return picture
    .flatten({ background: style === 'afterlight' ? '#111524' : '#131e32' })
    .webp({ quality: 91 })
    .toBuffer();
}
