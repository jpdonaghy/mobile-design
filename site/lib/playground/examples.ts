// Worked documents use the same catalog defaults and links as the inspector.
// A reference scene is only ever used by Original.
import { exercises } from './exercises.ts';
import { payExample } from './pay.ts';
import { layer as part, type Layer } from './catalog.ts';
import { empty, initial, type Design, type Table, type Field } from './model.ts';

export type Study = 'document' | 'time-off' | 'schedule' | 'timecard' | 'clock' | 'pay' | keyof typeof exercises;
export const blank = (study: Study): Design =>
  study === 'time-off'
    ? empty()
    : {
        layers: [part('board', 'main')],
        tables: [],
        selected: 'main',
      };

function table(id: string, name: string, columns: [string, string, Field['type']][], cells: string[][]): Table {
  return {
    id,
    name,
    fields: columns.map(([id, name, type]) => ({ id, name, type })),
    rows: cells.map((values) => Object.fromEntries(columns.map(([key], i) => [key, values[i] ?? '']))),
  };
}

const bounds = { dateFrom: 'begin', dateTo: 'finish' };
const sum = { sumSource: 'events', sumDate: 'day', sumStart: 'start', sumEnd: 'end' };
const closed = { source: 'dates', record: '2', ...bounds };

export function example(study: Study, samples: string[][][]): Design {
  if (Object.hasOwn(exercises, study)) return exercises[study as keyof typeof exercises].create();
  if (study === 'time-off') return initial(samples);
  if (study === 'pay') return payExample();
  if (study === 'clock') return activityExample(samples);
  const schedule = study === 'schedule';
  const windows = table(
    'dates',
    schedule ? 'Weeks' : 'Pay periods',
    [
      ['caption', 'Caption', 'text'],
      ['begin', 'From', 'date'],
      ['finish', 'Through', 'date'],
      ['state', 'State', 'text'],
      ...(!schedule ? [['approval', 'Approval', 'text'] as [string, string, 'text']] : []),
    ],
    samples[schedule ? 2 : 3] ?? [],
  );
  const events = table(
    'events',
    schedule ? 'Schedule' : 'Punches',
    [
      ['day', 'Day', 'date'],
      ['title', 'Title', 'text'],
      ['start', 'Start', 'number'],
      ['end', 'End', 'number'],
      ['status', 'Status', 'text'],
      schedule ? ['length', 'Leave hours', 'number'] : ['planned', 'Scheduled end', 'number'],
      ['work', 'Work', 'text'],
    ],
    samples[schedule ? 4 : 5] ?? [],
  );
  const periods = part('sequence-rail', 'periods', {
    label: windows.name,
    source: 'dates',
    ...bounds,
    caption: 'caption',
    record: schedule ? '2' : '3',
    pin: true,
    tool: schedule ? '' : 'All periods',
  });
  const filters = part('segments', 'filters', {
    label: 'Show',
    first: schedule ? 'Scheduled' : 'Worked',
    second: schedule ? 'Not scheduled' : 'Exceptions',
  });
  const days = part(
    'timeline',
    'days',
    {
      source: 'events',
      date: 'day',
      rail: 'periods',
      segments: 'filters',
      filterMode: schedule ? 'empty' : 'match',
      label: 'No time recorded',
      alternate: schedule ? 'Not scheduled' : 'No exceptions',
      ...(!schedule ? { flag: 'status', flagValue: 'Missing out punch' } : {}),
    },
    [
      part(
        'timeline-entry',
        'row',
        {
          tappable: true,
          target: 'detail',
          requires: schedule ? 'start' : '',
          alternateTarget: schedule ? '' : 'fix',
        },
        [
          part('entry-title', 'name', { column: 'title' }),
          part('entry-subtitle', 'time', {
            column: 'start',
            until: 'end',
            prefix: schedule ? '' : 'In',
            fallback: schedule ? 'Full day' : '',
            hideFlagged: !schedule,
          }),
          part('entry-badge', 'badge', {
            column: 'status',
            tone: schedule ? 'warning' : 'danger',
            match: schedule ? 'Approved' : 'On the clock',
            matchTone: 'success',
          }),
          part('entry-value', 'amount', {
            column: 'start',
            until: 'end',
            format: 'duration',
            otherwise: schedule ? 'length' : '',
            fallback: '—',
          }),
        ],
      ),
    ],
  );
  const main = part('board', 'main', { label: schedule ? 'The week' : 'A pay period' }, [
    part('top-nav', 'nav', { label: schedule ? 'Schedule' : 'Timecard', filter: true, showTools: true }),
    periods,
    ...(!schedule
      ? [
          part('action-row', 'total', {
            label: 'Hours',
            rail: 'periods',
            railStatus: 'state',
            ...sum,
            suffix: 'Hours',
            cta: 'Review',
            art: 'chart',
            target: 'summary',
          }),
        ]
      : []),
    filters,
    days,
    part('nav-pill', 'pill'),
  ]);
  const rowFor = (date: string) => String(events.rows.findIndex((r) => r.day === date) + 1);
  const detail = daySheet(
    'detail',
    rowFor(schedule ? (samples[6]?.[0]?.[0] ?? '') : (samples[6]?.[0]?.[1] ?? '')),
    schedule ? 'schedule' : 'worked',
    samples[6]?.[1] ?? [],
  );
  return {
    selected: 'main',
    tables: [windows, events],
    layers: schedule
      ? [main, detail]
      : [
          main,
          detail,
          daySheet('fix', rowFor(samples[6]?.[0]?.[2] ?? ''), 'missing', samples[6]?.[1] ?? []),
          approval(),
          summary(),
        ],
  };
}

