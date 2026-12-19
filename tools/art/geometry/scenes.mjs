import { wordmark } from '../../../site/lib/wordmark.ts';
import { rotation } from '../../../site/lib/afterlight/catalog.ts';
import { outline } from './outline.mjs';
import { path, circle, line, group as g, seq, arc, at, tau, random } from '../drawing.mjs';

export const titles = {
  signature: 'Signature',
  shorebreak: 'Shorebreak',
  passage: 'Passage',
  willow: 'Willow',
  'northern-lights': 'Northern Lights',
  'event-horizon': 'Event Horizon',
  'moon-jelly': 'Moon Jelly',
  totality: 'Totality',
  wish: 'Wish',
};
export const scenes = ['signature', ...rotation];
const ground = '#121524',
  blue = '#8ebef2',
  milk = '#def1ff',
  copper = '#ffa569',
  dim = '#4a698c',
  black = '#090e1b';
const { PI, sin, cos, sqrt, pow, exp, abs } = Math;
const number = (v) => Math.round(v * 10) / 10;
const coords = (x, y) => number(x) + ' ' + number(y);
const poly = (n, f) => 'M' + Array.from({ length: n + 1 }, (_, i) => coords(...f(i / n, i))).join('L');
const pen = (d, w = 1, a = 0.8, color = milk) => line(d, color, number(w), Math.round(a * 100) / 100);
const faint = (d, w = 0.8, a = 0.45) => pen(d, w, a, blue);
const dash = (d, a = 0.55, dashes = '3 7') => '<g stroke-dasharray="' + dashes + '">' + faint(d, 0.85, a) + '</g>';
const ring = (x, y, r, a = 0.43, c = blue, w = 0.85) => circle(x, y, r, 'none', c, w, a);
const plus = (x, y, r = 6, c = blue, opacity = 0.67) =>
  pen(`M${x - r} ${y}h${r * 2}m-${r} -${r}v${r * 2}`, 1, opacity, c);
const pin = (x, y, r = 4.1) => circle(x, y, r, ground, copper, 1.55);
const radial = (x, y, r, s, t) => 'M' + coords(...at(x, y, r, t)) + 'L' + coords(...at(x, y, s, t));
const ruler = (x, y, w, n) =>
  g(
    `translate(${x} ${y})`,
    faint('M0 0H' + w) +
      seq(n + 1, (i) => faint('M' + coords((i * w) / n, 0) + 'v' + (i % 5 ? 4 : 11), 1, i % 5 ? 0.4 : 0.83)),
  );
const dimLine = (x, y, w, rotation = 0) =>
  g(
    'translate(' + x + ' ' + y + ') rotate(' + rotation + ')',
    pen('M0 0H' + w + 'M0-7V7M' + w + ' -7V7M7-3 0 0 7 3M' + (w - 7) + ' -3L' + w + ' 0l-7 3', 1, 0.83, copper),
  );
const orbit = (x, y, r) =>
  ring(x, y, r) +
  dash(`M${x - r - 72} ${y}h${2 * r + 144}M${x} ${y - r - 58}v${2 * r + 116}`, 0.48) +
  seq(120, (i) =>
    pen(
      radial(x, y, r, r + (i % 10 === 0 ? 13 : i % 5 === 0 ? 7 : 3), (i * tau) / 120),
      0.9,
      i % 10 ? 0.48 : 0.86,
      i % 30 ? blue : copper,
    ),
  );
