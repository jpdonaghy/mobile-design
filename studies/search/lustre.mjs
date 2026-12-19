import {
  svg,
  rect as box,
  circle as dot,
  arc,
  star,
  line,
  path,
  at,
  group as g,
  seq,
  upperA,
  lowerA,
  cal,
  arrow,
  tau,
  dots,
} from '../../tools/art/drawing.mjs';

// Pale bevels, dark return edges and a coloured bounce light. Gradients are local
// to each plate so even the small date marks can be drawn without a filter.
const ivory = '#fff9ed',
  white = '#f7fbff',
  navy = '#12162a',
  ice = '#a0eafa';
const pigments = {
  violet: ['#ffdafa', '#b19fff', '#7956dd', '#38277a'],
  blue: ['#b6f9ff', '#6dbfff', '#4869e8', '#172667'],
  mint: ['#cbffec', '#6aedcd', '#16a69a', '#075657'],
  coral: ['#ffe0c6', '#ff9986', '#d94469', '#781b50'],
  honey: ['#fff9d8', '#ffda8a', '#ff9f54', '#9d4432'],
  pearl: ['#ffffff', '#efeefc', '#adb8d5', '#566688'],
  steel: ['#8396c0', '#536488', '#313d65', '#19233f'],
};
export function lustre(id) {
  let defs = '';
  const ref = (k) => 'url(#' + k + ')';
  function paint(k, stops, axis = 'x1="0" y1="0" x2="0.75" y2="1"', radial = false) {
    const tag = radial ? 'radialGradient' : 'linearGradient';
    defs +=
      '<' +
      tag +
      ' id="' +
      k +
      '" ' +
      axis +
      '>' +
      stops
        .map((s, i) => {
          const [color, opacity = 1, offset = i / (stops.length - 1)] = Array.isArray(s) ? s : [s];
          return `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`;
        })
        .join('') +
      '</' +
      tag +
      '>';
    return ref(k);
  }
  const grad = (k, ...colors) => paint(k, colors);
  const rim = grad(
    'rim',
    white,
    ['#e9faff', 0.82, 0.17],
    ['#718cd9', 0.28, 0.44],
    ['#83ccec', 0.44, 0.7],
    ['#fff', 0.95],
  );
  const glass = grad('silica', ['#e0faff', 0.59], ['#c5d6ff', 0.11, 0.29], ['#88b2ff', 0.23, 0.65], ['#91ecff', 0.46]);
  const dark = grad('dark', '#394460', '#202842', '#1a1e35', '#303856');
  const whiteHot = grad('edge', ivory, '#b9e5ff', '#9387fa', '#efb4f6');
  function ink(k) {
    if (!defs.includes('id="' + k + '"')) paint(k, pigments[k]);
    return ref(k);
  }
  let n = 0;
  function glow(x, y, w, h, c, a = 0.34) {
    const fill = paint(
      'light' + n++,
      [
        [c, a],
        [c, a * 0.5, 0.43],
        [c, 0],
      ],
      'cx=".5" cy=".5" r=".5"',
      true,
    );
    return `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${fill}"/>`;
  }
  function flare(x, y, r, c = white) {
    return (
      glow(x, y, r * 2, r * 2, c, 0.38) +
      g(
        'translate(' + x + ' ' + y + ') scale(' + r / 10 + ')',
        path('M0-10C1-1 1-1 9 0C1 1 1 1 0 10C-1 1-1 1-9 0C-1-1-1-1 0-10', c),
      )
    );
  }
  function marble(x, y, r, k) {
    const shades = pigments[k];
    const f = paint(
      'marble' + n++,
      [white, shades[0], [shades[1], 1, 0.39], [shades[2], 1, 0.68], [shades[3], 1, 0.86], shades[1]],
      'cx=".34" cy=".22" r=".79"',
      true,
    );
    return (
      dot(x, y, r, f, rim, 0.85) +
      line(arc(x, y, r * 0.89, 3.6, 4.94), white, r * 0.036, 0.73) +
      line(arc(x, y, r * 0.94, 0.32, 1.96), shades[0], r * 0.047, 0.6)
    );
  }
  const letter = (d, c) =>
    g('translate(5 5)', path(d, pigments[c][3], rim, 0.85)) +
    seq(9, (i) =>
      g('translate(' + 0.5 * (9 - i) + ' ' + 0.5 * (9 - i) + ')', path(d, pigments[c][3], pigments[c][3], 0.7)),
    ) +
    path(d, ink(c), rim, 1.2);
  const face = (x, y, w, h, r, fill) =>
    box(x, y + 4, w, h, r, '#0a1123', '#475476', 0.7) +
    box(x, y, w, h, r, fill, rim, 1.15) +
    box(x + 2, y + 2, w - 4, h - 4, r - 1, 'none', white, 0.7, 0.18);

  const ruler = (x, y, count, w) =>
    seq(count, (i) =>
      line('M' + (x + i * w) + ' ' + y + 'v' + (i % 5 === 0 ? 9 : 4), white, 0.95, i % 5 === 0 ? 0.83 : 0.5),
    );
  const plate = 'M59 83 139 41Q150 35 161 41L241 83Q252 89 241 95L161 137Q150 143 139 137L59 95Q48 89 59 83Z';
  const sheet = (y, f, a = 1) =>
    g(
      'translate(0 ' + y + ')',
      g('translate(0 4)', path(plate, '#101b39', rim, 0.9, 0.75)) +
        path(plate, f, rim, 1.4) +
        line('M59 95 139 137Q150 143 161 137L241 95', white, 1.7, 0.48),
      a,
    );
  let tone = '#4e65db',
    body = '';
  switch (id) {
    case 'color': {
      tone = '#8359ca';
      const fan = ['#e7648c', '#ec7052', '#edaa4b', '#a9ca53', '#43c494', '#32bcd2', '#5289f4', '#9476f5', '#d68df2'];
      body =
        glow(154, 129, 117, 36, '#00000c', 0.85) +
        seq(9, (i) => {
          const c = fan[i];
          const f = grad('f' + i, [white, 0.7], [white, 0.08, 0.34], ['#100929', 0.22, 0.69], ['#100825', 0.7]);
          return g(
            'rotate(' + (i * 17 - 68) + ' 150 132)',
            box(134, 27, 36, 122, 7, '#090e1d', 'none', 0, 0.46) +
              box(132, 24, 36, 126, 7, c, rim, 0.9) +
              box(132, 24, 36, 126, 7, f) +
              seq(
                4,
                (j) =>
                  box(132.5, 43 + j * 19, 35, 18.8, 0, '#170832', 'none', 0, 0.08 * j) +
                  line('M133 ' + (43 + j * 19) + 'h34', white, 0.75, 0.49),
              ) +
              line('M134 103V31Q134 26 140 26H159', white, 1.05, 0.48),
          );
        }) +
        dot(150, 132, 7, navy, rim, 1.1) +
        marble(150, 132, 4.4, 'pearl') +
        flare(147, 129, 4);
      break;
    }
    case 'typography':
      tone = '#aa6fcd';
      body =
        line('M41 41H259M41 62H259M41 138H259', white, 0.7, 0.22) +
        letter(upperA, 'violet') +
        letter(lowerA, 'coral') +
        flare(104, 41, 8) +
        flare(224, 67, 4, ivory);
      break;
    case 'glass-material': {
      tone = '#279cd6';
      const f = grad(
        'prism',
        ['#b9fcff', 0.6],
        ['#a6bcff', 0.05, 0.28],
        ['#586cdb', 0.2, 0.51],
        ['#f7b2ff', 0.56, 0.85],
        ['#a994ff', 0.95],
      );
      const pane = (x, y, fill) =>
        g(
          'translate(' + x + ' ' + y + ') skewY(-20)',
          box(4, 5, 101, 106, 13, 'none', rim, 1.6) +
            box(0, 0, 101, 106, 13, fill, rim, 1.3) +
            line('M1 70V14Q1 1 14 1H85', white, 1, 0.66) +
            line('M12 108H89Q103 108 103 96V41', '#a5efff', 2, 0.62),
        );
      body =
        pane(70, 58, glass) +
        glow(137, 97, 66, 65, '#61bdff', 0.56) +
        marble(131, 87, 37, 'blue') +
        pane(113, 60, f) +
        line('M115 60Q132 47 148 51M115 116Q142 131 163 103', ice, 1.4, 0.62) +
        path('M117 76 195 47 126 145Z', white, 'none', 0, 0.07) +
        marble(206, 115, 19, 'violet') +
        flare(201, 29, 8) +
        flare(75, 60, 5);
      break;
    }
    case 'motion':
      tone = '#3c77bb';
      const ribbon = paint(
        'ribbon',
        [
          ['#7f79fc', 0],
          ['#9c8bff', 0.96, 0.36],
          ['#7ce6ff', 1],
        ],
        'x1="0" y1="0" x2="1" y2="0"',
      );
      body =
        seq(28, (i) => {
          const t = i / 27;
          return line(
            `M17 ${113 + t * 12}C85 ${-47 + t * 93} 97 ${242 - t * 88} 216 ${60 + t * 2}`,
            ribbon,
            0.55 + t * 0.62,
            0.14 + t * 0.58,
          );
        }) +
        seq(10, (i) =>
          dot(41 + i * 16, 72 + 32 * Math.sin(i * 0.53 - 1.8), 1 + i * 0.3, white, 'none', 0, 0.2 + i * 0.03),
        ) +
        glow(214, 61, 62, 59, '#49dbe9', 0.57) +
        marble(215, 59, 21, 'mint') +
        flare(204, 44, 8) +
        line('M242 42Q253 34 262 24', ice, 1.2, 0.5);
      break;
    case 'switch':
      tone = '#1da58b';
      body =
        glow(154, 118, 100, 39, '#03171f', 0.8) +
        face(62, 46, 176, 88, 44, dark) +
        box(68, 52, 164, 76, 38, ink('mint'), rim, 1.1) +
        box(71, 55, 158, 70, 35, 'none', '#093437', 2, 0.29) +
        line('M91 91l9 9 18-21', white, 4.25, 0.94) +
        glow(189, 98, 47, 41, '#023238', 0.87) +
        dot(191, 93, 34, '#164c5a') +
        marble(191, 89, 33, 'pearl') +
        flare(177, 59, 6);
      break;
    case 'date-picker':
      tone = '#cc6061';
      body =
        face(71, 31, 158, 122, 17, dark) +
        path('M71 60V48Q71 31 88 31H212Q229 31 229 48V60Z', ink('coral'), rim, 1) +
        seq(
          2,
          (i) => dot(103 + i * 94, 42, 6, '#6d2a48', rim, 0.8) + box(99 + i * 94, 22, 8, 23, 4, ink('pearl'), rim, 0.9),
        ) +
        box(103, 99, 95, 18, 9, '#eb7782', 'none', 0, 0.35) +
        cal((x, y, i) =>
          i === 15 || i === 19
            ? dot(x, y, 8.6, ink('coral'), rim, 0.8) + dot(x, y, 2, ivory)
            : dot(x, y, 2.22, white, 'none', 0, i < 2 || i > 25 ? 0.25 : 0.88),
        ) +
        line('M134 44h32', white, 3.25, 0.8);
      break;
    case 'radii-elevation-surfaces':
      tone = '#7973c6';
      body = g(
        'translate(12 9) scale(.92)',
        sheet(31, ink('blue'), 0.82) +
          sheet(0, ink('violet'), 0.92) +
          sheet(-31, glass) +
          flare(197, 29, 6) +
          flare(149, 110, 4.5),
      );
      break;
    case 'progress-ring': {
      tone = '#438be8';
      const start = -tau / 4,
        finish = tau * 0.48;
      body =
        dot(150, 90, 54, 'none', dark, 19) +
        dot(150, 90, 64, 'none', rim, 0.72) +
        dot(150, 90, 43, 'none', rim, 0.64, 0.4) +
        seq(60, (i) =>
          line(
            'M' + at(150, 90, 69, (i * tau) / 60) + 'L' + at(150, 90, i % 5 ? 71 : 74, (i * tau) / 60),
            ice,
            1,
            i % 5 ? 0.4 : 0.91,
          ),
        ) +
        seq(86, (i) =>
          line(
            arc(150, 90, 54, start + (i * (finish - start)) / 86, start + ((i + 1) * (finish - start)) / 86),
            `hsl(${253 - i * 1.05},84%,${68 + i * 0.1}%)`,
            16,
          ),
        ) +
        line(arc(150, 90, 61, start, finish), white, 1.25, 0.56) +
        marble(...at(150, 90, 54, finish), 8, 'mint') +
        flare(...at(150, 90, 54, finish), 8) +
        path('M127 91 143 107 174 73', 'none', whiteHot, 5);
      break;
    }
    case 'clock':
      tone = '#a77146';
      body =
        dot(150, 93, 65, dark, '#6d4d3f', 2) +
        dot(150, 90, 65, ink('honey'), rim, 1) +
        dot(150, 90, 59, dark, '#654433', 1.5) +
        dot(150, 90, 55, 'none', rim, 0.65, 0.63) +
        seq(60, (i) =>
          line(
            'M' + at(150, 90, i % 5 ? 48 : 42, (i * tau) / 60) + 'L' + at(150, 90, 51, (i * tau) / 60),
            i % 5 ? white : '#ffdda3',
            i % 5 ? 0.8 : 2.45,
            i % 5 ? 0.54 : 1,
          ),
        ) +
        line('M125 74 150 90 181 63', ivory, 5.2) +
        line('M166 78 114 119', '#ff885a', 1.6) +
        marble(150, 90, 5, 'honey') +
        flare(107, 42, 7);
      break;
    case 'iconography':
      tone = '#7364e4';
      body = seq(4, (i) =>
        g(
          'translate(' + (81 + (i % 2) * 73) + ' ' + (22 + Math.floor(i / 2) * 73) + ')',
          face(0, 0, 64, 61, 17, dark) +
            [
              path(star(32, 31, 20, 0.55), ink('honey'), rim, 0.9),
              path('M32 48C-10 22 26 5 32 21C40 5 74 22 32 48Z', ink('coral'), rim, 1),
              path('M34 9 16 34 29 34 27 52 48 25 35 25Z', ink('blue'), rim, 0.8),
              line('M16 31 28 43 49 19', '#71edc8', 5.6),
            ][i],
        ),
      );
      break;
    case 'spacing-and-layout':
      body =
        ruler(49, 137, 41, 5) +
        line('M49 126V31M251 126V31', ice, 0.85, 0.55) +
        seq(4, (i) => face(59 + i * 49, 47, 35, 73, 7, ink(i === 1 || i === 2 ? 'blue' : 'steel'))) +
        line('M143 35H157M143 30V40M157 30V40M143 126H157', white, 1.1) +
        seq(3, (i) => line('M' + (101 + i * 49) + ' 51v63', ice, 1.3, 0.6));
      break;
    case 'rating':
      tone = '#ca8237';
      body =
        seq(5, (i) => {
          const x = 48 + i * 51,
            y = 109 - 28 * Math.sin((Math.PI * i) / 4),
            r = i === 2 ? 32 : 22;
          return g(
            'rotate(' + (i - 2) * 6 + ' ' + x + ' ' + y + ')',
            g('translate(0 3)', path(star(x, y, r), '#692e24', '#3f3040', 2)) +
              path(star(x, y, r, 0.55), ink(i === 4 ? 'steel' : 'honey'), rim, 1.2) +
              path(
                'M' + at(x, y, r, -tau / 4) + 'L' + at(x, y, r * 0.55, -tau * 0.15) + 'L' + x + ',' + y + 'Z',
                white,
                'none',
                0,
                0.38,
              ),
          );
        }) +
        flare(150, 49, 7) +
        flare(84, 75, 5) +
        flare(205, 125, 4);
      break;
    case 'button':
      tone = '#624bd8';
      body =
        glow(150, 125, 99, 32, '#060717', 0.94) +
        box(66, 62, 168, 68, 34, '#362c85', '#211d44', 2) +
        box(65, 55, 170, 68, 34, ink('violet'), rim, 1.6) +
        box(69, 59, 162, 60, 30, 'none', white, 1, 0.34) +
        line('M94 58H204', white, 1.2, 0.6) +
        g('translate(-4 -4)', line(arrow, white, 4.8)) +
        path('M192 97 224 116 211 119 205 133Z', ivory, navy, 1.6) +
        flare(193, 97, 5);
      break;
    case 'theming': {
      tone = '#a97c9e';
      const clip = 'M150 28A62 62 0 0 0 150 152Z';
      body =
        dot(150, 90, 62, dark, rim, 1.2) +
        path(clip, ink('honey'), rim, 1) +
        dot(115, 90, 12, ivory) +
        seq(12, (i) => line('M' + at(115, 90, 16, (tau * i) / 12) + 'L' + at(115, 90, 20, (tau * i) / 12), ivory, 2)) +
        path('M182 71C157 73 159 111 183 110Q195 110 201 99Q171 102 182 71Z', ink('pearl'), white, 0.65) +
        flare(191, 78, 5) +
        flare(169, 57, 3) +
        flare(181, 128, 3.5) +
        line('M150 28v124', white, 1.5, 0.89);
      break;
    }
    case 'composition-and-containment':
      body =
        face(60, 30, 180, 118, 16, dark) +
        box(70, 40, 160, 17, 7, glass, rim, 0.6) +
        box(70, 65, 52, 73, 8, ink('blue'), rim, 0.68) +
        box(130, 65, 100, 33, 8, ink('mint'), rim, 0.68) +
        box(130, 106, 46, 32, 8, ink('violet'), rim, 0.68) +
        box(184, 106, 46, 32, 8, glass, rim, 0.8) +
        seq(3, (i) => dot(80 + i * 7, 48.5, 1.7, white));
      break;
    case 'range-picker':
      tone = '#3885ac';
      body =
        seq(45, (i) => {
          const h = 7 + 32 * Math.sin(i * 0.12) ** 2 + 18 * Math.cos(i * 0.31) ** 2;
          return box(40 + i * 5, 99 - h, 3.3, h, 1.4, i >= 10 && i <= 32 ? ink('mint') : '#454f6d');
        }) +
        box(38, 109, 224, 7, 3.5, dark, rim, 0.56) +
        box(90, 109, 110, 7, 3, ink('mint')) +
        marble(90, 112, 12, 'pearl') +
        marble(200, 112, 12, 'pearl') +
        ruler(40, 136, 23, 10);
      break;
    case 'overlays':
      tone = '#7450d1';
      body =
        g('rotate(-12 150 90)', face(64, 33, 138, 94, 13, dark) + box(77, 46, 45, 5, 2, glass)) +
        g('rotate(-4 150 90)', face(80, 43, 145, 93, 14, ink('violet'))) +
        face(98, 58, 140, 86, 14, dark) +
        dot(116, 76, 6, ink('violet')) +
        line('M130 76h54M113 92h100M113 101h70', white, 3, 0.63) +
        box(177, 115, 46, 17, 8.5, ink('violet'), rim, 0.78);
      break;
    case 'interaction-and-accessibility':
      tone = '#457edd';
      body =
        seq(3, (i) => dot(136, 79, 24 + i * 21, 'none', i === 0 ? ice : rim, i === 0 ? 1.9 : 1, 1 - i * 0.31)) +
        dot(136, 79, 17, ink('blue'), rim, 1) +
        path('M136 79 203 115 173 120 192 148 179 155 161 127 148 148Z', ink('pearl'), rim, 1.4) +
        flare(136, 79, 8);
      break;
    case 'avatar':
      tone = '#9470b3';
      body =
        seq(2, (i) => {
          const x = i ? 208 : 92;
          return (
            dot(x, 88, 39, ink(i ? 'coral' : 'blue'), rim, 0.75, 0.86) +
            dot(x, 80, 11, glass, rim, 0.7) +
            path('M' + (x - 22) + ' 110a22 16 0 0 1 44 0q-22 20-44 0', glass, rim, 0.7)
          );
        }) +
        dot(150, 90, 58, navy) +
        dot(150, 90, 54, ink('violet'), rim, 1.4) +
        line('M121 109 135 72 148 109M126 98h17M159 73V109H182', white, 5.5) +
        dot(188, 128, 13, navy) +
        marble(188, 128, 10, 'mint');
      break;
    case 'schedule':
      body =
        face(49, 32, 202, 114, 14, dark) +
        seq(
          7,
          (i) =>
            dot(69 + i * 27, 49, 3, i === 2 ? ice : white, 'none', 0, i === 2 ? 1 : 0.52) +
            line('M' + (69 + i * 27) + ' 62v72', white, 0.62, 0.19),
        ) +
        seq(3, (i) => line('M59 ' + (65 + i * 29) + 'h182', white, 0.68, 0.24)) +
        [
          [60, 71, 44, 'mint'],
          [112, 71, 53, 'blue'],
          [155, 100, 47, 'violet'],
          [181, 71, 60, 'honey'],
          [70, 100, 72, 'coral'],
        ]
          .map(([x, y, w, k]) => box(x, y, w, 17, 5, ink(k), rim, 0.7))
          .join('') +
        line('M125 55v80', ice, 1) +
        dot(125, 55, 2.4, ice);
      break;
    default:
      throw Error('No Lustre plate for ' + id);
  }
  return svg(glow(150, 97, 148, 88, tone, 0.235) + dots(48, 18 + id.length, '#c7d9ff') + body, defs);
}