function daySheet(id: string, record: string, mode: 'schedule' | 'worked' | 'missing', values: string[]) {
  const [meal, mealTime, rest, restTime, now, location, department] = values;
  const missing = mode === 'missing',
    schedule = mode === 'schedule';
  const node = (type: string, key: string, props: Parameters<typeof part>[2] = {}, children?: Layer[]) =>
    part(type, id + '-' + key, props, children);
  return part(
    'sheet',
    id,
    { label: missing ? 'A missing punch' : 'A day', under: 'main', source: 'events', record },
    [
      node('sheet-header', 'head', {
        column: 'day',
        sub: 'Work shift',
        badge: missing ? 'Missing out punch' : schedule ? 'Scheduled' : 'Recorded',
        tone: missing ? 'warning' : 'default',
      }),
      node('card', 'shift', { label: 'Shift' }, [
        node('layout', 'details', { label: 'Shift details', gap: 'bonded' }, [
          node('text', 'title', { column: 'work', style: 'strong' }),
          node('layout', 'row', { label: 'Time and duration', direction: 'row', gap: 'none' }, [
            node('text', 'time', { column: 'start', format: 'span', until: 'end', fallback: 'In', muted: true }),
            node('text', 'length', {
              column: 'start',
              format: 'duration',
              until: 'end',
              suffix: 'hours',
              fallback: 'No hours yet',
              mutedFallback: true,
              hug: true,
              style: 'strong',
            }),
          ]),
        ]),
        node(
          'milestones',
          'steps',
          { label: schedule ? 'Shift times' : 'Punches', completed: schedule ? 1 : missing ? 3 : 4 },
          [
            node('milestone', 'in', { label: 'In', column: 'start', clock: true }),
            ...(schedule ? [node('milestone', 'now', { label: 'Now', status: now ?? '' })] : []),
            node('milestone', 'meal', { label: meal ?? 'Meal', status: mealTime ?? '' }),
            node('milestone', 'rest', { label: rest ?? 'Break', status: restTime ?? '' }),
            node('milestone', 'out', {
              label: 'Out',
              status: missing ? 'Missing' : '',
              column: 'end',
              clock: true,
              required: missing,
            }),
          ],
        ),
      ]),
      node('card', 'allocation', { label: 'Allocation', gap: 'none' }, [
        node('text', 'heading', { label: 'Labor allocation', style: 'strong' }),
        node('definition-row', 'where', { label: 'Location', value: location ?? '' }),
        node('definition-row', 'what', { label: 'Department', value: department ?? '', trim: true }),
      ]),
      ...(missing
        ? [
            node('sheet-actions', 'footer', {
              label: 'Save out punch',
              behavior: 'save',
              clearField: 'status',
              secondary: 'Use scheduled',
              copyFrom: 'planned',
              copyTo: 'end',
              clock: true,
              toast: 'Out punch set to',
            }),
          ]
        : []),
    ],
  );
}

