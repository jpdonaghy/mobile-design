// The two pages are input to the editor, never widgets in its palette. This
// document also names the fields used by the local request-history adapter.
import { layer as part, newStep, type Layer } from './catalog.ts';
import type { Field, Table } from './model.ts';

// The gallery supplies sample cells only when loading the worked example.
// The editor owns these tables, their fields and all references to them.
export function sampleTables(samples: string[][][] = []): Table[] {
  const table = (id: string, name: string, fields: Field[], rows: string[][] = []): Table => ({
    id,
    name,
    fields,
    rows: rows.map((row) => Object.fromEntries(fields.map((f, i) => [f.id, row[i] ?? '']))),
  });
  return [
    table(
      'policies',
      'Balance policies',
      [
        { id: 'policy', name: 'Policy', type: 'text' },
        { id: 'balance', name: 'Available hours', type: 'number' },
      ],
      samples[0],
    ),
    table(
      'log',
      'Requests',
      [
        { id: 'day', name: 'Date', type: 'date' },
        { id: 'leave', name: 'Policy', type: 'text' },
        { id: 'part', name: 'Duration', type: 'text' },
        { id: 'status', name: 'Status', type: 'text' },
        { id: 'hours', name: 'Hours', type: 'number' },
      ],
      samples[1],
    ),
  ];
}

// These are the five bindings the Time Off adapter supplies. Each picker
// inserts an ordinary Field with one inspected control, just like the starter.
export const inputs = [
  { key: 'from', name: 'Start date', type: 'date-picker' },
  { key: 'to', name: 'End date', type: 'date-picker' },
  { key: 'kind', name: 'Request type', type: 'select-field' },
  { key: 'duration', name: 'Duration', type: 'choice-group' },
  { key: 'comment', name: 'Comment', type: 'text-input' },
];
export function boundField(key: string, id: string, childId = id + '-control') {
  const { name, type } = inputs.find((input) => input.key === key)!;
  return part('field-shell', id, { label: name, required: key !== 'comment' }, [
    part(type, childId, key === 'to' ? { key, after: 'from', waiting: 'Choose a start date first.' } : { key }),
  ]);
}

export function emptyPages(): Layer[] {
  return [
    part('screen', 'balances', { label: 'Balances' }, [
      part('top-nav', 'top', { label: 'Time off', fixed: true, filter: true, showTools: true }),
      part('nav-pill', 'bottom', { fixed: true }),
    ]),
    part('modal', 'request', { adapter: 'absence', label: 'Request time off', toast: 'Request sent' }, [
      part('steps', 'steps', {}, [
        ...['first', 'second', 'third'].map((id, i) => ({ ...newStep(id), label: 'Step ' + (i + 1) })),
      ]),
    ]),
  ];
}

