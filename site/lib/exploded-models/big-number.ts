import { none, v, type Bit, type Dim, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The glyphs. The trend line on a 20 grid, its 20 x 10 box in the middle rows: five points,
    half a stroke in from each edge, rising 2,3,2,4,5 or falling 5,4,5,3,2. The plus on a 24 grid. */
const RISE = 'M0.75 14.25L5.375 11.417L10 14.25L14.625 8.583L19.25 5.75';
const FALL = 'M0.75 5.75L5.375 8.583L10 5.75L14.625 11.417L19.25 14.25';
const PLUS = 'M12 6v12M6 12h12';

/** The pay as the page's "Money" variant shows it, and the pay day after it, when it went down. */
const PAYS = {
  up: { whole: '3,737', cents: '.00', delta: '$184.25 more than last pay', pct: '+5.2%', trail: 'May 12 deposit', good: true },
  down: { whole: '3,604', cents: '.80', delta: '$316.45 less than last pay', pct: '−8.1%', trail: 'June 9 deposit', good: false },
};

/** The headline number at a phone's content width, as the "Money" variant above shows it: a label,
    the amount in three pieces, the trend line and the change, the percent with its label, and a
    note. The states are the same number changing: the next pay day, when it went down; the percent
    moved up into a chip beside the label; the amount hidden behind X's. A sign can only stand
    before a signed change, so that state is the "Money change" variant. The number has no surface
    of its own: it stands on its route's. */
const bigNumber: Model = {
  id: 'big-number',
  name: 'Big number',
  names: [
    { id: 'kicker', label: 'Label' },
    { id: 'percent-pill', label: 'Percent chip', side: 'end' },
    { id: 'figure', label: 'Figure' },
    { id: 'decimals', label: 'Cents', side: 'end' },
    { id: 'symbol', label: 'Symbol' },
    { id: 'sign', label: 'Sign' },
    { id: 'percent', label: 'Percent', side: 'end' },
    { id: 'eyebrow', label: 'Percent label', side: 'end' },
    { id: 'delta', label: 'Change', side: 'end' },
    { id: 'sparkline', label: 'Trend line' },
    { id: 'trail-line', label: 'Note' },
  ],
  gap: 40,
  shade: 0.25,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'down', label: 'Down' },
    { id: 'chip', label: 'Chip' },
    { id: 'signed', label: 'Signed' },
    { id: 'hidden', label: 'Hidden' },
  ],
  build(env, state) {
    const chip = state === 'chip';
    const signed = state === 'signed';
    const hidden = state === 'hidden';
    const pay = state === 'down' ? PAYS.down : PAYS.up;
    // The change line is left out for a signed change (the variant has none) and while hidden.
    const line = !signed && !hidden;
    const inline = line && !chip;

    /** A run of figures set tabular: every digit is as wide as the face's tabular figure. The
        measure has no tabular setting, so a digit is measured as a 4, the one whose own width is
        the tabular width in the face. */
    const tab = (text: string, size: number, weight: number, track?: number) => env.text(text.replace(/[0-9]/g, '4'), size, weight, track);
    const text = (value: string, size: number, lineH: number, weight: number, color: string, extra: Partial<Extract<Solo, { kind: 'text' }>> = {}): Solo => ({
      kind: 'text',
      text: value,
      size,
      line: lineH,
      weight,
      color,
      ...extra,
    });

    const W = 342;
    const ink = v('ink-primary');
    const quiet = v('ink-secondary');
    const good = v('positive-color');
    const bad = v('negative-color');
    const changeInk = pay.good ? good : bad;

    // The label row: the label alone, 20; with the chip, the chip's height, the label centred in it.
    const kickerText = signed ? 'Saved this month' : 'Take-home pay';
    const kTextW = env.text(kickerText, 14, 500);
    const pillLine = (16 * 16) / 12;
    const pillH = 2 + pillLine + 2;
    const pillTextW = tab(PAYS.up.pct, 16, 400);
    const pillW = 8 + pillTextW + 8;
    const pillX = W - pillW;
    const rowH = chip ? pillH : 20;
    const kY = (rowH - 20) / 2;
    // With the chip the label fills the row up to 12 before it.
    const kSlotW = chip ? pillX - 12 : kTextW;

    // The amount: the sign 7.2 down with 4 after it, the symbol 4 down and 2 before the figure,
    // the cents 2 down. Top aligned on the figure's 44 line.
    const heroY = rowH + 8;
    // Where there is no sign its outline stands where it would, 4 before the symbol.
    const signW = 18;
    const symX = signed ? signW + 4 : 0;
    const signX = symX - 4 - signW;
    const signY = heroY + 7.2;
    const symY = heroY + 4;
    const symW = env.text('$', 20, 500);
    const whole = signed ? '248' : hidden ? 'X,XXX' : pay.whole;
    const cents = signed ? '.60' : hidden ? '.XX' : pay.cents;
    const figX = symX + symW + 2;
    // The figures count to each new amount, so their digits are tabular; X's are no digits.
    const figW = hidden ? env.text(whole, 40, 700, -0.8) : tab(whole, 40, 700, -0.8);
    const decX = figX + figW;
    const decY = heroY + 2;
    const decW = hidden ? env.text(cents, 20, 500) : tab(cents, 20, 500);
    const heroB = heroY + 44;
    const figInk = signed ? good : ink;
    const unitInk = signed ? good : quiet;

    // The change line, 8 under: the trend line and the change, 12, then the percent's label, 6,
    // and the percent, all centred on the line, which is the label's 20 high, or the change's 18
    // when the percent is in the chip. Where it is left out its pieces' outlines stand where they
    // would, and the note moves up under them.
    const lineY = heroB + 8;
    const runH = chip ? 18 : 20;
    const dY = lineY + (runH - 18) / 2;
    const spY = dY + 4;
    const dX = 26;
    const dW = env.text(pay.delta, 12, 400);
    const eX = dX + dW + 12;
    const eY = lineY;
    const eW = env.text('vs last pay', 14, 500);
    const pX = eX + eW + 6;
    const pY = eY + 2;
    // The percent at 500, as this spec writes it; its own spec and the widget set it at 400.
    const pW = tab(pay.pct, 12, 500);
    const lineB = lineY + runH;

    // The note, 8 under the change line, or under the amount when there is none.
    const trailText = signed ? 'Since June 1' : pay.trail;
    const tY = (line ? lineB : heroB) + 8;
    const tW = env.text(trailText, 14, 400);
    const H = tY + 20;

    // How far forward each piece stands. Every line stands over the line under it, so as the
    // stack opens up and to the right no line passes over the face of the one below; along a
    // line each piece stands a little over the one before it, for the same reason.
    const at = {
      trail: 0.6,
      sparkline: 1.05,
      delta: 1.2,
      eyebrow: 1.4,
      percent: 1.6,
      sign: 2.0,
      symbol: 2.1,
      figure: 2.3,
      decimals: 2.5,
      kicker: 2.95,
      pill: 3.2,
    };

    const top: Rect = { x: -12, y: -16, w: W + 24, h: heroB + 32 };
    const hero: Rect = { x: signX - 20, y: heroY - 20, w: decX + decW - signX + 40, h: 44 + 40 };
    const band: Rect = { x: -16, y: lineY - 30, w: W + 32, h: runH + 60 };


    const kickerBits: Bit[] = [
      ...(chip ? [{ x: 0, y: kY, w: kSlotW, h: 20, r: 0, paint: none } as Bit] : []),
      { x: 0, y: kY, w: kTextW, h: 20, r: 0, paint: text(kickerText, 14, 20, 500, quiet) },
    ];

    const pieces: Piece[] = [
      {
        id: 'kicker',
        label: 'Label',
        side: 'start',
        level: at.kicker,
        x: 0,
        y: kY,
        w: kSlotW,
        h: 20,
        r: 0,
        paint: { kind: 'group', bits: kickerBits },
        context: chip ? ['percent-pill', 'symbol', 'figure', 'decimals'] : signed ? ['sign', 'symbol', 'figure', 'decimals'] : ['symbol', 'figure', 'decimals'],
        // With the chip the row runs the whole width; else the label and the amount under it.
        frame: chip ? top : { x: -24, y: -20, w: Math.max(kTextW, decX + decW) + 48, h: heroB + 40 },
        dims: [
          { kind: 'v', id: 'kicker.line', label: 'Line height', token: 'kicker 14/20', y1: kY, y2: kY + 20, xa: 0, xb: 0, edge: 0, side: 'start' },
          ...(chip
            ? []
            : [{ kind: 'v', id: 'kicker.gap', label: 'Gap below', token: 's2', y1: rowH, y2: heroY, xa: kTextW, xb: kTextW, edge: kTextW, side: 'end' } as Dim]),
        ],
      },
      {
        id: 'percent-pill',
        label: 'Percent chip',
        side: 'end',
        level: at.pill,
        x: pillX,
        y: 0,
        w: pillW,
        h: pillH,
        r: pillH / 2,
        paint: chip
          ? {
              kind: 'group',
              bits: [
                { x: pillX, y: 0, w: pillW, h: pillH, r: pillH / 2, paint: { kind: 'box', fill: v('positive-soft') } },
                { x: pillX + 8, y: 2, w: pillTextW, h: pillLine, r: 0, paint: text(PAYS.up.pct, 16, pillLine, 400, good, { tabular: true }) },
              ],
            }
          : none,
        context: chip ? ['kicker'] : [],
        frame: { x: pillX - 48, y: -36, w: pillW + 48 + 36, h: pillH + 72 },
        dims: [
          { kind: 'h', id: 'percent-pill.pad', label: 'Side padding', token: 's2', x1: pillX, x2: pillX + 8, ya: pillH, yb: 2 + pillLine, edge: pillH, side: 'below' },
          { kind: 'v', id: 'percent-pill.top', label: 'Top padding', y1: 0, y2: 2, xa: pillX + pillW / 2, xb: pillX + 8 + pillTextW, edge: W, side: 'end' },
          ...(chip
            ? [{ kind: 'h', id: 'percent-pill.gap', label: 'Gap', token: 's3', x1: kSlotW, x2: pillX, ya: kY + 20, yb: pillH, edge: pillH, side: 'below', level: 1 } as Dim]
            : []),
        ],
      },
      {
        id: 'sign',
        label: 'Sign',
        side: 'start',
        level: at.sign,
        x: signX,
        y: signY,
        w: signW,
        h: signW,
        r: 0,
        paint: signed ? { kind: 'icon', d: PLUS, view: 24, stroke: 2, color: good } : none,
        context: ['symbol', 'figure', 'decimals'],
        frame: hero,
        dims: [
          { kind: 'h', id: 'sign.size', label: 'Size', token: '45% of figure', x1: signX, x2: signX + signW, ya: signY, yb: signY, edge: heroY, side: 'above' },
          { kind: 'v', id: 'sign.drop', label: 'Drop', token: '18% of figure', y1: heroY, y2: signY, xa: figX, xb: signX, edge: signX, side: 'start' },
          { kind: 'h', id: 'sign.gap', label: 'Gap', token: 's1', x1: signX + signW, x2: symX, ya: signY + signW, yb: symY + 24, edge: heroB, side: 'below' },
        ],
      },
      {
        id: 'symbol',
        label: 'Symbol',
        side: 'start',
        level: at.symbol,
        x: symX,
        y: symY,
        w: symW,
        h: 24,
        r: 0,
        paint: text('$', 20, 24, 500, unitInk),
        context: signed ? ['sign', 'figure', 'decimals'] : ['figure', 'decimals'],
        frame: hero,
        dims: [
          { kind: 'v', id: 'symbol.drop', label: 'Drop', token: '10% of figure', y1: heroY, y2: symY, xa: figX, xb: symX, edge: signX, side: 'start' },
          { kind: 'v', id: 'symbol.line', label: 'Line height', token: 'heroUnit 20/24', y1: symY, y2: symY + 24, xa: symX, xb: symX, edge: signX, side: 'start', level: 1 },
          { kind: 'h', id: 'symbol.gap', label: 'Gap', x1: symX + symW, x2: figX, ya: symY + 24, yb: heroB, edge: heroB, side: 'below' },
        ],
      },
      {
        id: 'figure',
        label: 'Figure',
        side: 'start',
        level: at.figure,
        x: figX,
        y: heroY,
        w: figW,
        h: 44,
        r: 0,
        paint: text(whole, 40, 44, 700, figInk, { track: -0.8, ...(hidden ? {} : { tabular: true }) }),
        context: signed ? ['sign', 'symbol', 'decimals'] : ['symbol', 'decimals'],
        frame: hero,
        dims: [
          { kind: 'v', id: 'figure.line', label: 'Line height', token: 'heroFigure 40/44', y1: heroY, y2: heroB, xa: figX, xb: figX, edge: signX, side: 'start' },
        ],
      },
      {
        id: 'decimals',
        label: 'Cents',
        side: 'end',
        level: at.decimals,
        x: decX,
        y: decY,
        w: decW,
        h: 24,
        r: 0,
        paint: text(cents, 20, 24, 500, unitInk, hidden ? {} : { tabular: true }),
        context: signed ? ['sign', 'symbol', 'figure'] : ['symbol', 'figure'],
        frame: hero,
        dims: [
          { kind: 'v', id: 'decimals.drop', label: 'Drop', token: '5% of figure', y1: heroY, y2: decY, xa: decX, xb: decX + decW, edge: decX + decW, side: 'end' },
          { kind: 'v', id: 'decimals.line', label: 'Line height', token: 'heroUnit 20/24', y1: decY, y2: decY + 24, xa: decX + decW, xb: decX + decW, edge: decX + decW, side: 'end', level: 1 },
        ],
      },
      {
        id: 'sparkline',
        label: 'Trend line',
        side: 'start',
        level: at.sparkline,
        x: 0,
        y: spY,
        w: 20,
        h: 10,
        r: 0,
        paint: line
          ? { kind: 'group', bits: [{ x: 0, y: spY - 5, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: pay.good ? RISE : FALL, view: 20, stroke: 1.5, color: changeInk } }] }
          : none,
        context: line ? ['delta'] : [],
        frame: { x: -16, y: lineY - 26, w: dX + dW + 32, h: runH + 52 },
        dims: [
          { kind: 'h', id: 'sparkline.width', label: 'Width', token: 's5', x1: 0, x2: 20, ya: spY, yb: spY, edge: lineY, side: 'above' },
          { kind: 'v', id: 'sparkline.height', label: 'Height', token: 's2 + 2', y1: spY, y2: spY + 10, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'sparkline.gap', label: 'Gap', token: 's1 + 2', x1: 20, x2: dX, ya: spY + 10, yb: dY + 18, edge: lineY + runH, side: 'below' },
        ],
      },
      {
        id: 'delta',
        label: 'Change',
        side: 'end',
        level: at.delta,
        x: dX,
        y: dY,
        w: dW,
        h: 18,
        r: 0,
        // The line meets it at its foot: the pieces after it on the line stand higher.
        anchor: { x: dX + dW, y: dY + 18 },
        paint: line ? text(pay.delta, 12, 18, 400, changeInk) : none,
        context: line ? ['sparkline'] : [],
        frame: { x: -16, y: lineY - 26, w: dX + dW + 32, h: runH + 52 },
        dims: [
          { kind: 'v', id: 'delta.line', label: 'Line height', token: 'body at 12, 12/18', y1: dY, y2: dY + 18, xa: dX, xb: dX, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'eyebrow',
        label: 'Percent label',
        side: 'end',
        level: at.eyebrow,
        x: eX,
        y: eY,
        w: eW,
        h: 20,
        r: 0,
        paint: inline ? text('vs last pay', 14, 20, 500, quiet) : none,
        context: inline ? ['sparkline', 'delta', 'percent'] : line ? ['sparkline', 'delta'] : [],
        frame: band,
        dims: [
          { kind: 'h', id: 'eyebrow.gap', label: 'Gap', token: 's3', x1: dX + dW, x2: eX, ya: dY + 18, yb: eY + 20, edge: Math.max(dY + 18, eY + 20), side: 'below' },
          { kind: 'v', id: 'eyebrow.line', label: 'Line height', token: 'kicker 14/20', y1: eY, y2: eY + 20, xa: eX + eW, xb: eX + eW, edge: pX + pW, side: 'end' },
        ],
      },
      {
        id: 'percent',
        label: 'Percent',
        side: 'end',
        level: at.percent,
        x: pX,
        y: pY,
        w: pW,
        h: 16,
        r: 0,
        paint: inline ? text(pay.pct, 12, 16, 500, changeInk, { tabular: true }) : none,
        context: inline ? ['eyebrow'] : [],
        frame: { x: eX - 24, y: lineY - 30, w: W + 16 - (eX - 24), h: 20 + 60 },
        dims: [
          { kind: 'h', id: 'percent.gap', label: 'Gap', x1: eX + eW, x2: pX, ya: eY + 20, yb: pY + 16, edge: eY + 20, side: 'below' },
          { kind: 'v', id: 'percent.line', label: 'Line height', token: 'metadata 12/16', y1: pY, y2: pY + 16, xa: pX + pW, xb: pX + pW, edge: pX + pW, side: 'end' },
        ],
      },
      {
        id: 'trail-line',
        label: 'Note',
        side: 'start',
        level: at.trail,
        x: 0,
        y: tY,
        w: tW,
        h: 20,
        r: 0,
        paint: text(trailText, 14, 20, 400, quiet),
        context: line ? (inline ? ['sparkline', 'delta', 'eyebrow', 'percent'] : ['sparkline', 'delta']) : signed ? ['sign', 'symbol', 'figure', 'decimals'] : ['symbol', 'figure', 'decimals'],
        frame: line ? { x: -16, y: lineY - 16, w: W + 32, h: H - lineY + 32 } : { x: -16, y: heroY - 16, w: W + 32, h: H - heroY + 32 },
        dims: [
          { kind: 'v', id: 'trail-line.line', label: 'Line height', token: 'note 14/20', y1: tY, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
          inline
            ? { kind: 'v', id: 'trail-line.gap', label: 'Gap above', token: 's2', y1: lineB, y2: tY, xa: eX, xb: tW, edge: eX, side: 'end' }
            : line
              ? { kind: 'v', id: 'trail-line.gap', label: 'Gap above', token: 's2', y1: lineB, y2: tY, xa: dX + dW, xb: tW, edge: Math.max(tW, dX + dW), side: 'end' }
              : { kind: 'v', id: 'trail-line.gap', label: 'Gap above', token: 's2', y1: heroB, y2: tY, xa: figX + figW, xb: tW, edge: Math.max(tW, figX + figW), side: 'end' },
        ],
      },
    ];
    return pieces;
  },
};

export default bigNumber;