function approval() {
  return part(
    'sheet',
    'approve',
    { label: 'Approving', under: 'summary', ...closed, height: 'full', gutters: false },
    [
      part('sheet-header', 'prompt', { label: 'Approve timecard' }),
      part('big-number', 'asked-total', { showRange: true, ...sum }),
      part('section-header', 'breaks', { label: 'Meals and breaks', level: 'h3' }),
      part('binary-choice', 'meal', { label: 'Did you take every meal break you were entitled to?' }),
      part('binary-choice', 'rest', {
        label: 'Did you take every rest break you were entitled to?',
        divider: true,
      }),
      part('section-header', 'hours-heading', { label: 'Your hours', level: 'h3' }),
      part('binary-choice', 'recorded', { label: 'Is all the time you worked recorded on this timecard?' }),
      part('binary-choice', 'injury', { label: 'Were you injured at work during this pay period?' }),
      part('binary-choice', 'accurate', {
        label: 'Do you agree that this timecard is accurate?',
        first: 'Agree',
        second: 'Disagree',
      }),
      part('sheet-actions', 'confirm', { label: 'Approve timecard', behavior: 'confirm' }),
    ],
  );
}

function summary() {
  return part(
    'full-page',
    'summary',
    { label: 'The summary', ...closed, sub: 'Timecard period', badgeColumn: 'state' },
    [
      part('big-number', 'period-total', { label: 'Period total', ...sum }),
      part('section-header', 'codes-label', { label: 'By pay code', level: 'h3' }),
      part('section-container', 'codes', { label: 'Pay codes' }, [
        part('list-row', 'hours', { label: 'Hours', sub: 'Regular hours', ...sum }),
        part('list-row', 'miles', { label: 'Miles', sub: 'Mileage', amount: '412 miles' }),
        part('list-row', 'deliveries', { label: 'Deliveries', sub: 'Deliveries', amount: '148 deliveries' }),
      ]),
      part('section-header', 'weeks-label', { label: 'By week', level: 'h3' }),
      part('section-container', 'weeks', { label: 'Weeks' }, [
        ...['first', 'second'].map((portion) =>
          part('list-row', 'week-' + portion, {
            sub: 'Regular hours',
            tappable: true,
            showRange: true,
            portion,
            ...sum,
          }),
        ),
      ]),
      part('action-row', 'decision', {
        variant: 'footer',
        label: 'Not approved',
        sub: 'You have not approved this time period.',
        cta: 'Approve',
        action: 'confirm',
        target: 'approve',
        settledField: 'approval',
        doneTitle: 'Approved',
        doneSub: 'You approved this time period.',
        undoLabel: 'Unapprove',
      }),
    ],
  );
}

// The two poses use the same authored tree. Only the initial record and
// visible range come from the example. Each display value has its own layer.
export function withDuo(doc: Design, study: Study, samples: string[][][] = [], worked = true): Design {
  const root = study === 'schedule' && worked ? splitExample(doc, samples) : part('split', 'duo');
  return { ...doc, alternate: { layers: [root], selected: root.id } };
}
function splitExample(doc: Design, samples: string[][][]): Layer {
  const [meal, mealTime, rest, restTime, now, location, department] = samples[6]?.[1] ?? [];
  const today = samples[6]?.[0]?.[0];
  const record = String(doc.tables.find((t) => t.id === 'events')!.rows.findIndex((r) => r.day === today) + 1);
  const fields = (id: string) => [
    part('entry-title', id + '-title', { column: 'title' }),
    part('entry-subtitle', id + '-span', { column: 'start', until: 'end', fallback: 'Full day' }),
    part('entry-value', id + '-hours', { column: 'start', format: 'duration', until: 'end', otherwise: 'length' }),
  ];
  const step = (id: string, label: string, props: Parameters<typeof part>[2]) =>
    part('event-step', 'duo-' + id, { label, ...props });
  const pause = (id: string, description: string, status: string, when: string, threshold: number) => {
    const [label, ...note] = description.split(' ');
    return step(id, label!, { status, note: note.join(' '), when, threshold });
  };
  return part('split', 'duo', { label: 'Week and day', source: 'events', date: 'day', record }, [
    part('list-pane', 'duo-list', { label: 'Week' }, [
      part('pane-nav', 'duo-nav', { label: 'Schedule', initials: 'MA', home: 'Today' }),
      part('range-nav', 'duo-range', { label: 'Weeks', source: 'dates', record: '2', ...bounds, limit: 3 }),
      part('date-list', 'duo-days', { label: 'Days', rail: 'duo-range', empty: 'Day off', emptySub: 'No shift' }, [
        ...fields('duo-row'),
        part('entry-badge', 'duo-badge', { column: 'status', tone: 'success' }),
      ]),
    ]),
    part('detail-pane', 'duo-detail', { label: 'Selected day', back: 'Schedule' }, [
      part('pane-title', 'duo-day', { requires: 'start', badge: 'Scheduled', current: 'In progress' }),
      part(
        'panel',
        'duo-card',
        { label: 'Shift', size: 'fill', empty: 'Day off', emptySub: 'No shift', unit: 'hours' },
        [
          ...fields('duo-card'),
          part('event-list', 'duo-steps', { label: 'Shift times', start: 'start', end: 'end' }, [
            step('in', 'In', { column: 'start', progress: 'past' }),
            step('now', 'Now', { status: now ?? '', when: 'current', progress: 'current' }),
            pause('meal', meal ?? 'Meal', mealTime ?? '', 'duration', 6),
            pause('rest', rest ?? 'Break', restTime ?? '', 'end', 15),
            step('out', 'Out', { column: 'end' }),
          ]),
          part('empty-state', 'duo-free', {
            label: 'No shifts scheduled',
            message: 'Time off approved',
            unless: 'start',
          }),
        ],
      ),
      part('panel', 'duo-allocation', { label: 'Allocation', requires: 'start' }, [
        part('panel-title', 'duo-heading', { label: 'Labor allocation' }),
        part('fact', 'duo-place', { label: 'Location', value: location ?? '', art: 'pin' }),
        part('fact', 'duo-team', { label: 'Department', value: department ?? '', art: 'work' }),
      ]),
    ]),
  ]);
}

