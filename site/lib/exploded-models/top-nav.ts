import { none, v, type Bit, type Dim, type Model, type Paint, type Piece, type Rect } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: a magnifier, a circle with a tick, and two sparkles. */
const SEARCH = 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13ZM15.3 15.3 20 20';
const TODO = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM8 12.3l2.8 2.8 5.4-5.5';
const ASSIST =
  'M10 6c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7ZM18 3c.3 1.6 1.4 2.7 3 3-1.6.3-2.7 1.4-3 3-.3-1.6-1.4-2.7-3-3 1.6-.3 2.7-1.4 3-3Z';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The bar at a phone's width with every built-in tool and the dot on To-do, as the "with badge"
    variant above shows it: the spec's numbers at the comfortable density. "JD" falls on the berry
    hue. It stands under a phone's status bar, so the safe area has a height to show: 24, a
    sample, as the device gives it. A state presses a tool, presses the account, or takes the
    inset away, as the variants above have it, and everything below the safe area moves up. */
const topNav: Model = {
  id: 'top-nav',
  name: 'Top nav',
  names: [
    { id: 'press-layer', label: 'Press feedback', side: 'end' },
    { id: 'badge', label: 'Badge', side: 'end' },
    { id: 'assistant-tool', label: 'Assistant', side: 'end' },
    { id: 'title', label: 'Title' },
    { id: 'account-target', label: 'Account' },
    { id: 'todo-tool', label: 'To-do', side: 'end' },
    { id: 'search-tool', label: 'Search', side: 'end' },
    { id: 'content-row', label: 'Row' },
    { id: 'safe-area-spacer', label: 'Safe area' },
    { id: 'surface', label: 'Surface' },
  ],
  gap: 40,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'account', label: 'Account pressed' },
    { id: 'flat', label: 'No inset' },
  ],
  build(env, state) {
    const pressed = state === 'pressed';
    const account = state === 'account';
    // Under a phone's status bar the bar is given its top inset: 24 here, as a sample.
    const inset = state === 'flat' ? 0 : 24;

    // Down: the inset, then 5 of breathing, the 56 row, and 5 more. The targets are centred in
    // the row; the hairline is the band's last px.
    const W = 390;
    const rowH = 56;
    const breathing = 10;
    const H = inset + rowH + breathing;
    const rowY = inset + breathing / 2;
    const target = 48;
    const tY = rowY + (rowH - target) / 2;

    // Across: 14 in, the account target, 4 more (10 from the disc), the title taking what is left,
    // then the three tools, 9 from the end.
    const padStart = 14;
    const padEnd = 9;
    const rowW = W - padStart - padEnd;
    const accX = padStart;
    const avatar = 36;
    const avX = accX + (target - avatar) / 2;
    const avY = tY + (target - avatar) / 2;
    const titleX = accX + target + (breathing - (target - avatar) / 2);
    const toolX = (i: number) => W - padEnd - (3 - i) * target;
    const titleW = toolX(0) - titleX;
    const line = 24;
    const titleY = rowY + (rowH - line) / 2;

    // A glyph is 22, centred in its target. A press scales it, and the avatar, to 0.97.
    const scale = 0.97;
    const glyph = 22;
    const g = (i: number) => (pressed && i === 0 ? glyph * scale : glyph);
    const gX = (i: number) => toolX(i) + (target - g(i)) / 2;
    const gY = (i: number) => tY + (target - g(i)) / 2;
    const av = account ? avatar * scale : avatar;
    const avSX = avX + (avatar - av) / 2;
    const avSY = avY + (avatar - av) / 2;

    // The dot: 7 inside a 2 ring, 2 past the To-do glyph's top end corner.
    const dot = 7;
    const ring = 2;
    const bW = dot + 2 * ring;
    const restGX = toolX(1) + (target - glyph) / 2;
    const restGY = tY + (target - glyph) / 2;
    const bX = restGX + glyph + ring - bW;
    const bY = restGY - ring;

    // The washes: 32 on a tool, the avatar's 36 on the account, centred in each target.
    const wash = 32;
    const washes: Rect[] = [
      { x: avX, y: avY, w: avatar, h: avatar },
      ...[0, 1, 2].map((i) => ({ x: toolX(i) + (target - wash) / 2, y: tY + (target - wash) / 2, w: wash, h: wash })),
    ];
    const lit = account ? 0 : pressed ? 1 : -1;
    const washBits: Bit[] = washes.map((b, k) => ({ ...b, r: b.w / 2, paint: k === lit ? { kind: 'box', fill: share('ink-primary', 6) } : none }));
    const shown = washes[account ? 0 : 1]!;
    const lastWash = washes[3]!;

    /** The point on a round shape's top end at 45 degrees: where a name's line meets it. */
    const shoulder = (b: Rect) => ({ x: b.x + b.w / 2 + (b.w / 2) * Math.SQRT1_2, y: b.y + b.h / 2 - (b.h / 2) * Math.SQRT1_2 });

    const icon = (d: string, color: string, x: number, y: number, size: number): Bit => ({
      x,
      y,
      w: size,
      h: size,
      r: 0,
      paint: { kind: 'icon', d, view: 24, stroke: 1.8, color: v(color) },
    });
    /** A tool drawn whole: its target and its glyph. */
    const tool = (i: number, d: string, color: string): Paint => ({
      kind: 'group',
      bits: [
        { x: toolX(i), y: tY, w: target, h: target, r: 0, paint: none },
        icon(d, color, gX(i), gY(i), g(i)),
      ],
    });
    const toolDims = (id: string, i: number): Dim[] => [
      { kind: 'h', id: `${id}.target`, label: 'Tap target', token: 'standardTapTarget', x1: toolX(i), x2: toolX(i) + target, ya: tY, yb: tY, edge: rowY, side: 'above' },
      { kind: 'h', id: `${id}.glyph`, label: 'Glyph', token: pressed && i === 0 ? 'actionIconSize x 0.97' : 'actionIconSize', x1: gX(i), x2: gX(i) + g(i), ya: gY(i) + g(i), yb: gY(i) + g(i), edge: rowY + rowH, side: 'below' },
    ];
    const toolFrame = (i: number): Rect => ({ x: toolX(i) - 22, y: rowY - 16, w: target + 44, h: rowH + 32 });

    // How far forward each piece stands. The surface lies on the floor, the safe area just over
    // its top, and the row high enough to clear it. What the row holds climbs from the start to
    // the end, each over the one before, so the names on the start side reach their pieces over
    // the lower ones and those on the end side reach theirs under the higher ones. The dot
    // stands over To-do and the washes over every target.
    const at = {
      surface: 0,
      spacer: 0.6,
      row: 2.2,
      account: 3.2,
      title: 3.6,
      search: 3.8,
      todo: 4.0,
      assistant: 4.2,
      badge: 4.7,
      press: 5.6,
    };

    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };
    const tools = ['search-tool', 'todo-tool', 'assistant-tool'];

    const pieces: Piece[] = [
      {
        id: 'surface',
        label: 'Surface',
        side: 'start',
        level: at.surface,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        ground: true,
        paint: {
          kind: 'group',
          bits: [
            { x: 0, y: 0, w: W, h: H, r: 0, paint: { kind: 'box', fill: v('surfaces-paper') } },
            { x: 0, y: H - 1, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } },
          ],
        },
        context: [],
        frame: whole,
        dims: [
          { kind: 'h', id: 'surface.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'surface.height', label: 'Bar height', token: 'rowH + 10', y1: inset, y2: H, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'surface.hairline', label: 'Hairline', token: 'hairlines.line', y1: H - 1, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'safe-area-spacer',
        label: 'Safe area',
        side: 'start',
        level: at.spacer,
        x: 0,
        y: 0,
        w: W,
        h: inset,
        r: 0,
        paint: none,
        context: ['surface', 'content-row'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'safe-area-spacer.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          // Its height is the phone's own top inset: the 24 drawn here is a sample, so no figure is shown for it.
        ],
      },
      {
        id: 'content-row',
        label: 'Row',
        side: 'start',
        level: at.row,
        x: padStart,
        y: rowY,
        w: rowW,
        h: rowH,
        r: 0,
        paint: none,
        context: ['surface', 'account-target', 'title', ...tools],
        frame: whole,
        dims: [
          { kind: 'v', id: 'content-row.height', label: 'Height', token: 'rowH', y1: rowY, y2: rowY + rowH, xa: padStart, xb: padStart, edge: 0, side: 'start' },
          { kind: 'v', id: 'content-row.above', label: 'Above', token: '(s2 + s1/2) / 2', y1: inset, y2: rowY, xa: W - padEnd, xb: W - padEnd, edge: W, side: 'end' },
          { kind: 'h', id: 'content-row.start', label: 'Start padding', token: 's3 + s1/2', x1: 0, x2: padStart, ya: H, yb: rowY + rowH, edge: H, side: 'below' },
          { kind: 'h', id: 'content-row.end', label: 'End padding', token: 's2 + s1/4', x1: W - padEnd, x2: W, ya: rowY + rowH, yb: H, edge: H, side: 'below' },
        ],
      },
      {
        id: 'account-target',
        label: 'Account',
        side: 'start',
        level: at.account,
        x: accX,
        y: tY,
        w: target,
        h: target,
        r: 0,
        paint: {
          kind: 'group',
          bits: [
            { x: accX, y: tY, w: target, h: target, r: 0, paint: none },
            { x: avSX, y: avSY, w: av, h: av, r: av / 2, paint: { kind: 'box', fill: v('avatar-berry-fill') } },
            { x: avSX, y: avSY, w: av, h: av, r: 0, paint: { kind: 'text', text: 'JD', size: av * 0.36, line: av, weight: 500, align: 'center', color: v('avatar-berry-ink') } },
          ],
        },
        context: ['content-row', 'title'],
        frame: { x: -6, y: rowY - 16, w: titleX + env.text('Planning', 16, 500) + 14, h: rowH + 32 },
        dims: [
          { kind: 'v', id: 'account-target.target', label: 'Tap target', token: 'standardTapTarget', y1: tY, y2: tY + target, xa: accX, xb: accX, edge: accX, side: 'start' },
          { kind: 'h', id: 'account-target.avatar', label: 'Avatar', token: account ? '36 x 0.97' : 'avatar 36', x1: avSX, x2: avSX + av, ya: avSY + av / 2, yb: avSY + av / 2, edge: tY, side: 'above' },
          { kind: 'h', id: 'account-target.gap', label: 'Gap', token: 's2 + s1/2', x1: avX + avatar, x2: titleX, ya: avY + avatar, yb: titleY + line, edge: tY + target, side: 'below' },
        ],
      },
      {
        id: 'title',
        label: 'Title',
        side: 'start',
        level: at.title,
        x: titleX,
        y: titleY,
        w: titleW,
        h: line,
        r: 0,
        // The slot it fills, and its one line at the start of it.
        paint: {
          kind: 'group',
          bits: [
            { x: titleX, y: titleY, w: titleW, h: line, r: 0, paint: none },
            { x: titleX, y: titleY, w: env.text('Planning', 16, 500), h: line, r: 0, paint: { kind: 'text', text: 'Planning', size: 16, line, weight: 500, color: v('ink-primary') } },
          ],
        },
        context: ['content-row'],
        frame: { x: titleX - 12, y: rowY - 16, w: titleW + 24, h: rowH + 32 },
        dims: [
          { kind: 'h', id: 'title.width', label: 'Width', token: 'what is left', x1: titleX, x2: titleX + titleW, ya: titleY, yb: titleY, edge: rowY, side: 'above' },
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'barTitle 16/24', y1: titleY, y2: titleY + line, xa: titleX, xb: titleX, edge: titleX, side: 'start' },
        ],
      },
      {
        id: 'search-tool',
        label: 'Search',
        side: 'end',
        level: at.search,
        x: toolX(0),
        y: tY,
        w: target,
        h: target,
        r: 0,
        anchor: { x: toolX(0) + target, y: tY + target },
        paint: tool(0, SEARCH, 'ink-secondary'),
        context: ['content-row'],
        frame: toolFrame(0),
        dims: toolDims('search-tool', 0),
      },
      {
        id: 'todo-tool',
        label: 'To-do',
        side: 'end',
        level: at.todo,
        x: toolX(1),
        y: tY,
        w: target,
        h: target,
        r: 0,
        anchor: { x: toolX(1) + target, y: tY + target },
        paint: tool(1, TODO, 'ink-secondary'),
        context: ['content-row', 'badge'],
        frame: toolFrame(1),
        dims: toolDims('todo-tool', 1),
      },
      {
        id: 'badge',
        label: 'Badge',
        side: 'end',
        level: at.badge,
        x: bX,
        y: bY,
        w: bW,
        h: bW,
        r: bW / 2,
        paint: { kind: 'box', fill: v('warning-color'), ring: { w: ring, color: v('surfaces-paper') } },
        context: ['todo-tool'],
        frame: { x: restGX - 8, y: restGY - 12, w: glyph + 22, h: glyph + 20 },
        dims: [
          { kind: 'h', id: 'badge.dot', label: 'Dot', token: 's2 - s1/4', x1: bX + ring, x2: bX + ring + dot, ya: bY + ring, yb: bY + ring, edge: bY, side: 'above', level: 1 },
          { kind: 'v', id: 'badge.ring', label: 'Ring', token: 's1 / 2', y1: bY + bW - ring, y2: bY + bW, xa: bX + bW / 2, xb: bX + bW / 2, edge: bX + bW, side: 'end' },
          { kind: 'h', id: 'badge.end', label: 'Past the end', token: 's1 / 2', x1: restGX + glyph, x2: bX + bW, ya: restGY, yb: bY + bW / 2, edge: bY, side: 'above' },
          { kind: 'v', id: 'badge.top', label: 'Past the top', token: 's1 / 2', y1: bY, y2: restGY, xa: bX + bW / 2, xb: restGX + glyph, edge: bX + bW, side: 'end' },
        ],
      },
      {
        id: 'assistant-tool',
        label: 'Assistant',
        side: 'end',
        level: at.assistant,
        x: toolX(2),
        y: tY,
        w: target,
        h: target,
        r: 0,
        paint: tool(2, ASSIST, 'brand-press'),
        context: ['content-row', 'surface'],
        frame: toolFrame(2),
        dims: toolDims('assistant-tool', 2),
      },
      {
        id: 'press-layer',
        label: 'Press feedback',
        side: 'end',
        level: at.press,
        x: washes[0]!.x,
        y: washes[0]!.y,
        w: lastWash.x + lastWash.w - washes[0]!.x,
        h: avatar,
        r: 0,
        anchor: shoulder(lastWash),
        paint: { kind: 'group', each: true, bits: washBits },
        context: account ? ['account-target'] : tools.concat('badge'),
        frame: account
          ? { x: accX - 14, y: rowY - 16, w: target + 28, h: rowH + 32 }
          : { x: washes[1]!.x - 14, y: rowY - 16, w: lastWash.x + lastWash.w - washes[1]!.x + 28, h: rowH + 32 },
        dims: [
          { kind: 'h', id: 'press-layer.wash', label: 'Wash', token: account ? 'avatar 36' : 's7', x1: shown.x, x2: shown.x + shown.w, ya: shown.y + shown.h / 2, yb: shown.y + shown.h / 2, edge: tY, side: 'above' },
          { kind: 'h', id: 'press-layer.inset', label: 'Inset', token: 'centred', x1: shown.x - (target - shown.w) / 2, x2: shown.x, ya: tY + target, yb: shown.y + shown.h / 2, edge: tY + target, side: 'below' },
        ],
      },
    ];
    return pieces;
  },
};

export default topNav;