export function timeOff(): Layer[] {
  const screen = part('screen', 'balances', { label: 'Balances' }, [
    part('top-nav', 'top', { label: 'Time off', fixed: true, filter: true, showTools: true }),
    part('section-header', 'heading', { label: 'Balances as of' }),
    part('sequence-rail', 'rail', {
      label: 'Balances as of', today: 'Today', firstValue: 'Dec 11', end: 'Year end', secondValue: 'Dec 31',
      custom: 'Custom', prompt: 'Choose date',
    }),
    part(
      'layout',
      'distribution',
      { label: 'Hours by type', direction: 'row', repeat: 'policies', weight: 'balance', gap: 'none' },
      [part('shape', 'portion', { shape: 'bar' })],
    ),
    part('layout', 'legend', { label: 'Leave balances', repeat: 'policies', gap: 'none' }, [
      part('layout', 'key-row', { label: 'Leave type', direction: 'row', inset: 'md' }, [
        part('shape', 'key-dot'),
        part('text', 'name', { column: 'policy' }),
        part('text', 'hours', { column: 'balance', suffix: 'hours', style: 'strong', hug: true }),
      ]),
    ]),
    part('action-row', 'start', { label: 'Request time off', sub: 'Choose your dates and ask for time away.' }),
    part('section-header', 'history-heading', { label: 'Request history' }),
    part('range-picker', 'history'),
    part('timeline', 'requests', { label: 'No requests', source: 'log', date: 'day', range: 'history' }, [
      part('timeline-entry', 'entry', { tappable: true }, [
        part('entry-title', 'entry-name', { column: 'leave' }),
        part('entry-subtitle', 'entry-detail', { column: 'part' }),
        part('entry-badge', 'entry-status', {
          column: 'status',
          tone: 'warning',
          match: 'Approved',
          matchTone: 'success',
        }),
        part('entry-value', 'entry-hours', { column: 'hours', format: 'hours' }),
      ]),
    ]),
    part('nav-pill', 'bottom', { fixed: true }),
  ]);
  const next = (id: string) => part('button', id, { label: 'Continue', action: 'next' });
  const footer = (id: string, buttons: Layer[] = [next(id + '-next')], row = false) =>
    part('page-footer', id + '-footer', { direction: row ? 'row' : 'column' }, buttons);
  const modal = part(
    'modal',
    'request',
    { adapter: 'absence', label: 'Request time off', toast: 'Request sent' },
    [
      part('steps', 'steps', {}, [
        part('step', 'dates', { label: 'Dates', ask: 'When do you need time off?', help: 'Choose your dates.' }, [
          {
            ...boundField('from', 'start-field', 'from'),
            help: 'Balances use the start date.',
            error: 'Choose a start date',
          },
          boundField('to', 'end-field', 'to'),
          footer('dates'),
        ]),
        part(
          'step',
          'type-step',
          { label: 'Request type', ask: 'What kind of time off?', help: 'Choose the kind of leave.' },
          [
            {
              ...boundField('kind', 'type-field', 'kind'),
              error: 'Choose a request type',
              children: [
                part('select-field', 'kind', {
                  key: 'kind',
                  source: 'policies',
                  option: 'policy',
                  detail: 'balance',
                  suffix: 'hours',
                  detailLabel: 'Available',
                  prompt: 'Choose a type',
                }),
              ],
            },
            footer('type'),
          ],
        ),
        part(
          'step',
          'length',
          { label: 'Duration', ask: 'How much of each day?', help: 'Choose how it applies to each day.' },
          [boundField('duration', 'length-field', 'duration'), footer('length')],
        ),
        part(
          'step',
          'note',
          { label: 'Comment', ask: 'Anything your manager should know?', help: 'Add a note for your manager.' },
          [
            boundField('comment', 'note-field', 'comment'),
            footer(
              'note',
              [
                part('button', 'skip', { label: 'Skip', action: 'skip', variant: 'ghost', full: false }),
                next('note-next'),
              ],
              true,
            ),
          ],
        ),
        part(
          'step',
          'confirm',
          { label: 'Confirm', ask: 'Confirm your request', help: 'Read it through before you submit.' },
          [
            part('card', 'summary', { label: 'Your request', gap: 'none' }, [
              part('definition-row', 'start-fact', { label: 'Start date', bind: 'from' }),
              part('definition-row', 'end-fact', { label: 'End date', bind: 'to' }),
              part('definition-row', 'kind-fact', { label: 'Request type', bind: 'kind' }),
              part('definition-row', 'duration-fact', { label: 'Duration', bind: 'duration' }),
            ]),
            footer('confirm', [
              part('button', 'again', { label: 'Add another request', variant: 'ghost', action: 'restart' }),
              part('button', 'submit', {
                label: 'Submit request',
                action: 'submit',
                source: 'log',
                writeDate: 'day',
                writeName: 'leave',
                writeDuration: 'part',
                writeHours: 'hours',
                writeStatus: 'status',
                statusLabel: 'Pending',
              }),
            ]),
          ],
        ),
      ]),
    ],
  );
  return [screen, modal];
}
