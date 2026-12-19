import {
  svg,
  rect,
  circle,
  group,
  seq,
  at,
  arc,
  path,
  line,
  tau,
  star,
  upperA,
  lowerA,
  cal,
  arrow,
} from './drawing.mjs';

// A plate in two inks. Use object-space dimensions throughout, including in
// the isometric views, so the line weights don't grow with the object.
const chalk = '#e6f3ff',
  copper = '#ffac72',
  rule = '#91bfe7',
  paper = '#142239';
const stroke = (d, w = 1.5, c = chalk, a = 1) => line(d, c, w, a);
const guide = (d, a = 0.56) => stroke(d, 0.72, rule, a);
const contour = (d, fill = 'url(#hatch)') => path(d, fill, chalk, 1.4);
const axis = (x, y, r) => guide(`M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}`);
const polar = (x, y, r1, r2, a) => 'M' + at(x, y, r1, a) + 'L' + at(x, y, r2, a);
const pin = (x, y, r = 3) => circle(x, y, r, paper, copper, 1.5);
const rail = (x, y, w, h, r = 0, f = 'none', s = chalk) => rect(x, y, w, h, r, f, s, 1.35);
const ring = (x, y, r, ink = chalk, sw = 1.3, fill = 'none') => circle(x, y, r, fill, ink, sw);
const section = (x, y, w, h) => rail(x, y, w, h, 3, 'url(#hatch)');
function measure(x, y, w, rot = 0) {
  return group(
    `translate(${x} ${y}) rotate(${rot})`,
    stroke('M0 0H' + w, 0.8, copper) +
      stroke(`M0 -5V5M${w} -5V5M3 -2L0 0 3 2M${w - 3} -2L${w} 0 ${w - 3} 2`, 1.1, copper),
  );
}
const ticks = (x, y, n, w) =>
  seq(n + 1, (i) => stroke('M' + (x + i * w) + ' ' + y + 'v' + (i % 5 ? 3 : 7), 0.94, rule, 0.85));