// A workflow is an ordered set of states. There are no built-in punches,
// times or legal transitions in the renderer.
function activityExample(samples: string[][][]): Design {
  const plan = table(
    'plan',
    'Day plan',
    [
      ['place', 'Location', 'text'],
      ['beginShift', 'Start hour', 'number'],
      ['finishShift', 'End hour', 'number'],
      ['mealHour', 'Meal hour', 'number'],
      ['mealLength', 'Meal minutes', 'number'],
      ['restHour', 'Break hour', 'number'],
      ['restLength', 'Break minutes', 'number'],
      ['elapsed', 'Minutes so far', 'number'],
      ['missing', 'Exceptions', 'number'],
    ],
    (samples[7] ?? []).map((r) => [
      ...r,
      String((samples[5] ?? []).filter((p) => p[4] === 'Missing out punch').length),
    ]),
  );
  const periods = table(
    'periods',
    'Pay periods',
    [
      ['caption', 'Caption', 'text'],
      ['begin', 'From', 'date'],
      ['finish', 'Through', 'date'],
    ],
    (samples[3] ?? []).slice(1),
  );
  const today = samples[6]?.[0]?.[0] ?? '';
  const days: string[][] = [];
  for (const r of samples[4] ?? []) {
    const day = r[0]!;
    const offset = (Date.parse(day) - Date.parse(today)) / 86400000;
    if (offset < -1 || offset > 6) continue;
    if (offset >= 0 || !r[2]) days.push(r);
    const open = samples[5]?.find((p) => p[0] === day && p[2] && !p[3]);
    if (open && r[2]) days.push([day, 'Timecard', open[2]!, '', open[4]!, '']);
  }
  const calendar = table(
    'events',
    'Upcoming and recorded',
    [
      ['day', 'Day', 'date'],
      ['title', 'Title', 'text'],
      ['start', 'Start', 'number'],
      ['end', 'End', 'number'],
      ['status', 'Status', 'text'],
      ['length', 'Leave hours', 'number'],
    ],
    days,
  );
  const page = { source: 'plan', record: '1' };
  function act(
    id: string,
    label: string,
    glyph: string,
    nextState: string,
    field: string,
    toast = label,
    after = false,
  ) {
    return part('transition', id, {
      label,
      glyph,
      nextState,
      toast: toast + ' at',
      ...(after ? { timing: 'after', delay: field } : { timing: 'planned', moment: field }),
    });
  }
  const shift = part('board', 'shift', { label: 'A shift', ...page, underStatus: true }, [
    part('badge', 'standing', { dot: true, size: 'md', follow: true }),
    part('layout', 'reading', { label: 'Time so far', gap: 'close' }, [
      part('big-value', 'timer', { metric: 'elapsed' }),
      part('activity-note', 'note', { label: 'Start your shift when you are ready.', prefix: 'Last punch' }),
    ]),
    part('section-header', 'heading', { label: 'Today', level: 'h3' }),
    part('activity-list', 'log', { label: 'No punches yet' }, [
      part('activity-row', 'history', { label: 'Punch' }),
    ]),
    part('action-stack', 'actions', { label: 'Punches', startHour: 'beginShift' }, [
      part('action-state', 'off', { label: 'Off the clock' }, [
        act('in', 'Clock in', 'clock', 'on', 'beginShift', 'Clocked in'),
      ]),
      part('action-state', 'on', { label: 'On the clock', tone: 'success', timer: 'running' }, [
        act('out', 'Clock out', 'clock', 'off', 'finishShift', 'Clocked out'),
        act('meal-out', 'Meal out', 'coffee', 'meal', 'mealHour'),
        act('break-out', 'Break out', 'hand', 'rest', 'restHour'),
      ]),
      part('action-state', 'meal', { label: 'On meal', tone: 'warning', timer: 'temporary' }, [
        act('meal-in', 'Meal return', 'coffee', 'on', 'mealLength', 'Meal return', true),
      ]),
      part('action-state', 'rest', { label: 'On break', tone: 'warning', timer: 'temporary' }, [
        act('break-in', 'Break return', 'hand', 'on', 'restLength', 'Break return', true),
      ]),
      part('slide-confirm', 'slider'),
      part('close-action', 'close'),
    ]),
  ]);
  const step = (id: string, label: string, column: string, offset = '', duration = '') =>
    part('milestone', id, {
      label: duration ? label.replace(/ \d+m$/, '') : label,
      column,
      clock: true,
      offset,
      duration,
      appendLength: !!duration,
    });
  const info = samples[6]?.[1] ?? [];
  const dashboard = part('board', 'dashboard', { label: 'Today', ...page }, [
    part('top-nav', 'top', { label: 'Time', filter: true, showTools: true }),
    part('quick-links', 'shortcuts', { label: 'Time shortcuts' }, [
      part('quick-link', 'missed', { label: 'Missed punches', column: 'missing', notice: 'to fix' }),
      part('quick-link', 'approve', { label: 'Approve timecard', glyph: 'checkCircle' }),
    ]),
    part('layout', 'where', { label: 'Status and location', direction: 'row', gap: 'close' }, [
      part('badge', 'current', { label: 'On the clock', size: 'md', dot: true }),
      part('text', 'location', { column: 'place', style: 'label' }),
    ]),
    part('layout', 'until', { label: 'Until meal', gap: 'close' }, [
      part('big-value', 'remaining', {
        metric: 'difference',
        fromHour: 'beginShift',
        toHour: 'mealHour',
        subtract: 'elapsed',
      }),
      part('text', 'time', { column: 'mealHour', format: 'clock', prefix: 'Until meal ·', muted: true }),
    ]),
    part('segments', 'switch', { label: 'Show the day', first: 'Schedule', second: 'Recorded', locked: true }),
    part('milestones', 'planned', { label: 'Today', completed: 1 }, [
      step('first', 'In', 'beginShift'),
      step('now', 'Now', 'beginShift', 'elapsed'),
      step('lunch', info[0] ?? 'Meal', 'mealHour', '', 'mealLength'),
      step('pause', info[2] ?? 'Break', 'restHour', '', 'restLength'),
      step('last', 'Out', 'finishShift'),
    ]),
    part('section-header', 'pay', { label: 'Pay periods', tool: 'All periods' }),
    part('sequence-rail', 'rail', {
      label: 'Pay periods',
      source: 'periods',
      record: '2',
      ...bounds,
      caption: 'caption',
      locked: true,
    }),
    part('section-header', 'coming', { label: 'This week and next' }),
    part(
      'timeline',
      'days',
      { source: 'events', date: 'day', flag: 'status', flagValue: 'Missing out punch', inset: true },
      [
        part('timeline-entry', 'row', { tappable: true }, [
          part('entry-title', 'name', { column: 'title' }),
          part('entry-subtitle', 'span', { column: 'start', until: 'end', prefix: 'In', fallback: 'Full day' }),
          part('entry-badge', 'status-label', {
            column: 'status',
            tone: 'success',
            match: 'Missing out punch',
            matchTone: 'danger',
          }),
          part('entry-value', 'hours', {
            column: 'start',
            format: 'duration',
            until: 'end',
            otherwise: 'length',
            fallback: '—',
          }),
        ]),
      ],
    ),
    part('fab', 'floating', { label: 'On the clock', column: 'elapsed', spoken: 'On the clock', tone: 'positive' }),
    part('nav-pill', 'bottom'),
  ]);
  return { layers: [shift, dashboard], tables: [plan, periods, calendar], selected: shift.id };
}