const defs = `<pattern id="engrave" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="6" height="6" fill="#223351"/><path d="M0 0V6" stroke="${blue}" stroke-width="2" opacity=".79"/></pattern>
<pattern id="shade" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-42)"><path d="M0 0V4" stroke="${blue}" stroke-width="1.4" opacity=".67"/></pattern>
<radialGradient id="sky"><stop stop-color="#29466c" stop-opacity=".4"/><stop offset="1" stop-color="#14213c" stop-opacity="0"/></radialGradient>
<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${milk}" stop-opacity="0"/><stop offset=".56" stop-color="${blue}" stop-opacity=".5"/><stop offset="1" stop-color="${milk}"/></linearGradient>`;
function signature() {
  const { width: w, height: h, rows } = wordmark,
    mask = new Uint8Array(w * h);
  rows.split(';').forEach((row, y) => {
    if (!row) return;
    const nums = row.split(',').map((v) => parseInt(v, 36));
    for (let i = 0; i < nums.length; i += 2) mask.fill(1, y * w + nums[i], y * w + nums[i] + nums[i + 1]);
  });
  const contour = outline(w, h, (x, y) => mask[y * w + x]);
  return (
    [228, 329, 430, 532, 629]
      .map((y, i) => (i % 2 ? dash('M125 ' + y + 'H1325') : faint('M125 ' + y + 'H1325')))
      .join('') +
    seq(9, (i) => faint(`M${164 + i * 116} 682l187 -500`, 0.77, 0.29)) +
    ruler(221, 674, 995, 125) +
    dimLine(161, 228, 401, 90) +
    dimLine(1257, 329, 300, 90) +
    [
      [406, 414, 179],
      [977, 524, 103],
      [1124, 528, 98],
      [692, 520, 108],
    ]
      .map(([x, y, r]) => ring(x, y, r, 0.32) + plus(x, y, 9))
      .join('') +
    g(
      'translate(225.36 227.4) scale(1.44)',
      path(contour, 'url(#engrave)', milk, 1.36) + g('translate(2 3)', pen(contour, 0.68, 0.56, blue)),
    ) +
    pin(225, 532) +
    pin(406, 228) +
    pin(692, 629) +
    pin(1124, 430) +
    pin(1222, 629)
  );
}
function jelly(r) {
  // One projected half-ellipsoid for the silk, its ribs and the oval skirt.
  const bell = 'M-216 21A220 228 0 0 1 224 21A220 47 0 0 1 -216 21Z';
  const surface = (a, b) => [4 + 220 * sin(a) * cos(b), 21 - 228 * cos(a) + 47 * sin(a) * sin(b)];
  let ink = orbit(0, -18, 252) + faint('M-270 18H277M-216 -227V99M224 -227V99') + dimLine(-216, -236, 440);
  // Six gathered ribbons and a fringe of thin tentacles under the bell.
  ink += seq(49, (i) => {
    const x = -189 + r() * 385,
      length = 130 + r() * 316,
      drift = 70 + r() * 180,
      freq = 4 + r() * 9,
      a = r() * tau;
    return pen(
      poly(65, (t) => [
        x * (1 - 0.25 * t) - drift * t * t + sin(t * freq + a) * (t * 15 + 2) + 27 * sin(6 * t) * t,
        17 + t * length + 7 * sin(t * 16 + a) * t,
      ]),
      0.46 + r() * 0.75,
      0.23 + r() * 0.58,
      i % 13 ? blue : copper,
    );
  });
  ink += seq(6, (i) => {
    const x = -115 + i * 44,
      len = 267 + r() * 146,
      phase = r() * 6,
      drift = 110 + r() * 127;
    const edge = (t, v) => [
      x -
        drift * t * t +
        32 * sin(7 * t + phase) * t +
        v * (14 + 14 * sin(30 * t + phase) + 8 * sin(t * 57)) * (1 - t * 0.87),
      22 + t * len + v * 11 * cos(t * 40 + phase),
    ];
    return (
      seq(10, (k) =>
        pen(
          poly(100, (t) => edge(t, k / 4.5 - 1)),
          k % 9 ? 0.53 : 1.35,
          k % 9 ? 0.35 : 0.87,
          k % 9 ? blue : milk,
        ),
      ) + seq(65, (j) => faint('M' + coords(...edge(j / 65, -1)) + 'L' + coords(...edge(j / 65, 1)), 0.55, 0.36))
    );
  });
  ink +=
    path(bell, ground, milk, 2) +
    seq(31, (i) =>
      pen(
        poly(36, (t) => surface((t * PI) / 2, ((i + 1) * PI) / 32)),
        i % 4 === 3 ? 1.4 : 0.8,
        0.47 + (i % 4) * 0.06,
        blue,
      ),
    ) +
    seq(22, (i) =>
      pen(
        poly(60, (t) => surface((PI * ((i + 1) / 23) ** 0.8) / 2, PI * t)),
        0.87,
        0.3 + (0.38 * i) / 22,
      ),
    );
  ink += '<ellipse rx="220" ry="47" cy="21" cx="4" stroke="' + milk + '" stroke-width="1.8" fill="url(#shade)"/>';
  ink += seq(180, (i) => {
    const t = (tau * i) / 180;
    return pen(
      `M${coords(4 + 219 * cos(t), 21 + 46 * sin(t))}q${coords(cos(t) * 11, 14 + sin(t) * 12)} ${coords(4 + 7 * sin(i * 0.7), 16 + 11 * sin(i * 0.6))}`,
      0.8,
      0.38 + r() * 0.62,
    );
  });
  return g(
    'translate(1025 343) rotate(12)',
    ink + pin(-216, 21) + pin(224, 21) + pin(4, -207) + plus(0, -18, 10, copper),
  );
}
function totality(r) {
  let ink = orbit(0, 0, 302) + ring(0, 0, 245, 0.36) + ring(0, 0, 231, 0.49);
  ink += seq(1500, (i) => {
    const t = (tau * i) / 1500,
      length = 9 + pow(r(), 2.4) * (56 + 88 * cos(2 * t + 0.6) ** 4 + 35 * sin(t * 16) ** 2);
    return pen(
      'M' +
        coords(...at(0, 0, 164, t)) +
        'Q' +
        coords(...at(0, 0, 165 + length * 0.55, t)) +
        ' ' +
        coords(...at(0, 0, 164 + length, t + 0.063 * sin(t * 9) + 0.023 * r())),
      0.48 + r() * 0.66,
      0.13 + r() * 0.65,
      i % 9 ? blue : copper,
    );
  });
  ink += seq(38, (i) => {
    const a = (i * tau) / 38 + r() * 0.13;
    return pen(
      'M' +
        coords(...at(0, 0, 161, a)) +
        'Q' +
        coords(...at(0, 0, 228 + r() * 65, a + 0.18)) +
        ' ' +
        coords(...at(0, 0, 163, a + 0.16)),
      0.64,
      0.44,
      i % 3 ? blue : milk,
    );
  });
  return g(
    'translate(1009 435)',
    ink +
      circle(0, 0, 163, black, milk, 2) +
      ring(0, 0, 169, 0.88, copper, 1.7) +
      seq(220, () => {
        const a = -0.92 + r() * 0.32;
        return circle(...at(0, 0, 164 + r() ** 3 * 10, a), r() * 1.56, milk);
      }) +
      plus(0, 0, 8, dim) +
      pin(...at(0, 0, 302, -0.75)) +
      pin(...at(0, 0, 302, PI - 0.75)),
  );
}
function horizon(r) {
  // A plate with extra paper either side of the shadow. The rim and both
  // images of the far side run out to the same vanishing points.
  const shadow = 158;
  const gradient = (id, stops) =>
    '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="-1040" x2="1040" y1="0" y2="0">' +
    stops.map(([x, color, alpha]) =>
      '<stop offset="' + ((x + 1040) / 2080).toFixed(4) + '" stop-color="' + color + '" stop-opacity="' + alpha + '"/>',
    ).join('') + '</linearGradient>';
  const glint = '#fff4dc', white = '#f6fcff';
  const silver = 'url(#h-silver)', amber = 'url(#h-amber)', frost = 'url(#h-frost)';
  const inks = '<defs>' +
    gradient('h-silver', [
      [-1040,blue,0], [-830,blue,.11], [-460,milk,.49], [-220,white,.92], [-153,glint,1],
      [-90,white,1], [0,milk,.94], [165,milk,.76], [380,blue,.45], [820,blue,.06], [1040,blue,0],
    ]) +
    gradient('h-amber', [
      [-1040,copper,0], [-645,copper,.14], [-300,copper,.69], [-162,glint,1], [-80,copper,.96],
      [30,copper,.75], [194,copper,.46], [630,copper,.04], [1040,copper,0],
    ]) +
    gradient('h-frost', [
      [-1040,blue,0], [-638,blue,.14], [-310,blue,.67], [-150,milk,.96], [50,blue,.74],
      [210,blue,.5], [650,blue,.11], [1040,blue,0],
    ]) + '</defs>';

  // The upper image widens away from the photon ring. The lower image
  // turns back tightly under it. Cubic tangents meet at the crown.
  const far = (u, lower) => {
    const side = lower ? 1 : -1;
    const height = lower ? 164 + 43 * u : 170 + 165 * u;
    const turn = lower ? 163 + u * 39 : 168 + u * 133;
    const fall = lower ? 3 + u * 8 : -4 + u * 49;
    const rise = height - fall;
    const flank = (d) => [
      [1040, 0], [658, fall * .56], [turn * 1.82, fall], [turn * 1.36, fall + rise * .055],
      [turn * 1.13, fall + rise * .0825], [turn * 1.034, fall + rise * .12], [turn * .928, fall + rise * .38],
      [turn * .769, fall + rise * .77], [turn * .43, height], [0, height],
    ].map(([x,y]) => coords(d*x, side*y));
    const left = flank(-1), right = flank(1).reverse();
    return 'M' + left[0] + 'C' + left.slice(1).join(' ') + ' ' + right.slice(1).join(' ');
  };
  // The foreground cuts across the shadow in one stroke. All of its
  // neighbours thin out toward the wings instead of stopping at a chord.
  const front = u => 'M-1040 0C' + [
    [-720, 2 + 16*u], [-370, 4 + 27*u], [-163, 10 + 37*u],
    [-59.5, 13 + 42*u], [83, 9 + 43*u], [205, 6 + 37*u],
    [449, 0 + 25*u], [750, 1 + 12*u], [1040, 0],
  ].map(p => coords(...p)).join(' ');

  // Broken graduations stay outside the disk, with two sight marks
  // locating the tangents. No crosshair or grid pierces the shadow.
  let ink = seq(2, i => {
    const a = i ? .47 : PI + .42, b = i ? PI - .51 : tau - .51, radius = i ? 261 : 306;
    return faint(arc(0,0,radius,a,b),.9,.44) +
      dash(arc(0,0,radius+13,a+.19,b-.19),.42,'2 8') +
      seq(61, j => pen(radial(0,0,radius,radius+(j%10 ? j%5 ? 4 : 8 : 15),a+(b-a)*j/60),
        j%10 ? .8 : 1.1,j%5 ? .39 : .7,j%30 ? blue : copper)) +
      pin(...at(0,0,radius,i ? 2.14 : 5.36),3.2);
  });
  ink += dash('M0 -393V-198M0 200V310',.42) + plus(0,-367,6) +
    dash('M-666 0H-260M238 0H586',.48,'8 6');
  for (const lower of [false,true]) {
    const count = lower ? 21 : 42;
    ink += seq(count, i => {
      const t = (i + .68*r()) / count, u = t**2.4;
      const accent = i % 9 === 1;
      return pen(far(u,lower), accent ? 1.25 : .83,
        (.96 - .79*t) * (lower ? .74 : 1), accent ? amber : i%3 ? frost : silver);
    });
    ink += pen(far(0,lower),lower ? 1.4 : 2.3,.98,silver);
  }
  ink += circle(0,0,shadow,'#000109',silver,1.8) + ring(0,0,shadow+3.2,.87,amber,1.15) +
    ring(0,0,shadow+6,.51,frost,.9) + pen(arc(0,0,shadow+.3,2.55,4.66),2.25,.94,glint);
  // Fine, foreshortened highlights gather on the approaching limb.
  ink += seq(85, () => {
    const a = PI + (r() - .36) * 2.25;
    return pen(arc(0,0,shadow + .5 + 7*r()**2,a,a + .012 + r()*.17),
      .5 + r()*.93,.18+.58*r(),r() < .25 ? copper : glint);
  });

  // A fine copper seam and short irregular strokes give the approaching
  // side more light. This is all static ink, including the fine hatching.
  ink += seq(39,i => {
    const u = ((i + .66*r()) / 39) ** 1.82;
    return pen(front(u), i%9 ? .94 : 1.7, .91 - .64*sqrt(u),i%5===0 ? amber : i%3===0 ? silver : frost);
  });
  ink += pen(front(-.07),1.25,.96,amber) + pen(front(.015),2.6,1,silver) + pen(front(.13),1.2,.88,amber);
  ink += seq(98, i => {
    const t = (i + r()*.5)/98, x = -471 + 560*t;
    const y = 13 + 4*sin(t*2.3), heat = exp(-(((x+156)/126)**2));
    const length = (7+32*heat)*(.45+.55*r());
    return pen('M' + coords(x,y) + 'l' + coords(-length*.65,length),.8,.1+.63*heat,i%4 ? milk : copper);
  });
  return inks + g('translate(1080 450) rotate(-16.3)',ink);
}
function wish(r) {
  let ink = orbit(0, 0, 212) + faint('M0 0Q-177 210-113 640', 3, 0.72) + pen('M7 3Q-166 207-105 630', 1.3);
  const seed = (x, y, t, h, o) => {
    const w = 11 + r() * 21;
    return g(
      'translate(' + coords(x, y) + ')rotate(' + number(t) + ')',
      pen('M0 0V-' + number(h), 1, 0.8) +
        path('M0 6Q-5 0 0-14Q4 0 0 6', copper) +
        seq(15, (i) => {
          const a = (i / 14 - 0.5) * 2.7;
          return pen(
            'M0 -' +
              number(h) +
              'q' +
              coords(w * sin(a) * 0.85, -w * cos(a) * 0.44) +
              ' ' +
              coords(w * sin(a), -w * cos(a)),
            0.69,
            0.55 + r() * 0.44,
          );
        }),
      o,
    );
  };
  ink += seq(162, (i) => {
    const a = r() * tau,
      d = pow(r(), 0.42);
    if (a > 3.55 && a < 4.33 && r() < 0.77) return '';
    return seed(16 * cos(a) * d, 16 * sin(a) * d, (a / PI) * 180 + 90, 155 * d + 8, 0.37 + 0.63 * d);
  });
  ink += seq(12, (i) => seed(-182 - i * 61, 22 - r() * 245, -45 - r() * 54, 30 + r() * 44, 0.78));
  return g(
    'translate(1044 385)rotate(12)',
    ink + circle(0, 0, 14, 'url(#engrave)', milk, 1) + pin(0, -212) + plus(0, 0, 5, copper),
  );
}

