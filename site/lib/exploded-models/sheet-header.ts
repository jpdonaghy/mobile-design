import { none, v, type Bit, type Model, type Piece, type Solo } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: the cross of Close, and a share arrow for the second action. */
const CROSS = 'M6 6l12 12M18 6L6 18';
const SHARE = 'M12 15V4M8 8l4-4 4 4M6 12v7h12v-7';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The top of a sheet with every slot filled, as the spec's numbers have it at the comfortable
    density across the specimen's 420: a small label with a compact badge beside it, the title,
    the subtitle with a worded status, a second action and Close. The
    header has no surface of its own. The states are Close's: pressed, focused and unavailable. */
const sheetHeader: Model = {
  id: 'sheet-header',
  name: 'Sheet header',
  names: [
    { id: 'kicker', label: 'Kicker' },
    { id: 'kicker-accessory', label: 'Accessory', side: 'end' },
    { id: 'title', label: 'Title' },
    { id: 'action', label: 'Action', side: 'end' },
    { id: 'close', label: 'Close', side: 'end' },
    { id: 'subtitle', label: 'Subtitle' },
    { id: 'status-badge', label: 'Status badge', side: 'end' },
    { id: 'kicker-row', label: 'Kicker row' },
    { id: 'supporting-row', label: 'Supporting row' },
    { id: 'identity', label: 'Identity' },
  ],
  gap: 36,
  shade: 0.25,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'disabled', label: 'Disabled' },
  ],
  build(env, state) {
    const pressed = state === 'pressed';
    const focused = state === 'focused';
    const disabled = state === 'disabled';

    const s1 = 4;
    const s2 = 8;
    const s3 = 12;
    const W = 420;
    const tap = 48;
    const circle = 36;
    const lift = (tap - circle) / 2;

    // Across: the text column takes what is left of 420 after the action, 4, Close and the 8.
    const closeX = W - tap;
    const actionX = closeX - s1 - tap;
    const identW = actionX - s2;

    // Down: the small label on its 20 line, 4, the title on 28, 4, the supporting row on 24.
    const kickerH = 20;
    const titleH = 28;
    const suppH = 24;
    const titleY = kickerH + s1;
    const suppY = titleY + titleH + s1;
    const H = suppY + suppH;

    // The small badge: 12 text on 12, 3 above and below, 8 each side; the status one has its dot
    // (6) and 5 before the words.
    const badgeH = 18;
    const padX = s2;
    const kickerText = 'Step 2 of 4';
    const kickerW = env.text(kickerText, 14, 500);
    const accText = 'Draft';
    const accW = padX + env.text(accText, 12, 500) + padX;
    const accX = kickerW + s3;
    const accY = (kickerH - badgeH) / 2;
    const rowW = accX + accW;

    const titleText = 'Delivery address';
    const titleW = env.text(titleText, 24, 700, -0.24);

    const subText = 'Home or office';
    const subW = env.text(subText, 16, 400);
    const stText = 'Pending';
    const dot = 6;
    const dotGap = 5;
    const stW = padX + dot + dotGap + env.text(stText, 12, 500) + padX;
    const stX = subW + s2;
    const stY = suppY + (suppH - badgeH) / 2;
    const suppW = stX + stW;

    const pill = badgeH / 2;

    const ink2 = v('ink-secondary');
    const text = (x: number, y: number, w: number, h: number, value: string, size: number, weight: number, color: string, track?: number): Bit => ({
      x, y, w, h, r: 0,
      paint: { kind: 'text', text: value, size, line: h, weight, color, ...(track ? { track } : {}) },
    });
    const badge = (x: number, y: number, w: number, fill: string, label: string, color: string, withDot: boolean): Bit[] => {
      const lx = x + padX + (withDot ? dot + dotGap : 0);
      const bits: Bit[] = [{ x, y, w, h: badgeH, r: pill, paint: { kind: 'box', fill } }];
      if (withDot) bits.push({ x: x + padX, y: y + (badgeH - dot) / 2, w: dot, h: dot, r: dot / 2, paint: { kind: 'box', fill: color } });
      bits.push(text(lx, y + (badgeH - 12) / 2, w - (lx - x) - padX, 12, label, 12, 500, color));
      return bits;
    };

    // The round ghost button in its 48 tap area, with its 36 circle 6 in from each side. Close
    // takes the states; the action beside it stays as it is.
    const button = (bx: number, d: string, scale: number, fill: Solo, ringPaint: Solo, glyphColor: string, focus: boolean): Bit[] => {
      const cx = bx + lift;
      const cy = 0;
      const k = scale;
      const sz = circle * k;
      const off = (circle - sz) / 2;
      const gl = 18 * k;
      const bits: Bit[] = [{ x: bx, y: -lift, w: tap, h: tap, r: 0, paint: none }];
      bits.push({ x: cx + off, y: cy + off, w: sz, h: sz, r: sz / 2, paint: fill.kind === 'box' && ringPaint.kind === 'box' ? { kind: 'box', fill: fill.fill, ring: ringPaint.ring } : ringPaint });
      bits.push({ x: cx + circle / 2 - gl / 2, y: cy + circle / 2 - gl / 2, w: gl, h: gl, r: 0, paint: { kind: 'icon', d, view: 24, stroke: 2, color: glyphColor } });
      if (focus) bits.push({ x: cx - 4, y: cy - 4, w: circle + 8, h: circle + 8, r: (circle + 8) / 2, paint: { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } });
      return bits;
    };
    const line = (color: string): Solo => ({ kind: 'box', ring: { w: 1, color } });
    const closeBits = button(
      closeX,
      CROSS,
      pressed ? 0.97 : 1,
      pressed ? { kind: 'box', fill: share('ink-primary', 6) } : disabled ? { kind: 'box', fill: v('surfaces-surface2') } : { kind: 'box' },
      disabled
        ? { kind: 'box', fill: v('surfaces-surface2'), ring: { w: 1, color: v('hairlines-line') } }
        : { kind: 'box', fill: pressed ? share('ink-primary', 6) : undefined, ring: { w: 1, color: v('hairlines-line-strong') } },
      disabled ? v('ink-quaternary') : v('ink-primary'),
      focused,
    );
    const actionBits = button(actionX, SHARE, 1, { kind: 'box' }, line(v('hairlines-line-strong')), v('ink-primary'), false);

    const base = { r: 0, context: [] as string[] };
    const at = {
      identity: 0,
      supporting: 0.6,
      sub: 1.2,
      status: 1.2,
      kickerRow: 1,
      title: 1.8,
      btn: 1.5,
      action: 1.9,
      kicker: 2.4,
      accessory: 2.4,
    };

    const pieces: Piece[] = [
      {
        ...base,
        id: 'identity',
        label: 'Identity',
        side: 'start',
        level: at.identity,
        x: 0, y: 0, w: identW, h: H,
        paint: none,
        context: ['kicker', 'title', 'subtitle'],
        frame: { x: -32, y: -16, w: identW + 32 + 36, h: H + 32 },
        dims: [
          { kind: 'h', id: 'identity.gap', label: 'Gap to action', token: 's2', x1: identW, x2: actionX, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'identity.below', label: 'Gap under label', token: 's1', y1: kickerH, y2: titleY, xa: identW, xb: identW, edge: identW, side: 'end' },
          { kind: 'v', id: 'identity.above', label: 'Gap over support', token: 's1', y1: titleY + titleH, y2: suppY, xa: identW, xb: identW, edge: identW, side: 'end', level: 1 },
        ],
      },
      {
        ...base,
        id: 'kicker-row',
        label: 'Kicker row',
        side: 'start',
        level: at.kickerRow,
        x: 0, y: 0, w: rowW, h: kickerH,
        paint: none,
        context: ['kicker', 'kicker-accessory'],
        frame: { x: -14, y: -14, w: rowW + 28, h: kickerH + s1 + 28 },
        dims: [
          { kind: 'v', id: 'kicker-row.height', label: 'Height', token: 'kicker 14/20', y1: 0, y2: kickerH, xa: identW, xb: identW, edge: identW, side: 'end' },
          { kind: 'h', id: 'kicker-row.gap', label: 'Gap between', token: 's3', x1: kickerW, x2: accX, ya: kickerH, yb: kickerH, edge: kickerH, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'kicker',
        label: 'Kicker',
        side: 'start',
        level: at.kicker,
        x: 0, y: 0, w: kickerW, h: kickerH,
        paint: text(0, 0, kickerW, kickerH, kickerText, 14, 500, ink2).paint,
        context: ['kicker-row'],
        frame: { x: -14, y: -14, w: rowW + 28, h: kickerH + 28 },
        dims: [
          { kind: 'v', id: 'kicker.line', label: 'Line height', token: 'kicker 14/20', y1: 0, y2: kickerH, xa: identW, xb: identW, edge: identW, side: 'end' },
          { kind: 'h', id: 'kicker.gap', label: 'Gap to accessory', token: 's3', x1: kickerW, x2: accX, ya: kickerH, yb: kickerH, edge: kickerH, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'kicker-accessory',
        label: 'Accessory',
        side: 'end',
        level: at.accessory,
        x: accX, y: accY, w: accW, h: badgeH,
        r: pill,
        paint: { kind: 'group', bits: badge(accX, accY, accW, v('info-soft'), accText, v('info-color'), false) },
        context: ['kicker-row', 'kicker'],
        frame: { x: -14, y: -14, w: rowW + 28, h: kickerH + 28 },
        dims: [
          { kind: 'v', id: 'kicker-accessory.height', label: 'Height', y1: accY, y2: accY + badgeH, xa: accX + accW, xb: accX + accW, edge: accX + accW, side: 'end' },
          { kind: 'h', id: 'kicker-accessory.gap', label: 'Gap to label', token: 's3', x1: kickerW, x2: accX, ya: kickerH, yb: accY + badgeH, edge: kickerH, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'title',
        label: 'Title',
        side: 'start',
        level: at.title,
        x: 0, y: titleY, w: titleW, h: titleH,
        paint: text(0, titleY, titleW, titleH, titleText, 24, 700, v('ink-primary'), -0.24).paint,
        context: [],
        frame: { x: -14, y: titleY - 14, w: titleW + 28, h: titleH + 28 },
        dims: [
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'sheetTitle 24/28', y1: titleY, y2: titleY + titleH, xa: identW, xb: identW, edge: identW, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'supporting-row',
        label: 'Supporting row',
        side: 'start',
        level: at.supporting,
        x: 0, y: suppY, w: suppW, h: suppH,
        paint: none,
        context: ['subtitle', 'status-badge'],
        frame: { x: -14, y: suppY - 14, w: suppW + 28, h: suppH + 28 },
        dims: [
          { kind: 'v', id: 'supporting-row.height', label: 'Height', token: 'body 16/24', y1: suppY, y2: suppY + suppH, xa: identW, xb: identW, edge: identW, side: 'end' },
          { kind: 'h', id: 'supporting-row.gap', label: 'Gap between', token: 's2', x1: subW, x2: stX, ya: suppY + suppH, yb: suppY + suppH, edge: suppY + suppH, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'subtitle',
        label: 'Subtitle',
        side: 'start',
        level: at.sub,
        x: 0, y: suppY, w: subW, h: suppH,
        paint: text(0, suppY, subW, suppH, subText, 16, 400, ink2).paint,
        context: ['supporting-row'],
        frame: { x: -14, y: suppY - 14, w: suppW + 28, h: suppH + 28 },
        dims: [
          { kind: 'v', id: 'subtitle.line', label: 'Line height', token: 'body 16/24', y1: suppY, y2: suppY + suppH, xa: identW, xb: identW, edge: identW, side: 'end' },
          { kind: 'h', id: 'subtitle.gap', label: 'Gap to status', token: 's2', x1: subW, x2: stX, ya: suppY + suppH, yb: suppY + suppH, edge: suppY + suppH, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'status-badge',
        label: 'Status badge',
        side: 'end',
        level: at.status,
        x: stX, y: stY, w: stW, h: badgeH,
        r: pill,
        paint: { kind: 'group', bits: badge(stX, stY, stW, v('neutral-soft'), stText, ink2, true) },
        context: [],
        frame: { x: stX - 60, y: suppY - 14, w: stW + 60 + 28, h: suppH + 28 },
        dims: [
          { kind: 'v', id: 'status-badge.height', label: 'Height', y1: stY, y2: stY + badgeH, xa: stX + stW, xb: stX + stW, edge: stX + stW, side: 'end' },
          { kind: 'r', id: 'status-badge.corner', label: 'Corner', token: 'radius.pill', x: stX, y: stY, r: pill },
          { kind: 'h', id: 'status-badge.dot', label: 'Dot', token: 'badgeDot', x1: stX + padX, x2: stX + padX + dot, ya: stY + badgeH / 2 + dot / 2, yb: stY + badgeH / 2 + dot / 2, edge: stY + badgeH, side: 'below' },
          { kind: 'h', id: 'status-badge.gap', label: 'Gap to subtitle', token: 's2', x1: subW, x2: stX, ya: suppY + suppH, yb: suppY + suppH, edge: suppY + suppH, side: 'below', level: 1 },
        ],
      },
      {
        ...base,
        id: 'action',
        label: 'Action',
        side: 'end',
        level: at.action,
        x: actionX, y: -lift, w: tap, h: tap,
        paint: { kind: 'group', bits: actionBits },
        context: ['close'],
        frame: { x: actionX - 14, y: -lift - 14, w: tap * 2 + s1 + 28, h: tap + 28 },
        dims: [
          { kind: 'h', id: 'action.tap', label: 'Tap area', token: 'touchTarget', x1: actionX, x2: actionX + tap, ya: -lift, yb: -lift, edge: -lift, side: 'above' },
          { kind: 'v', id: 'action.circle', label: 'Circle', y1: 0, y2: circle, xa: actionX, xb: actionX, edge: actionX, side: 'start' },
          { kind: 'h', id: 'action.gap', label: 'Gap to text', token: 's2', x1: identW, x2: actionX, ya: circle, yb: circle, edge: circle + lift, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'close',
        label: 'Close',
        side: 'end',
        level: at.btn,
        x: closeX, y: -lift, w: tap, h: tap,
        paint: { kind: 'group', bits: closeBits },
        context: ['action'],
        frame: { x: closeX - 34, y: -lift - 14, w: tap + 34 + 28, h: tap + 28 },
        dims: [
          { kind: 'h', id: 'close.tap', label: 'Tap area', token: 'touchTarget', x1: closeX, x2: closeX + tap, ya: -lift, yb: -lift, edge: -lift, side: 'above' },
          { kind: 'v', id: 'close.circle', label: 'Circle', y1: 0, y2: circle, xa: closeX + tap - lift, xb: closeX + tap - lift, edge: closeX + tap, side: 'end' },
          { kind: 'h', id: 'close.gap', label: 'Gap to action', token: 's1', x1: actionX + tap, x2: closeX, ya: circle + lift, yb: circle + lift, edge: circle + lift, side: 'below' },
          { kind: 'in', id: 'close.border', label: 'Border', x1: closeX + lift, x2: closeX + lift + 1, y: circle / 2 + 8 },
        ],
      },
    ];
    return pieces;
  },
};

export default sheetHeader;
