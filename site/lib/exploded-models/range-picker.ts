import { none, v, type Bit, type Model, type Rect, type Solo } from '../exploded-types';

/** The months the specimen's period runs over: six before today and five after. */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The range picker at its default size with the specimen's mark for today: twelve months, today
    the seventh, a header over it and the two readouts under it. The spec's numbers at the
    comfortable density, at the width the gallery gives it. At rest April to June is picked, so
    today lies off the selection and its mark is drawn grey: on the selection it is drawn in the
    handle's light ink, which is lost on the bench. The states are the same picker used: the high
    handle dragged on to September, over the mark for today (the specimen's own range), and the
    whole of it disabled. There are two handles, two tags and two readouts: both of each come
    apart together, as they lie side by side on one plane, and so do the step marks. */
const rangePicker: Model = {
  id: 'range-picker',
  name: 'Range picker',
  names: [
    { id: 'label', label: 'Label' },
    { id: 'hint', label: 'Hint', side: 'end' },
    { id: 'value-tag', label: 'Tag' },
    { id: 'thumb-dot', label: 'Handle' },
    { id: 'hit-box', label: 'Touch area' },
    { id: 'anchor-divider', label: 'Today mark', side: 'end' },
    { id: 'selection-pill', label: 'Selection' },
    { id: 'stop-divider', label: 'Step marks', side: 'end' },
    { id: 'track-pill', label: 'Track', side: 'end' },
    { id: 'ruler-label', label: 'Step names', side: 'end' },
    { id: 'caption', label: 'Caption' },
    { id: 'value', label: 'Value', side: 'end' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'dragging', label: 'Dragging' },
    { id: 'disabled', label: 'Disabled' },
  ],
  gap: 34,
  shade: 0.35,
  build(env, state) {
    const disabled = state === 'disabled';
    const W = 360;
    const s1 = 4;
    const s2 = 8;

    // The rail: a 20 track, its stops evenly spaced from half the track in at each end.
    const T = 20;
    const inset = T / 2;
    const railW = W - T;
    const n = MONTHS.length;
    const stopX = (i: number) => inset + (i / (n - 1)) * railW;
    const anchor = 6;
    const low = 3;
    const high = state === 'dragging' ? 8 : 5;
    const selects = (i: number) => low <= i && i <= high;

    // Top to bottom: the header, s2, then the rail stack, whose centre stands the tag's line, s1
    // and half the track below its top; s2 under the stack, the readouts.
    const headH = 20;
    const railTop = headH + s2;
    const tagH = 20;
    const centre = railTop + Math.max(tagH + s1 + T / 2, 22);
    const trackY = centre - T / 2;
    const tagY = trackY - s1 - tagH;
    /** The marks drop by half the selection's shadow reach below s1 in from the track's top. */
    const markY = trackY + s1 + 0.9;
    const markH = T - 2 * s1;
    const rulerY = centre + T / 2 + s1;
    const rulerH = 20;
    const hit = 44;
    const hitY = centre - hit / 2;
    const dot = T - s1 - s1 / 2;
    const dotY = centre - dot / 2;
    const stackEnd = railTop + Math.max(centre - railTop + hit / 2, rulerY - railTop + rulerH);
    const capY = stackEnd + s2;
    const capH = 20;
    const valY = capY + capH + s1 / 2;
    const valH = 24;

    const ink = v('ink-primary');
    const quiet = v('ink-secondary');
    const text = (value: string, size: number, line: number, weight: number, color: string, tabular?: boolean): Solo => ({
      kind: 'text',
      text: value,
      size,
      line,
      weight,
      color,
      ...(tabular ? { tabular } : {}),
    });

    // The header: the label at the start and the hint at the end, on one bottom line.
    const labelText = 'Period';
    const hintText = 'By month';
    const labelW = env.text(labelText, 14, 500);
    const hintW = env.text(hintText, 14, 400);
    const hintX = W - hintW;

    // The tags, each centred over its handle and kept within the width; pushed apart equally if
    // they would come closer than 2 × s1.
    const lowTag = MONTHS[low]!;
    const highTag = MONTHS[high]!;
    const lowTagW = env.text(lowTag, 14, 500);
    const highTagW = env.text(highTag, 14, 500);
    const within = (x: number, w: number) => Math.min(Math.max(x, 0), W - w);
    let lowTagX = within(stopX(low) - lowTagW / 2, lowTagW);
    let highTagX = within(stopX(high) - highTagW / 2, highTagW);
    const overlap = lowTagX + lowTagW + 2 * s1 - highTagX;
    if (overlap > 0) {
      lowTagX = within(lowTagX - overlap / 2, lowTagW);
      highTagX = within(highTagX + overlap / 2, highTagW);
    }

    // The selection runs from half the track before the low stop to half the track after the high.
    const selX = stopX(low) - T / 2;
    const selW = stopX(high) + T / 2 - selX;
    const lowHitX = stopX(low) - hit / 2;
    const highHitX = stopX(high) - hit / 2;
    const lowDotX = stopX(low) - dot / 2;
    const highDotX = stopX(high) - dot / 2;

    // Under the rail, the mark's name, bold, centred on its stop.
    const rulerText = 'Today';
    const rulerW = env.text(rulerText, 14, 700);
    const rulerX = within(stopX(anchor) - rulerW / 2, rulerW);

    // The readouts: the start cell at the start, the end cell at the end.
    const fromW = env.text('From', 14, 500);
    const toW = env.text('To', 14, 500);
    const startValue = MONTHS[low]!;
    const endValue = MONTHS[high]!;
    const startValueW = env.text(startValue, 20, 500);
    const endValueW = env.text(endValue, 20, 500);
    const endValueX = W - endValueW;

    const marks: Bit[] = Array.from({ length: n }, (_, j) => j)
      .filter((j) => j !== anchor)
      .map((j) => ({ x: stopX(j) - 0.5, y: markY, w: 1, h: markH, r: 0, paint: { kind: 'box', fill: v('hairlines-line-strong') } }));
    const dotPaint: Solo = { kind: 'box', fill: v(disabled ? 'surfaces-surface' : 'brand-ink') };
    const tagInk = v(disabled ? 'ink-quaternary' : 'ink-primary');
    const valueInk = v(disabled ? 'ink-quaternary' : 'ink-primary');

    // How far forward each piece stands. On the rail the spec's order holds where pieces lie on
    // one another: the track, the marks, the selection, the today mark, the touch areas, the
    // handles and the tags over them. The header stands over all of it and the step names and
    // the readouts, below the rail, stand under it, so nothing passes over another's face.
    const at = {
      value: 0.6,
      caption: 1.2,
      ruler: 1.8,
      track: 2.6,
      marks: 3.4,
      selection: 4.2,
      today: 5.0,
      hit: 5.8,
      dot: 6.6,
      tag: 7.4,
      head: 8.2,
    };

    const whole: Rect = { x: -10, y: trackY - 16, w: W + 20, h: T + 32 };

    return [
      {
        id: 'label',
        label: 'Label',
        level: at.head,
        side: 'start',
        x: 0,
        y: 0,
        w: labelW,
        h: headH,
        r: 0,
        paint: text(labelText, 14, 20, 500, quiet),
        context: ['value-tag'],
        // Narrow enough for 4x, whose view ends short of the high tag at its nearest (June).
        frame: { x: -10, y: -10, w: 119, h: tagY + tagH + 20 },
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'kicker 14/20', y1: 0, y2: headH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'label.gap', label: 'Gap below', token: 's2', y1: headH, y2: tagY, xa: labelW, xb: lowTagX + lowTagW, edge: lowTagX + lowTagW, side: 'end' },
        ],
      },
      {
        id: 'hint',
        label: 'Hint',
        level: at.head,
        side: 'end',
        x: hintX,
        y: 0,
        w: hintW,
        h: headH,
        r: 0,
        paint: text(hintText, 14, 20, 400, quiet),
        context: ['value-tag'],
        frame: { x: W - 126, y: -10, w: 136, h: tagY + tagH + 20 },
        dims: [
          { kind: 'v', id: 'hint.line', label: 'Line height', token: 'bodySmall 14/20', y1: 0, y2: headH, xa: hintX, xb: hintX, edge: hintX, side: 'start' },
          { kind: 'v', id: 'hint.gap', label: 'Gap below', token: 's2', y1: headH, y2: railTop, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'track-pill',
        label: 'Track',
        level: at.track,
        side: 'end',
        ground: true,
        x: 0,
        y: trackY,
        w: W,
        h: T,
        r: T / 2,
        anchor: { x: W, y: centre },
        paint: { kind: 'box', fill: v('surfaces-surface2'), ...(disabled ? { ring: { w: 1, color: v('hairlines-line') } } : {}) },
        context: [],
        frame: whole,
        dims: [
          { kind: 'h', id: 'track-pill.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: trackY + T, yb: trackY + T, edge: trackY + T, side: 'below' },
          { kind: 'v', id: 'track-pill.height', label: 'Height', token: 's5', y1: trackY, y2: trackY + T, xa: W - T / 2, xb: W - T / 2, edge: W, side: 'end' },
          { kind: 'r', id: 'track-pill.corner', label: 'Corner', token: 'radius.pill', x: 0, y: trackY, r: T / 2 },
          ...(disabled ? [{ kind: 'in' as const, id: 'track-pill.border', label: 'Border', x1: W - 1, x2: W, y: centre }] : []),
        ],
      },
      {
        id: 'stop-divider',
        label: 'Step marks',
        level: at.marks,
        side: 'end',
        x: stopX(0) - 0.5,
        y: markY,
        w: stopX(n - 1) - stopX(0) + 1,
        h: markH,
        r: 0,
        anchor: { x: stopX(n - 1) + 0.5, y: markY + markH / 2 },
        paint: { kind: 'group', each: true, bits: marks },
        context: ['track-pill'],
        // The first three marks at 6x, each with its own measures; the fourth is well out of view.
        frame: { x: -6, y: trackY - 8, w: 79, h: T + 16 },
        dims: [
          { kind: 'h', id: 'stop-divider.inset', label: 'End inset', token: 'track / 2', x1: 0, x2: stopX(0), ya: centre, yb: markY, edge: trackY, side: 'above' },
          { kind: 'v', id: 'stop-divider.top', label: 'Top inset', y1: trackY, y2: markY, xa: stopX(0) + 0.5, xb: stopX(0) + 0.5, edge: stopX(0) + 0.5, side: 'end' },
          { kind: 'in', id: 'stop-divider.width', label: 'Width', token: 's1 / 4', x1: stopX(1) - 0.5, x2: stopX(1) + 0.5, y: markY + markH / 2 },
          { kind: 'v', id: 'stop-divider.height', label: 'Height', token: 'track − 2 × s1', y1: markY, y2: markY + markH, xa: stopX(2) + 0.5, xb: stopX(2) + 0.5, edge: stopX(2) + 0.5, side: 'end' },
        ],
      },
      {
        id: 'selection-pill',
        label: 'Selection',
        level: at.selection,
        side: 'start',
        x: selX,
        y: trackY,
        w: selW,
        h: T,
        r: T / 2,
        anchor: { x: selX, y: centre },
        paint: { kind: 'box', fill: v(disabled ? 'ink-quaternary' : 'brand-primary') },
        context: ['track-pill'],
        frame: { x: selX - 16, y: trackY - 16, w: selW + 32, h: T + 32 },
        dims: [
          { kind: 'h', id: 'selection-pill.past', label: 'Past the stop', token: 'track / 2', x1: selX, x2: stopX(low), ya: centre, yb: centre, edge: trackY + T, side: 'below' },
          { kind: 'v', id: 'selection-pill.height', label: 'Height', token: 's5', y1: trackY, y2: trackY + T, xa: selX + selW - T / 2, xb: selX + selW - T / 2, edge: selX + selW, side: 'end' },
          { kind: 'r', id: 'selection-pill.corner', label: 'Corner', token: 'radius.pill', x: selX, y: trackY, r: T / 2 },
        ],
      },
      {
        id: 'anchor-divider',
        label: 'Today mark',
        level: at.today,
        side: 'end',
        x: stopX(anchor) - 1,
        y: markY,
        w: 2,
        h: markH,
        r: 0,
        anchor: { x: stopX(anchor) + 1, y: markY + markH / 2 },
        paint: { kind: 'box', fill: v(selects(anchor) ? 'brand-ink' : 'hairlines-line-control') },
        context: ['track-pill', 'selection-pill'],
        frame: { x: stopX(anchor) - 26, y: trackY - 8, w: 52, h: T + 16 },
        dims: [
          // Near the mark's top, clear of the height's figure at its middle.
          { kind: 'in', id: 'anchor-divider.width', label: 'Width', token: 's1 / 2', x1: stopX(anchor) - 1, x2: stopX(anchor) + 1, y: markY + 2 },
          { kind: 'v', id: 'anchor-divider.height', label: 'Height', token: 'track − 2 × s1', y1: markY, y2: markY + markH, xa: stopX(anchor) + 1, xb: stopX(anchor) + 1, edge: stopX(anchor) + 1, side: 'end' },
        ],
      },
      {
        id: 'ruler-label',
        label: 'Step names',
        level: at.ruler,
        side: 'end',
        x: rulerX,
        y: rulerY,
        w: rulerW,
        h: rulerH,
        r: 0,
        anchor: { x: rulerX + rulerW, y: rulerY + rulerH / 2 },
        paint: text(rulerText, 14, 20, 700, ink),
        context: ['track-pill', 'selection-pill', 'anchor-divider'],
        frame: { x: stopX(anchor) - 52, y: trackY - 10, w: 104, h: rulerY + rulerH - trackY + 22 },
        dims: [
          { kind: 'v', id: 'ruler-label.gap', label: 'Gap above', token: 's1', y1: trackY + T, y2: rulerY, xa: rulerX, xb: rulerX, edge: rulerX, side: 'start' },
          { kind: 'v', id: 'ruler-label.line', label: 'Line height', token: 'bodySmall 14/20', y1: rulerY, y2: rulerY + rulerH, xa: rulerX + rulerW, xb: rulerX + rulerW, edge: rulerX + rulerW, side: 'end' },
        ],
      },
      {
        id: 'hit-box',
        label: 'Touch area',
        level: at.hit,
        side: 'start',
        x: lowHitX,
        y: hitY,
        w: highHitX + hit - lowHitX,
        h: hit,
        r: 0,
        anchor: { x: lowHitX, y: centre },
        paint: {
          kind: 'group',
          each: true,
          bits: [
            { x: lowHitX, y: hitY, w: hit, h: hit, r: 0, paint: none },
            { x: highHitX, y: hitY, w: hit, h: hit, r: 0, paint: none },
          ],
        },
        context: ['track-pill', 'selection-pill', 'thumb-dot'],
        // Both touch areas: the high one is too near the low to be framed out.
        frame: { x: lowHitX - 12, y: hitY - 12, w: highHitX + hit - lowHitX + 24, h: hit + 24 },
        dims: [
          { kind: 'h', id: 'hit-box.width', label: 'Width', token: 's8 + s1', x1: lowHitX, x2: lowHitX + hit, ya: hitY, yb: hitY, edge: hitY, side: 'above' },
          { kind: 'v', id: 'hit-box.height', label: 'Height', token: 's8 + s1', y1: hitY, y2: hitY + hit, xa: lowHitX, xb: lowHitX, edge: lowHitX, side: 'start' },
        ],
      },
      {
        id: 'thumb-dot',
        label: 'Handle',
        level: at.dot,
        side: 'start',
        x: lowDotX,
        y: dotY,
        w: highDotX + dot - lowDotX,
        h: dot,
        r: dot / 2,
        anchor: { x: lowDotX, y: centre },
        paint: {
          kind: 'group',
          each: true,
          bits: [
            { x: lowDotX, y: dotY, w: dot, h: dot, r: dot / 2, paint: dotPaint },
            { x: highDotX, y: dotY, w: dot, h: dot, r: dot / 2, paint: dotPaint },
          ],
        },
        context: ['track-pill', 'selection-pill'],
        frame: { x: stopX(low) - 26, y: trackY - 10, w: 52, h: T + 20 },
        dims: [
          { kind: 'h', id: 'thumb-dot.size', label: 'Size', token: 'track − 1.5 × s1', x1: lowDotX, x2: lowDotX + dot, ya: dotY + dot / 2, yb: dotY + dot / 2, edge: trackY, side: 'above' },
          { kind: 'v', id: 'thumb-dot.inset', label: 'Top inset', y1: trackY, y2: dotY, xa: lowDotX + dot, xb: lowDotX + dot, edge: lowDotX + dot, side: 'end' },
        ],
      },
      {
        id: 'value-tag',
        label: 'Tag',
        level: at.tag,
        side: 'start',
        x: lowTagX,
        y: tagY,
        w: highTagX + highTagW - lowTagX,
        h: tagH,
        r: 0,
        anchor: { x: lowTagX, y: tagY + tagH / 2 },
        paint: {
          kind: 'group',
          each: true,
          bits: [
            { x: lowTagX, y: tagY, w: lowTagW, h: tagH, r: 0, paint: text(lowTag, 14, 20, 500, tagInk, true) },
            { x: highTagX, y: tagY, w: highTagW, h: tagH, r: 0, paint: text(highTag, 14, 20, 500, tagInk, true) },
          ],
        },
        context: ['track-pill', 'selection-pill', 'thumb-dot'],
        // A close crop of the low tag at 8x, whose view ends well short of the high tag.
        frame: { x: stopX(low) - 29, y: tagY - 5, w: 58, h: trackY + T - tagY + 10 },
        dims: [
          { kind: 'v', id: 'value-tag.line', label: 'Line height', token: 'labelSmall 14/20', y1: tagY, y2: tagY + tagH, xa: lowTagX, xb: lowTagX, edge: lowTagX, side: 'start' },
          { kind: 'v', id: 'value-tag.gap', label: 'Gap below', token: 's1', y1: tagY + tagH, y2: trackY, xa: lowTagX + lowTagW, xb: lowTagX + lowTagW, edge: lowTagX + lowTagW, side: 'end' },
        ],
      },
      {
        id: 'caption',
        label: 'Caption',
        level: at.caption,
        side: 'start',
        x: 0,
        y: capY,
        w: W,
        h: capH,
        r: 0,
        anchor: { x: 0, y: capY + capH / 2 },
        paint: {
          kind: 'group',
          each: true,
          bits: [
            { x: 0, y: capY, w: fromW, h: capH, r: 0, paint: text('From', 14, 20, 500, quiet, true) },
            { x: W - toW, y: capY, w: toW, h: capH, r: 0, paint: text('To', 14, 20, 500, quiet, true) },
          ],
        },
        context: ['ruler-label', 'value'],
        frame: { x: -10, y: rulerY - 10, w: rulerX + rulerW + 20, h: valY + valH - rulerY + 20 },
        dims: [
          { kind: 'v', id: 'caption.gap', label: 'Gap above', token: 's2', y1: stackEnd, y2: capY, xa: rulerX, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'caption.line', label: 'Line height', token: 'kicker 14/20', y1: capY, y2: capY + capH, xa: fromW, xb: fromW, edge: fromW, side: 'end' },
        ],
      },
      {
        id: 'value',
        label: 'Value',
        level: at.value,
        side: 'end',
        x: 0,
        y: valY,
        w: W,
        h: valH,
        r: 0,
        anchor: { x: W, y: valY + valH / 2 },
        paint: {
          kind: 'group',
          each: true,
          bits: [
            { x: 0, y: valY, w: startValueW, h: valH, r: 0, paint: text(startValue, 20, 24, 500, valueInk) },
            { x: endValueX, y: valY, w: endValueW, h: valH, r: 0, paint: text(endValue, 20, 24, 500, valueInk) },
          ],
        },
        context: ['caption'],
        frame: { x: W - 110, y: capY - 10, w: 120, h: valY + valH - capY + 20 },
        dims: [
          { kind: 'v', id: 'value.gap', label: 'Gap above', token: 's1 / 2', y1: capY + capH, y2: valY, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'value.line', label: 'Line height', token: 'title 20/24', y1: valY, y2: valY + valH, xa: endValueX, xb: endValueX, edge: endValueX, side: 'start' },
        ],
      },
    ];
  },
};

export default rangePicker;