const corner = (x, y) => stroke('M' + (x - 3.3) + ' ' + y + 'h6.6m-3.3 -3.3v6.6', 1.05, rule, 0.82);
const dashed = (d, c = rule) => '<g stroke-dasharray="2.4 4">' + stroke(d, 1, c, 0.8) + '</g>';
const lens = (x, y, r) => ring(x, y, r, rule, 0.76) + axis(x, y, r + 9) + pin(x, y, 1.6);
const defs = `<pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="5" height="5" fill="#213653"/><path d="M0 0V5" stroke="#83c9ff" stroke-opacity=".55" stroke-width="1.4"/></pattern>
<pattern id="grid" x="6" y="10" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="0.85" cy="0.85" r=".75" fill="#afd7f7" fill-opacity=".26"/></pattern>
<radialGradient id="light"><stop stop-color="#304f78" stop-opacity=".45"/><stop offset="1" stop-color="#152e56" stop-opacity="0"/></radialGradient>`;
export function draft(id) {
  let body = '';
  switch (id) {
    case 'color':
      body =
        seq(24, (i) => {
          const a = (i * tau) / 24,
            b = a + tau / 24 - 0.024;
          const wedge = (r, s) =>
            arc(150, 90, r, a, b) + 'L' + at(150, 90, s, b) + 'A' + s + ' ' + s + ' 0 0 0 ' + at(150, 90, s, a) + 'Z';
          return (
            seq(3, (k) =>
              path(wedge(29 + k * 11.5, 39 + k * 11.5), `hsl(${i * 15},73%,${78 - k * 16}%)`, 'none', 0, 0.9),
            ) + stroke(polar(150, 90, 65, 68 + (i % 3 === 0 ? 4 : 0), a), 1.05, rule)
          );
        }) +
        ring(150, 90, 26) +
        axis(150, 90, 18) +
        pin(150, 90) +
        guide('M69 90H36M231 90H264') +
        measure(82, 24, 68);
      break;
    case 'typography':
      body =
        guide('M37 41H262M37 61H262M37 114H262M37 138H262M63 23V154M236 28V154') +
        dashed('M115 22V153M196 28V153') +
        contour(upperA) +
        contour(lowerA, 'none') +
        measure(48, 41, 97, 90) +
        measure(250, 61, 77, 90) +
        guide('M172 85V60H228V86') +
        pin(206, 61) +
        pin(236, 90) +
        pin(173, 87) +
        pin(114, 41);
      break;
    case 'glass-material':
      body =
        seq(3, (i) =>
          group(
            'translate(' + (i * 38 - 40) + ' 0)',
            path('M107 57 184 24V123L107 156Z', i === 1 ? 'url(#hatch)' : '#1c3352', chalk, 1.1, 0.7) +
              stroke('M107 156l6 2 77-33V26l-6-2', 1, rule),
          ),
        ) +
        dashed('M43 45L256 128') +
        stroke('M31 65 69 75 107 88 149 93 187 109 224 114 273 132', 2, copper) +
        pin(107, 88) +
        pin(149, 93) +
        pin(187, 109) +
        measure(68, 36, 38);
      break;
    case 'motion':
      body =
        guide('M44 26v115h217') +
        ticks(45, 141, 35, 6) +
        seq(8, (i) =>
          stroke('M45 132 C148 ' + (128 - i * 12) + ' 98 ' + (37 + i * 12) + ' 253 34', 0.82, rule, 0.48 - i * 0.043),
        ) +
        stroke('M45 132C148 132 98 34 253 34', 2.4) +
        stroke('M45 132H148M98 34H253', 1.15, copper) +
        pin(45, 132) +
        pin(148, 132) +
        pin(98, 34) +
        pin(253, 34) +
        seq(7, (i) => {
          const t = (i + 1) / 8,
            s = 1 - t;
          return circle(
            45 * s ** 3 + 444 * t * s * s + 294 * t * t * s + 253 * t ** 3,
            132 * (s ** 3 + 3 * t * s * s) + 34 * (3 * t * t * s + t ** 3),
            2.1 + i * 0.4,
            i === 4 ? copper : chalk,
          );
        });
      break;
    case 'switch':
      body =
        guide('M108 30V154M192 30V154M46 90H254') +
        rail(66, 48, 168, 84, 42) +
        rail(71, 53, 158, 74, 37, 'none', rule) +
        dashed('M108 60a30 30 0 1 0 .1 0') +
        ring(192, 90, 31, chalk, 1.45, 'url(#hatch)') +
        axis(192, 90, 17) +
        pin(192, 90) +
        measure(108, 32, 84) +
        stroke('M96 90h43l-7-6m7 6-7 6', 1.6, copper) +
        ticks(66, 143, 28, 6);
      break;
    case 'date-picker':
      body =
        rail(72, 33, 156, 114, 9) +
        stroke('M72 59H228') +
        seq(2, (i) => rail(100 + i * 92, 24, 8, 20, 4, paper)) +
        cal((x, y, i) =>
          i === 15 || i === 19
            ? ring(x, y, 7, copper, 1.3, 'url(#hatch)')
            : circle(x, y, 2, i < 2 || i > 25 ? rule : chalk),
        ) +
        stroke('M120.4 108h59.5', 1.5, copper) +
        guide('M61 74H239M61 125H239') +
        measure(243, 74, 51, 90) +
        ticks(73, 156, 26, 6);
      break;
    case 'radii-elevation-surfaces':
      body =
        dashed('M62 52V127M238 52V127M150 14V166') +
        seq(3, (i) =>
          group(
            'translate(0 ' + (i * 34 - 34) + ')',
            contour(
              'M64 85 142 46Q150 42 158 46L236 85Q246 90 236 95L158 134Q150 138 142 134L64 95Q54 90 64 85Z',
              i === 0 ? 'url(#hatch)' : 'none',
            ) + guide('M80 90H220M150 48V132'),
          ),
        ) +
        measure(251, 56, 34, 90) +
        measure(251, 90, 34, 90) +
        pin(150, 90);
      break;
    case 'progress-ring':
      body =
        seq(90, (i) =>
          stroke(
            polar(150, 90, 41, 57, tau * (i / 90 - 0.25)),
            i < 66 ? 2.3 : 1.4,
            i < 66 ? chalk : rule,
            i < 66 ? 1 : 0.35,
          ),
        ) +
        ring(150, 90, 36, rule, 0.68) +
        ring(150, 90, 62, rule, 0.68) +
        stroke(arc(150, 90, 67, -tau / 4, tau * 0.48), 1.9, copper) +
        pin(...at(150, 90, 67, tau * 0.48)) +
        stroke('M134 89 146 101 166 78', 2.8, copper) +
        guide('M150 13V44M150 138V163M72 90H103M197 90H228');
      break;
    case 'clock':
      body =
        ring(150, 90, 62) +
        ring(150, 90, 66, rule, 0.65) +
        seq(60, (i) => stroke(polar(150, 90, i % 5 ? 53 : 44, 58, (tau * i) / 60), i % 5 ? 0.9 : 2)) +
        axis(150, 90, 38) +
        stroke('M122 72 150 90 181 62', 3.6) +
        stroke('M164 80 110 121', 1.4, copper) +
        pin(150, 90, 4) +
        guide(arc(150, 90, 33, -2.55, -0.74));
      break;
    case 'iconography':
      body =
        guide('M69 31H231M69 149H231M91 16V165M209 16V165') +
        rail(91, 31, 118, 118, 27, 'none', rule) +
        lens(150, 90, 59) +
        guide('M72 12 228 168M228 12 72 168') +
        contour(star(150, 96, 55, 0.52)) +
        seq(5, (i) => pin(...at(150, 96, 55, tau * (i / 5 - 0.25)), 2.5)) +
        measure(92, 19, 117);
      break;
    case 'spacing-and-layout':
      body =
        guide('M39 46H261M39 130H261') +
        seq(5, (i) => section(50 + i * 43, 46, 28, 84)) +
        seq(4, (i) => measure(78 + i * 43, 35, 15)) +
        ticks(50, 142, 40, 5) +
        measure(36, 46, 84, 90);
      break;
    case 'rating':
      body =
        seq(3, (i) => {
          const x = i * 76 + 74;
          return lens(x, 90, 35) + contour(star(x, 90, 35, 0.52), i < 2 ? 'url(#hatch)' : 'none');
        }) +
        guide('M40 55H261M40 125H261') +
        measure(74, 139, 76) +
        pin(150, 55);
      break;
    case 'button':
      body =
        rail(65, 56, 170, 68, 34, 'url(#hatch)') +
        rail(69, 60, 162, 60, 30, paper) +
        lens(99, 90, 34) +
        lens(201, 90, 34) +
        stroke(arrow, 2.6, copper) +
        measure(65, 42, 170) +
        measure(248, 56, 68, 90) +
        guide('M65 32V145M235 32V145');
      break;
    case 'theming':
      body =
        ring(150, 90, 58) +
        axis(150, 90, 74) +
        contour('M150 32A58 58 0 0 0 150 148Z') +
        ring(118, 90, 11, chalk, 1.45, paper) +
        seq(12, (i) => stroke(polar(118, 90, 15, 20, (tau * i) / 12), 1.7, copper)) +
        contour('M187 69A22 22 0 1 0 202 100Q172 100 187 69Z') +
        seq(48, (i) => stroke(polar(150, 90, 64, 67, (i * tau) / 48), 0.86, rule)) +
        pin(150, 32) +
        pin(150, 148);
      break;
    case 'composition-and-containment':
      body =
        rail(59, 32, 182, 116, 7) +
        section(68, 41, 164, 17) +
        rail(68, 66, 53, 73, 3) +
        section(129, 66, 103, 31) +
        rail(129, 105, 48, 34, 3) +
        rail(185, 105, 47, 34, 3) +
        measure(59, 21, 182) +
        measure(252, 32, 116, 90) +
        dashed('M125 17V166M44 101H263');
      break;
    case 'range-picker':
      body =
        seq(51, (i) => {
          const h = 6 + 38 * Math.sin(i * 0.1) ** 2 + 17 * Math.cos(i * 0.24) ** 2;
          return stroke(
            'M' + (50 + i * 4) + ' 103v-' + h,
            1.7,
            i >= 12 && i <= 37 ? chalk : rule,
            i >= 12 && i <= 37 ? 1 : 0.46,
          );
        }) +
        stroke('M46 115H254') +
        stroke('M98 115H198', 3, copper) +
        pin(98, 115, 7) +
        pin(198, 115, 7) +
        guide('M98 34V143M198 34V143') +
        ticks(50, 135, 40, 5) +
        measure(98, 31, 100);
      break;
    case 'overlays':
      body =
        seq(3, (i) => rail(61 + 21 * i, 33 + 15 * i, 136, 84, 9, i === 2 ? paper : 'url(#hatch)')) +
        stroke('M117 79H170M117 93H212M117 101H195', 2) +
        rail(178, 117, 45, 16, 8, 'none', copper) +
        measure(61, 20, 42) +
        guide('M61 15V132M103 15V158');
      break;
    case 'interaction-and-accessibility':
      body =
        seq(4, (i) => ring(141, 87, 17 + i * 16, i === 0 ? copper : rule, i === 0 ? 2 : 0.85)) +
        axis(141, 87, 78) +
        dashed('M76 22H206V152H76Z') +
        contour('M141 87 201 115 176 121 195 146 182 154 164 129 154 146Z') +
        pin(141, 87) +
        measure(62, 22, 130, 90);
      break;
    case 'avatar':
      body =
        seq(2, (i) => ring(i ? 209 : 91, 89, 37, rule, 0.88)) +
        ring(150, 90, 57, chalk, 1.4, paper) +
        ring(150, 90, 49, rule, 0.78) +
        guide('M64 72H237M64 109H237M150 20V161') +
        stroke('M120 109 134 72 148 109M125 97h18M159 72V109H182', 3.8) +
        pin(190, 130, 11) +
        stroke('M185 130l3 3 6-7', 1.7, copper);
      break;
    case 'schedule':
      body =
        rail(49, 36, 202, 108, 6) +
        seq(6, (i) => guide('M' + (77.8 + i * 28.85) + ' 36v108')) +
        seq(3, (i) => guide('M49 ' + (63 + i * 27) + 'h202')) +
        [
          [54, 42, 76],
          [85, 69, 44],
          [142, 69, 73],
          [113, 96, 48],
          [172, 96, 74],
          [141, 123, 46],
        ]
          .map(([x, y, w]) => section(x, y, w, 15))
          .join('') +
        stroke('M143 28V151', 1.5, copper) +
        pin(143, 29) +
        ticks(50, 156, 40, 5);
      break;
    default:
      throw Error('No Draft plate for ' + id);
  }
  return draftFrame(body);
}

export function draftFrame(body) {
  return svg(
    rect(0, 0, 300, 180, 0, 'url(#light)') +
      rect(14, 10, 272, 160, 0, 'url(#grid)') +
      corner(22, 26) +
      corner(278, 26) +
      corner(22, 154) +
      corner(278, 154) +
      body,
    defs,
  );
}
