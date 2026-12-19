// This module runs on the build machine only. Cards contain flat 2x prints.
import sharp from 'sharp';
import { exposureFor } from './afterlight.mjs';
import { draft, draftFrame } from './draft.mjs';
import { measuredGeometry, measuredSubjects } from './geometry/subjects.mjs';
import { golden, hasGolden } from './goldens.mjs';
import { arc, at, circle, line, path, rect, seq, tau } from './drawing.mjs';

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
function emblem(id, technical) {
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
    case 'time-off':
      return (
        ring(150, 86, 33, shade) +
        seq(16, (i) => fine('M' + at(150, 86, 40, (i * tau) / 16) + 'L' + at(150, 86, 52, (i * tau) / 16), 1.8, focus)) +
        fine('M59 116Q82 97 104 116T149 116T194 116T239 116M68 130Q89 113 110 130T152 130T194 130T236 130', 3)
      );
    case 'schedule-requests':
      return (
        box(57, 48, 92, 86, 10) + box(161, 48, 82, 86, 10, shade) + fine('M78 80H125L113 68M220 105H178L190 117', 3, focus)
      );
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
      throw Error('Missing search artwork for ' + id);
  }
}

const cache = new Map();
async function geometry(id) {
  if (measuredSubjects.some((s) => s.id === id)) return measuredGeometry(id);
  if (originals.has(id)) return;
  const plate = hasGolden(id)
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
  if (!cache.has(id)) cache.set(id, geometry(id));
  const plate = await cache.get(id);
  // Bake in each well's ground. Avoid a second, noisy alpha plane per image.
  const picture =
    style === 'afterlight' ? await exposureFor(id, plate) : sharp(Buffer.from(plate?.draft ?? draft(id)), { density: 144 });
  return picture
    .flatten({ background: style === 'afterlight' ? '#111524' : '#131e32' })
    .webp({ quality: 91 })
    .toBuffer();
}