// Landscape plates use the full sheet. A few drafting guides run through
// the composition, with silhouettes taking precedence over the sky.
function water(r, y) {
  return (
    faint('M-240 ' + y + 'H1700', 1.2, 0.87) +
    seq(495, (i) => {
      const t = r() ** 1.75,
        x = r() * 1920 - 240;
      return pen(
        'M' + coords(x, y + 8 + t * (909 - y)) + 'h' + number(1 + r() ** 3 * (62 + 85 * t)),
        0.56 + r() * 0.89,
        0.15 + r() * 0.39,
        i % 11 ? blue : milk,
      );
    })
  );
}
function moon(x, y, r) {
  return (
    ring(x, y, r + 8, 0.55) +
    circle(x, y, r, 'url(#engrave)', milk, 1.45) +
    pen(arc(x, y, r * 0.98, 0.62, 3.28), 1, 0.85, copper) +
    faint(`M${x - r - 32} ${y}h${r * 2 + 64}M${x} ${y - r - 36}v${r * 2 + 92}`) +
    pin(x, y - r - 8, 3)
  );
}
function pine(x, y, h, r) {
  const height = y - h,
    tiers = Math.round(5 + h / 17),
    spread = h * (0.115 + r() * 0.08);
  const branches = [];
  const edge = (sign) => {
    const side = [];
    for (let j = 1; j <= tiers; j++) {
      const t = (j + r() * 0.25) / (tiers + 0.8);
      const w = sign * spread * t ** 0.84 * (0.6 + 0.4 * r());
      const top = height + t * h;
      side.push(coords(x + w, top), coords(x + w * 0.58, top - h * 0.009), coords(x + w * 0.32, top - h * 0.024));
      if (h > 66) branches.push('M' + coords(x, top - h * 0.07) + 'L' + coords(x + w * 0.86, top - h * 0.011));
    }
    return side;
  };
  const shape = [coords(x, height), ...edge(-1), coords(x, y - 0.063 * h), ...edge(1).reverse()];
  return (
    path('M' + shape.join('L') + 'Z', black, blue, 0.74, 0.95) +
    faint('M' + coords(x, height - 1) + 'V' + number(y) + branches.join(''), 0.68, 0.57)
  );
}
function lights(r) {
  const curtain = (t) =>
    474 -
    83 * sin(t * 8 + 0.9) -
    119 * sin(t * 4) +
    26 * cos(t * 24) +
    16 * sin(t * 53) +
    106 * exp(-(((t - 0.17) / 0.12) ** 2));
  let ink = seq(610, (i) => {
    const t = i / 609,
      x = -140 + t * 1770,
      y = curtain(t),
      h = 103 + pow(sin(8 * t), 2) * 175 + 62 * r();
    return pen(
      'M' + coords(x + 89 + 85 * sin(t * 5), y - h) + 'Q' + coords(x + 32, y - h * 0.35) + ' ' + coords(x, y),
      i % 6 ? 0.83 : 1.6,
      0.51 + 0.45 * r(),
      'url(#ice)',
    );
  });
  ink += seq(15, (j) =>
    faint(
      poly(190, (t) => [-140 + t * 1770, curtain(t) - j * 1.6]),
      0.7,
      0.17 + j * 0.019,
    ),
  );
  ink += dash('M115 577H1314M896 98V650') + ring(896, 400, 256, 0.22) + pin(896, 144);
  const peaks = [
    [-180, 590],
    [85, 434],
    [186, 522],
    [357, 405],
    [449, 501],
    [569, 466],
    [658, 516],
    [859, 347],
    [920, 402],
    [1026, 257],
    [1213, 451],
    [1308, 391],
    [1620, 582],
  ];
  let ridge = '';
  for (let i = 1; i < peaks.length; i++) {
    const [x, y] = peaks[i - 1],
      [to, end] = peaks[i];
    ridge += poly(44, (t) => [
      x + (to - x) * t,
      y + (end - y) * t + sin(t * PI) * (12 * sin(t * 15) + r() * 11),
    ]).replace('M', i === 1 ? 'M' : 'L');
  }
  ink += path(ridge + 'L1620 726H-180Z', ground, blue, 1.48);
  for (let i = 1; i < peaks.length; i++) {
    const [x, y] = peaks[i - 1],
      [to, end] = peaks[i];
    ink += seq(35, (j) => {
      const k = j / 35,
        first = x + (to - x) * k,
        top = y + (end - y) * k + 4 + r() * 28,
        d = 20 + (644 - top) * r();
      return pen(
        poly(8, (t) => [first + t * d * (end > y ? 0.69 : -0.42) + t * r() * 19, top + d * t * 0.68]),
        0.72,
        0.21 + r() * 0.44,
        end > y ? milk : blue,
      );
    });
  }
  ink +=
    seq(135, (i) => {
      const x = i * 13 - 130;
      return pine(x, 715, 42 + r() ** 2 * (65 + 129 * (0.5 + 0.5 * cos(x / 204))), r);
    }) + water(r, 716);
  return ink + pin(1026, 257) + pen('M1026 257 920 402 859 347', 0.85, 0.83, copper);
}
function passage(r) {
  let ink = moon(1054, 326, 116) + dash('M425 304H1343') + faint('M200 649H1380');
  // Place each stand on the same contour that occludes the ridge behind it.
  const hill = (crest, trees, scale) => {
    const contour = (j) =>
      poly(140, (t) => [-210 + 1850 * t, crest(t) + j * (4.4 + 0.75 * sin(11 * t + j * 0.03))]);
    return (
      path(contour(0) + 'V940H-210Z', ground, blue, 1.18) +
      seq(58, (j) => pen(contour(j + 1), 0.84, 0.19 + r() * 0.37, j % 11 ? blue : milk)) +
      seq(trees, (i) => {
        const t = (i + r() * 0.9) / trees;
        const height = (11 + r() ** 2 * 72) * scale * (0.26 + 0.74 * sin(13 * t) ** 2);
        return pine(-210 + t * 1850, crest(t) + 1, height, r);
      })
    );
  };
  ink += hill((t) => 646 + 46 * sin(8 * t) + 29 * sin(20 * t), 83, 0.58);
  ink += hill((t) => 749 + 47 * sin(7 * t + 3.8) + 20 * cos(t * 13) + 5 * sin(27 * t), 116, 1.17);
  const bird = (x, y, w, a, b) =>
    g(
      'translate(' + coords(x, y) + ')rotate(' + a + ')scale(' + w + ')',
      path(
        `M-52 ${b} Q-20 ${b - 9} 0 0 Q23 ${b - 10} 53 ${b + 5} Q21 ${b - 1} 2 5L-2 6 Q-20 ${b} -52 ${b}Z`,
        milk,
      ) +
        pen('M-2 1Q-6 -3-13-2M-1 4l12 2', 2) +
        faint('M-47 ' + (b + 5) + 'Q-29 ' + (b - 2) + '-12 -5', 1),
    );
  const flock = [
    [176, 510, 0.51, -15, 9],
    [259, 418, 0.72, -5, -20],
    [368, 362, 0.55, 14, -28],
    [430, 310, 1, -13, -14],
    [540, 264, 0.86, 12, 14],
    [676, 204, 0.76, 5, -20],
    [769, 179, 0.62, -9, -25],
    [884, 185, 0.94, 5, -18],
    [928, 245, 0.47, 8, 12],
    [1008, 287, 0.74, -10, -19],
    [1108, 357, 0.77, 12, -25],
    [1190, 399, 0.59, 3, 13],
    [1244, 462, 0.48, 18, -22],
  ];
  return (
    ink +
    dash('M152 531Q737 -156 1270 486', 0.34) +
    flock.map((args) => bird(...args)).join('') +
    plus(769, 144, 6, copper)
  );
}
function willow(r) {
  let ink = moon(337, 321, 60) + water(r, 698) + dash('M1173 123V706M697 262H1450') + ring(1121, 407, 274, 0.26);
  const tree = () => {
    let branches = '',
      leaves = '';
    const trunk = (t, u) => [
      1115 - 36 * t + 24 * sin(8 * t) + u * (4 + 16 * (1 - t) ** 2 + 27 * exp(-t * 23)),
      699 - t * 456,
    ];
    for (let i = 0; i < 31; i++) {
      const u = i / 15 - 1,
        phase = r() * tau;
      branches += pen(
        poly(75, (t) => trunk(t, u + 0.09 * sin(32 * t + phase))),
        i % 5 === 0 ? 1.48 : 0.8,
        0.22 + r() * 0.54,
        i % 3 ? milk : blue,
      );
    }
    const limb = (x, y, a, len, depth) => {
      const tx = x + cos(a) * len,
        ty = Math.max(95, y + sin(a) * len);
      branches += pen(
        'M' + coords(x, y) + 'Q' + coords((tx + x) * 0.5, (y + ty) * 0.5 - 13) + ' ' + coords(tx, ty),
        0.56 + depth * depth * 0.24,
        0.63 + r() * 0.32,
        depth > 2 ? milk : blue,
      );
      if (depth > 0) {
        for (const sign of [-1, 1])
          limb(tx, ty, a + sign * (0.11 + r() * 0.52), len * (0.63 + 0.18 * r()), depth - 1);
      } else {
        for (let j = 0; j < 3; j++) {
          const dx = (tx < 1080 ? -1 : 1) * (9 + r() * 52),
            h = Math.min(676 - ty, 74 + r() ** 1.55 * 238),
            tilt = 14 + r() * 37;
          const pt = (t) => [
            tx + dx * (1 - (1 - t) ** 5) - tilt * t ** 1.66 + 6 * sin(t * 5),
            ty - 23 * sin(PI * t) + t * h,
          ];
          leaves += pen(poly(17, pt), j ? 0.88 : 1.18, 0.31 + r() * 0.51, j ? blue : milk);
          leaves += seq(10, (k) => {
            const [u, v] = pt((k + r()) / 10);
            return pen(
              'M' + coords(u, v) + 'q' + coords(k % 2 ? 3 : -4, 4) + ' ' + coords(k % 2 ? 2 : -6, 5 + r() * 11),
              1.06,
              0.44 + r() * 0.41,
              k % 4 ? milk : blue,
            );
          });
        }
      }
    };
    for (const [a, len, y] of [
      [-2.95, 139, 418],
      [-2.7, 144, 346],
      [-2.14, 96, 320],
      [-1.6, 77, 298],
      [-0.9, 92, 331],
      [-0.25, 131, 356],
      [0.02, 113, 419],
    ])
      limb(trunk((699 - y) / 456, 0)[0], y, a, len, 4);
    return branches + leaves;
  };
  ink +=
    g('translate(1115 699) scale(.89 .91) translate(-1115 -699)', tree()) +
    seq(22, (i) =>
      pen(
        'M' + coords(1131, 641 + i * 2) + ' Q' + coords(1111, 681 + i * 0.7) + ' ' + coords(986 + r() * 237, 699),
        0.97,
        0.54,
      ),
    ) +
    seq(
      17,
      (i) =>
        `<ellipse cx="1104" cy="${704 + i * 4.7}" rx="${65 + i * 19}" ry="${3 + i * 1.6}" stroke="${i % 6 ? blue : copper}" stroke-opacity="${0.65 - i * 0.028}" stroke-dasharray="63 18 93 13 37 42"/>`,
    );
  return ink + pin(1121, 133) + pin(1074, 443);
}
function shore(r) {
  const wave = (t, v) => {
    const x = -185 + t * 1840;
    const depth = exp(-(abs((x - 1035) / 490) ** 2.45));
    const lip = exp(-(((v - 0.49) / 0.23) ** 2));
    return [
      x + depth * 65 * sin(v * 4),
      622 +
        v * 124 -
        depth * (281 * lip + v * 89 - 150 * ((v - 0.49) / 0.51) ** 3) +
        22 * sin(t * 7 + v * 2) +
        4 * cos(t * 23 + v * 5),
    ];
  };
  let ink =
    water(r, 694) +
    faint('M-100 472H1580', 0.89, 0.5) +
    ring(1086, 471, 150, 0.38) +
    plus(1086, 471, 10, copper) +
    dash('M1086 239V720M240 604H1290');
  ink += seq(79, (i) =>
    pen(
      poly(155, (t) => wave(t, 0.49 + i / 153)),
      i % 9 ? 0.94 : 1.7,
      0.23 + r() * 0.49,
      blue,
    ),
  );
  ink += seq(136, (i) =>
    faint(
      poly(38, (v) => wave((i + 1) / 135, 0.49 + v * 0.51)),
      0.71,
      0.48,
    ),
  );
  ink += seq(25, (i) =>
    pen(
      poly(270, (t) => {
        const [x, y] = wave(t, 0.49);
        const d = i / 24;
        const curl = sin(17 * t) ** 2 * 51 + 20 * sin(68 * t) + 9 * sin(133 * t) + 5 * sin(239 * t);
        return [x + 24 * sin(6 * t) * d, y + 5 * sin(37 * t + i * 0.3) + d * d * (46 + curl)];
      }),
      i % 5 ? 0.92 : 1.5,
      0.46 + r() * 0.46,
    ),
  );
  ink += seq(1950, (i) => {
    const t = 0.15 + r() * 0.81,
      [x, y] = wave(t, 0.49);
    return circle(
      number(x),
      number(y - 48 * r() ** 4 + 12 * r()),
      number(0.3 + r() * 0.99),
      i % 17 ? milk : copper,
      'none',
      0,
      number(0.26 + r() * 0.69),
    );
  });
  ink += seq(18, (i) =>
    pen(
      poly(115, (t) => [-140 + t * 1750, 772 + 30 * sin(t * 11) + 13 * sin(23 * t) + 5 * sin(t * 55) + i * 2.5]),
      0.8,
      0.48,
    ),
  );
  return ink + pin(1086, 321);
}
const plates = {
  signature,
  'moon-jelly': jelly,
  totality,
  'event-horizon': horizon,
  wish,
  passage,
  willow,
  shorebreak: shore,
  'northern-lights': lights,
};
const drawings = new Map();
export function sheet(name) {
  if (!scenes.includes(name)) throw Error('Unknown scene');
  if (!drawings.has(name)) {
    const r = random(24076 + scenes.indexOf(name) * 73);
    const body = plates[name](r);
    const full = ['shorebreak', 'northern-lights', 'passage', 'willow'].includes(name);
    const width = name === 'event-horizon' ? 2160 : 1440;
    const sky = name === 'event-horizon' ? 1080 : full ? 720 : 990;
    drawings.set(
      name,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 900" fill="none" stroke-linejoin="round" stroke-linecap="round" fill-rule="evenodd" preserveAspectRatio="xMidYMid meet">
    <defs>${defs}</defs><ellipse cx="${sky}" cy="415" rx="800" ry="570" fill="url(#sky)"/>
    ${body}</svg>`,
    );
  }
  return drawings.get(name);
}
