// Only component and layout controls live here. A feature is a document built
// from these parts. No entry in the palette represents a feature-specific view.
export type Value = string | number | boolean;
// A bound rail gets its labels from rows. Keep the authored fixed choices
// available when an author removes the binding again.
export const fixedRailFields = ['today', 'end', 'custom', 'prompt', 'firstValue', 'secondValue'];
export type Binding =
  | 'count-link'
  | 'related-link'
  | 'role'
  | 'current-field'
  | 'queue'
  | 'approval'
  | 'history-field'
  | 'form-field'
  | 'parent-field'
  | 'answer'
  | 'condition'
  | 'template'
  | 'input'
  | 'table'
  | 'field'
  | 'number'
  | 'date'
  | 'text'
  | 'next-state'
  | 'range'
  | 'record'
  | 'under'
  | 'destination'
  | 'rail'
  | 'segments'
  | 'option-date'
  | 'sum-date'
  | 'sum-number'
  | 'rail-field';
export type Property = {
  binding?: Binding;
  placeholder?: string;
  key: string;
  name: string;
  initial: Value;
  choices?: Record<string, string>;
  max?: number;
  min?: number;
  optional?: boolean;
  // Older documents may omit a property added to an existing component.
  legacyDefault?: boolean;
};
export type Layer = {
  id: string;
  type: string;
  label: string;
  children?: Layer[];
  [key: string]: Value | Layer[] | undefined;
};
const field = (key: string, name: string, initial: string, optional = false): Property => ({
  key,
  name,
  initial,
  optional,
});
const choice = (key: string, name: string, initial: string, choices: Record<string, string>): Property => ({
  key,
  name,
  initial,
  choices,
});
const toggle = (key: string, name: string, initial: boolean): Property => ({ key, name, initial });
const range = (key: string, name: string, initial: number, min = 0, max = 100): Property => ({
  key,
  name,
  initial,
  min,
  max,
});
const label = (initial: string, name = 'Label') => field('label', name, initial);
const spacing = (start: string) =>
  choice('gap', 'Spacing', start, {
    none: 'None',
    bonded: 'Tight',
    close: '8 px',
    related: 'Related',
    grouped: 'Group',
  });
const link = (key: string, name: string, binding: Binding, placeholder: string): Property => ({
  key,
  name,
  binding,
  placeholder,
  initial: '',
});
const source = link('source', 'Table', 'table', 'Choose a table');
const read = link('column', 'Read from', 'field', 'Choose a field');
const badgeTone = { success: 'Success', info: 'Info', warning: 'Warning', danger: 'Danger' };
const box = 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2Z';
const lines = 'M4 6h16M4 12h16M4 18h10';
const column = 'M4 4h16v6H4zM4 14h16v6H4z';
const calendar = 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5';
const circle = 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z';
const tone = choice('tone', 'Tone', 'brand', { brand: 'Brand', positive: 'Positive', warning: 'Warning' });
const additions = (...properties: Property[]) => properties.map((p) => ({ ...p, legacyDefault: true }));
const access = additions(link('availableTo', 'Available to', 'role', 'All preview roles'));
const showWith = { ...link('showWith', 'Show when populated', 'field', 'Always'), legacyDefault: true };
const layout = [
  choice('direction', 'Direction', 'column', { column: 'Column', row: 'Row' }),
  spacing('related'),
  choice('inset', 'Vertical padding', 'none', { none: 'None', sm: 'Small', md: 'Medium' }),
];
type Component = {
  name: string;
  icon: string;
  props: Property[];
  accepts?: string[];
  fixed?: boolean;
  tasks?: string[];
};
const pageData = [source, link('record', 'Show row', 'record', 'Choose a row')];
const dateWindow = [
  link('dateFrom', 'First date', 'date', 'Choose a date'),
  link('dateTo', 'Last date', 'date', 'Choose a date'),
];
const dateRail = link('rail', 'Date range from', 'rail', 'No date rail');
const aggregate = [
  link('sumSource', 'Total intervals from', 'table', 'Use a fixed value'),
  link('sumDate', 'Date', 'sum-date', 'Choose a date field'),
  link('sumStart', 'Start hour', 'sum-number', 'Choose a number'),
  link('sumEnd', 'End hour', 'sum-number', 'Choose a number'),
];
const destination = link('target', 'Open screen', 'destination', 'No navigation');
const route = (key: string, name: string) => link(key, name, 'destination', 'Unlinked');
const condition = [
  link('showIf', 'Show when', 'condition', 'Always'),
  field('equals', 'Equals (blank for any answer)', '', true),
];
const answer = link('answer', 'Answer from', 'answer', 'Use text');
const activityIcons = { clock: 'Clock', coffee: 'Coffee', hand: 'Hand', checkCircle: 'Check' };
const content = [
  'avatar',
  'big-value',
  'activity-note',
  'milestones',
  'week-strip',
  'date-block',
  'layout',
  'text',
  'shape',
  'progress-ring',
  'badge',
  'definition-row',
  'icon',
];
const blocks = [
  ...content,
  'rollup',
  'collection',
  'record-action',
  'instance',
  'card',
  'section-header',
  'sequence-rail',
  'action-row',
  'range-picker',
  'timeline',
  'segments',
  'field',
  'switch',
  'alert',
  'banner',
  'big-number',
  'section-container',
];
export const operators: Record<string, string> = {
  is: 'Is', not: 'Is not', gt: 'Greater than', gte: 'At least', lt: 'Less than', lte: 'At most',
};
const comparison = choice('operator', 'Comparison', 'is', operators);
const secondComparison = choice('andOperator', 'Second comparison', 'is', operators);
const where = [
  link('where', 'Only rows where', 'field', 'All rows'),
  ...additions(comparison),
  field('matches', 'Matches (separate values with |)', '', true),
];
const secondCondition = additions(
  link('andWhere', 'And where', 'field', 'No second condition'),
  secondComparison,
  field('andMatches', 'Also matches (use |)', '', true),
);
// A navigation button's write destination may differ from the record it
// is acting on. Forms can likewise create a child of the current record.
const currentConditions = additions(
  link('where', 'Only allow when', 'current-field', 'Always'),
  comparison,
  field('matches', 'Matches (separate values with |)', '', true),
  link('andWhere', 'And where', 'current-field', 'No second condition'),
  secondComparison,
  field('andMatches', 'Also matches (use |)', '', true),
);
const viewFields = [
  link('groupBy', 'Group by', 'field', 'No groups'),
  link('sortBy', 'Sort by', 'field', 'Table order'),
  toggle('descending', 'Descending order', false),
];
export const components: Record<string, Component> = {
  collection: {
    name: 'Collection',
    icon: column,
    accepts: ['filters', ...content, 'instance', 'card', 'record-action', 'alert', 'banner'],
    props: [
      label('Records', 'Name'),
      source,
      ...where,
      ...secondCondition,
      link('relation', 'Match this field', 'field', 'No parent filter'),
      link('parentKey', 'To screen field', 'parent-field', 'Choose a field'),
      toggle('singleMatch', 'Expect one match per value', false),
      ...viewFields,
      choice('presentation', 'Layout', 'list', {
        list: 'List',
        compare: 'Compare',
        names: 'Names in a line',
      }),
      choice('interaction', 'On row press', 'none', {
        none: 'None',
        open: 'Open',
        multiple: 'Select many',
        selected: 'Show selected rows',
      }),
      destination,
      toggle('beside', 'Show detail beside list on wide screens', false),
      link('nameColumn', 'Row label', 'field', 'Row number'),
      field('empty', 'Empty message', 'No records yet.', true),
      ...additions(
        field('listHeading', 'Heading above results', '', true),
        choice('choiceCount', 'Show for', 'any', {
          any: 'Any selection',
          one: 'One selected row',
          many: 'Multiple selected rows',
        }),
        field('noMatch', 'No search results', '', true),
        link('emptyDetail', 'Empty detail from', 'parent-field', 'No detail'),
        link('otherDetail', 'Other group detail from', 'parent-field', 'Use empty detail'),
        field('failureTitle', 'Search error title', '', true),
        link('failure', 'Search error from', 'parent-field', 'No error'),
        link('limitFrom', 'Selection limit from', 'parent-field', 'Unlimited'),
        field('instructions', 'Selection hint', '', true),
        field('singleHint', 'Single selection hint', '', true),
        field('countLabel', 'After result count', '', true),
        field('hiddenLabel', 'Hidden selections label', '', true),
        field('limitLabel', 'At limit message', '', true),
      ),
      choice('scenario', 'Starting state', 'ready', {
        ready: 'Ready',
        loading: 'Loading',
        empty: 'Empty',
        failed: 'Error',
        offline: 'Offline',
      }),
      spacing('close'),
    ],
  },
  filters: {
    name: 'Collection controls',
    tasks: ['Search', 'Filter', 'Sort'],
    icon: lines,
    props: [
      label('Search', 'Search hint'),
      toggle('searchable', 'Show search', true),
      link('searchField', 'Search in', 'field', 'All fields'),
      link('facet', 'Filter by', 'field', 'No filter'),
      field('allLabel', 'All option', 'All'),
      ...additions(
        toggle('segmented', 'Use segments without All', false),
        field('firstGroup', 'First segment', '', true),
        link('refineBy', 'Further filter by', 'field', 'No further filter'),
        field('refineLabel', 'Filter label', 'Group'),
        link('calendarDate', 'Filter dates in', 'date', 'No calendar'),
        link('calendarAnchor', 'Start week from', 'parent-field', 'Choose a date'),
        link('calendarWork', 'Marked dates from', 'parent-field', 'No marks'),
        link('calendarTitle', 'Range title from', 'parent-field', 'No title'),
        field('markedLabel', 'Marked days', 'Scheduled'),
        field('anchorLabel', 'Reference day', 'Selected'),
        field('availableLabel', 'Available dates', 'Available'),
      ),
      toggle('sortable', 'Show sort control', false),
    ],
  },
  avatar: {
    name: 'Avatar',
    icon: circle,
    props: [
      label('Name'),
      field('port', 'Input name', '', true),
      link('column', 'Initials from', 'field', 'Use name'),
      ...additions(choice('diameter', 'Size', 'regular', { regular: '36', large: '40' })),
    ],
  },
  rollup: {
    name: 'Calculated total',
    icon: box + 'M7 12h10m-5-5v10',
    props: [
      label('Total'),
      source,
      ...where,
      ...additions(link('relation', 'Related to this record by', 'related-link', 'Whole table')),
      link('amountField', 'Sum', 'number', 'Count rows'),
      link('factorTable', 'Also count rows in', 'table', 'No multiplier'),
      link('unitCost', 'Add for each row', 'number', 'Choose a rate'),
      choice('display', 'Format', 'number', { number: 'Number', usd: 'Dollars' }),
      field('unit', 'Suffix', '', true),
      choice('style', 'Size', 'headline', { headline: 'Headline', line: 'Row' }),
    ],
  },
  'record-action': {
    name: 'Record action',
    tasks: ['Update', 'Delete', 'Undo'],
    icon: box + 'M8 12l3 3 5-6',
    props: [
      label('Apply'),
      ...access,
      source,
      choice('scope', 'Act on', 'row', {
        row: 'Current row',
        selected: 'Selected rows',
        all: 'All matching rows',
      }),
      ...where,
      ...secondCondition,
      choice('effect', 'Change', 'set', {
        set: 'Set value',
        exclusive: 'Choose one',
        remove: 'Delete',
        notice: 'Show message',
      }),
      link('property', 'Field to update', 'field', 'Choose a field'),
      field('setValue', 'New value', 'Done', true),
      ...additions(link('reviewQueue', 'Approval queue', 'queue', 'No approval required')),
      ...additions(link('approvalAction', 'Approval action', 'approval', 'Choose the approval action')),
      ...additions(
        link('routeAction', 'Forward for another review', 'approval', 'Single review'),
        link('reasonAction', 'Decision requiring an answer', 'approval', 'No answer required'),
        link('historyTable', 'Decision history', 'table', 'No history'),
        link('historyParent', 'Save record ID in', 'history-field', 'Choose a field'),
        link('historyResult', 'Save decision in', 'history-field', 'Choose a field'),
        link('historyReason', 'Save answer in', 'history-field', 'Choose a field'),
        link('historyActor', 'Save reviewer in', 'history-field', 'No reviewer column'),
        field('reasonLabel', 'Required answer label', '', true),
      ),
      field('otherValue', 'Other rows', '', true),
      link('messageField', 'Show value from', 'field', 'Use message'),
      link('limitField', 'Check total of', 'number', 'No total limit'),
      field('ceiling', 'Maximum total', '', true),
      link('countTable', 'Check row count in', 'table', 'No requirement'),
      ...additions(link('countRelation', 'Related to this record by', 'count-link', 'Whole table')),
      link('minRows', 'Minimum count from', 'number', 'At least one row'),
      toggle('checkOverlap', 'Block overlapping intervals', false),
      ...additions(link('overlapGroup', 'Only within the same', 'field', 'All records')),
      link('dayField', 'Day', 'field', 'Choose a day'),
      link('startField', 'Start', 'number', 'Choose a time or number'),
      link('endField', 'End', 'number', 'Choose a time or number'),
      link('statusField', 'Check rows where', 'field', 'Choose a field'),
      field('reserved', 'Occupied values (use |)', 'Busy'),
      ...additions(field('overlapLabel', 'Show status as when blocked', '', true)),
      choice('pair', 'Related row', 'none', {
        none: 'None',
        choose: 'Choose from list',
        linked: 'Follow saved choice',
      }),
      link('pairField', 'Offer rows where', 'field', 'Choose a field'),
      field('pairValue', 'Matches', '', true),
      link('pairName', 'Unique option label', 'field', 'Choose a field'),
      link('pairWrite', 'Saved choice field', 'field', 'Choose a field'),
      field('pairSet', 'New value for the related row', '', true),
      field('blocked', 'When unavailable', 'Check your entries.', true),
      field('confirm', 'Confirmation question', '', true),
      choice('response', 'Simulate', 'instant', {
        instant: 'Immediate',
        slow: 'Delay',
        fail: 'Fail once',
        offline: 'Offline once',
      }),
      field('toast', 'Success message', 'Updated', true),
      toggle('undoable', 'Offer Undo', true),
      choice('variant', 'Variant', 'primary', {
        primary: 'Primary',
        ghost: 'Ghost',
        destructive: 'Destructive',
      }),
      toggle('closeAfter', 'Return after success', false),
    ],
  },
  split: {
    name: 'Split screen',
    icon: box + 'M12 4v16',
    fixed: true,
    accepts: ['list-pane', 'detail-pane'],
    props: [
      label('Split screen', 'Name'),
      ...pageData,
      link('date', 'Date of each record', 'date', 'Choose a date field'),
      choice('cover', 'Open cover on', 'detail', { list: 'List', detail: 'Detail' }),
    ],
  },
  'list-pane': {
    name: 'List pane',
    icon: lines,
    accepts: ['pane-nav', 'range-nav', 'date-list'],
    props: [label('List', 'Name')],
  },
  'detail-pane': {
    name: 'Detail pane',
    icon: box,
    accepts: ['pane-title', 'panel'],
    props: [label('Detail', 'Name'), field('back', 'Back label', 'Back')],
  },
  'pane-nav': {
    name: 'Top nav',
    icon: box + 'M3 10h18',
    props: [
      label('Title', 'Title'),
      field('initials', 'Initials', '', true),
      field('home', 'Return to starting date', '', true),
    ],
  },
  'range-nav': {
    name: 'Range navigation',
    icon: calendar,
    props: [
      label('Ranges', 'Accessible name'),
      ...pageData,
      ...dateWindow,
      range('limit', 'Number of ranges (0 shows all)', 0, 0, 12),
    ],
  },
  'date-list': {
    name: 'Date list',
    icon: lines,
    accepts: ['entry-title', 'entry-subtitle', 'entry-badge', 'entry-value'],
    props: [
      label('Dates', 'Accessible name'),
      dateRail,
      field('empty', 'Title without a record', '', true),
      field('emptySub', 'Subtitle without a record', '', true),
    ],
  },
  'pane-title': {
    name: 'Date heading',
    icon: lines,
    props: [
      label('Details', 'Fallback title'),
      link('requires', 'Show badge with', 'field', 'Always'),
      field('badge', 'Badge', '', true),
      field('current', 'Badge on starting date', '', true),
    ],
  },
  panel: {
    name: 'Card',
    icon: box,
    accepts: [
      'panel-title',
      'entry-title',
      'entry-value',
      'entry-subtitle',
      'event-list',
      'empty-state',
      'fact',
    ],
    props: [
      label('Card', 'Name'),
      choice('size', 'Height', 'fit', { fit: 'Fit content', fill: 'Fill space' }),
      link('requires', 'Show only with', 'field', 'Always'),
      field('empty', 'Title without a record', '', true),
      field('emptySub', 'Subtitle without a record', '', true),
      field('unit', 'Value suffix', '', true),
    ],
  },
  'panel-title': { name: 'Heading', icon: lines, props: [label('Heading')] },
  'event-list': {
    name: 'Step list',
    icon: lines,
    accepts: ['event-step'],
    props: [
      label('Steps', 'Accessible name'),
      link('start', 'Start hour', 'number', 'Choose a field'),
      link('end', 'End hour', 'number', 'Choose a field'),
    ],
  },
  'event-step': {
    name: 'Step label',
    icon: circle,
    props: [
      label('Step'),
      field('note', 'Supporting label', '', true),
      link('column', 'Time from', 'number', 'Use status'),
      field('status', 'Status', '', true),
      choice('when', 'Show', 'always', {
        always: 'Always',
        current: 'Starting date',
        duration: 'Duration ≥',
        end: 'End ≥',
      }),
      range('threshold', 'Hours', 0, 0, 24),
      choice('progress', 'On starting date', 'next', { past: 'Done', current: 'Current', next: 'Upcoming' }),
    ],
  },
  'empty-state': {
    name: 'Empty state',
    icon: calendar,
    props: [
      label('No records', 'No record'),
      field('message', 'Record without a value', '', true),
      link('unless', 'Hide when filled', 'field', 'Always show'),
    ],
  },
  fact: {
    name: 'Definition row',
    icon: lines,
    props: [
      label('Label'),
      choice('art', 'Icon', 'none', { none: 'None', pin: 'Location', work: 'Work', calendar: 'Calendar' }),
      field('value', 'Value', '', true),
      link('column', 'Read from', 'field', 'Use value'),
    ],
  },
  board: {
    name: 'Screen',
    icon: box,
    fixed: true,
    accepts: [
      'top-nav',
      ...blocks,
      'question',
      'button',
      'nav-pill',
      'quick-links',
      'activity-list',
      'action-stack',
      'fab',
    ],
    props: [label('Screen', 'Name'), ...pageData, toggle('underStatus', 'Start below status bar', true)],
  },
  'quick-links': {
    name: 'Quick links',
    icon: box,
    accepts: ['quick-link'],
    props: [label('Shortcuts', 'Accessible name')],
  },
  'quick-link': {
    name: 'Quick link',
    icon: circle,
    props: [
      label('Shortcut'),
      choice('glyph', 'Icon', 'clock', {
        ...activityIcons,
        download: 'Download',
        pendingActions: 'Pending actions',
      }),
      ...[source, ...where, toggle('countRows', 'Show matching count', false)].map((p) => ({
        ...p,
        legacyDefault: true,
      })),
      range('count', 'Count', 0, 0, 99),
      link('column', 'Count from', 'number', 'Use count'),
      field('notice', 'Count description', '', true),
      destination,
      ...additions(link('manyTarget', 'Open for multiple matches', 'destination', 'Use the same screen')),
    ],
  },
  'big-value': {
    name: 'Big value',
    icon: box,
    props: [
      label('—', 'Value when empty'),
      choice('metric', 'Display', 'literal', { literal: 'Text', difference: 'Interval', elapsed: 'Timer' }),
      link('fromHour', 'Start hour', 'number', 'Choose a field'),
      link('toHour', 'End hour', 'number', 'Choose a field'),
      link('subtract', 'Subtract minutes', 'number', 'None'),
      toggle('seconds', 'Show running seconds', true),
    ],
  },
  'activity-note': {
    name: 'Latest event',
    icon: lines,
    props: [label('No events', 'Before first event'), field('prefix', 'Prefix', 'Last event', true)],
  },
  'activity-list': {
    name: 'Activity list',
    icon: lines,
    accepts: ['activity-row'],
    props: [label('No activity yet', 'Empty message')],
  },
  'activity-row': {
    name: 'List row',
    icon: lines,
    props: [
      label('Event', 'Name'),
      choice('leading', 'Leading icon', 'bare', { bare: 'Bare', tile: 'Tile', none: 'None' }),
      choice('title', 'Title', 'event', { event: 'Action', state: 'New state' }),
      toggle('timestamp', 'Show time', true),
    ],
  },
  'action-stack': {
    name: 'Action stack',
    icon: lines,
    accepts: ['action-state', 'slide-confirm', 'close-action'],
    props: [label('Actions', 'Name'), link('startHour', 'Start clock at', 'number', 'First planned action')],
  },
  'action-state': {
    name: 'State',
    icon: circle,
    accepts: ['transition'],
    props: [
      label('New state', 'Status'),
      choice('tone', 'Badge tone', 'neutral', { neutral: 'Neutral', ...badgeTone }),
      choice('timer', 'Timer', 'stopped', {
        stopped: 'Hold total',
        running: 'Add to total',
        temporary: 'Time in state',
      }),
    ],
  },
  transition: {
    name: 'Action',
    icon: circle,
    props: [
      label('Action'),
      choice('glyph', 'Icon', 'clock', activityIcons),
      link('nextState', 'Next state', 'next-state', 'Choose a state'),
      choice('timing', 'Record at', 'now', { now: 'Now', planned: 'Planned hour', after: 'After minutes' }),
      link('moment', 'Hour', 'number', 'Choose a field'),
      link('delay', 'Minutes', 'number', 'Choose a field'),
      field('toast', 'Confirmation before time', '', true),
    ],
  },
  'slide-confirm': {
    name: 'Slide confirm',
    icon: box + 'M6 12h10m-3-3 3 3-3 3',
    props: [label('Slide to', 'Instruction prefix'), field('records', 'Time prefix', 'Records', true)],
  },
  'close-action': {
    name: 'Icon button',
    icon: circle + 'M9 9l6 6m0-6-6 6',
    props: [label('Close', 'Accessible name'), field('cancel', 'Cancel choice label', 'Cancel')],
  },
  fab: {
    name: 'Floating button',
    icon: circle,
    props: [
      label('Open'),
      link('column', 'Minutes from', 'number', 'Use label'),
      field('spoken', 'Accessible prefix', '', true),
      choice('tone', 'Dot', 'none', { none: 'None', positive: 'Positive', muted: 'Muted' }),
      destination,
    ],
  },
  sheet: {
    name: 'Sheet',
    icon: box,
    fixed: true,
    accepts: ['sheet-header', ...blocks, 'question', 'button', 'binary-choice', 'sheet-actions'],
    props: [
      label('Sheet', 'Name'),
      link('under', 'Screen underneath', 'under', 'No background screen'),
      ...pageData,
      ...dateWindow,
      choice('height', 'Height', 'fit', { fit: 'Fit content', full: 'Full' }),
      toggle('gutters', 'Group with screen padding', true),
    ],
  },
  'full-page': {
    name: 'Full-screen modal',
    icon: box,
    fixed: true,
    accepts: [...blocks, 'question', 'button'],
    props: [
      label('Modal', 'Name'),
      ...pageData,
      ...dateWindow,
      field('title', 'Title', 'Details'),
      ...additions(link('titleColumn', 'Title from', 'field', 'Use title')),
      { ...link('subtitleColumn', 'Subtitle from', 'field', 'Use subtitle'), legacyDefault: true },
      ...additions(
        link('subStart', 'Append start time', 'number', 'No time range'),
        link('subEnd', 'End time', 'number', 'Choose a field'),
        route('closeTarget', 'On close'),
      ),
      field('sub', 'Subtitle', '', true),
      field('badge', 'Badge', '', true),
      link('badgeColumn', 'Badge from', 'field', 'Use badge'),
    ],
  },
  'sheet-header': {
    name: 'Sheet header',
    icon: lines,
    props: [
      label('Details', 'Title'),
      link('column', 'Title date', 'date', 'Use title'),
      ...additions(link('titleColumn', 'Title from', 'field', 'Use title')),
      { ...link('badgeColumn', 'Badge from', 'field', 'Use badge'), legacyDefault: true },
      { ...link('subtitleColumn', 'Subtitle from', 'field', 'Use subtitle'), legacyDefault: true },
      field('sub', 'Subtitle', '', true),
      field('badge', 'Badge', '', true),
      choice('tone', 'Badge tone', 'default', { default: 'Default', ...badgeTone }),
    ],
  },
  'date-block': {
    name: 'Date block',
    icon: calendar,
    props: [
      label('Day', 'Name'),
      link('column', 'Date from', 'date', 'Choose a date'),
      ...additions(link('fallbackSymbol', 'Icon when date is missing', 'field', 'No icon')),
      ...additions(choice('appearance', 'Appearance', 'calendar', { calendar: 'By date', quiet: 'Quiet' })),
    ],
  },
  'week-strip': {
    name: 'Week strip',
    icon: calendar,
    props: [
      label('Week', 'Accessible name'),
      link('anchorDate', 'Week containing', 'date', 'Choose a date'),
      link('markedDate', 'Mark dates in this table', 'date', 'No marks'),
      field('markLabel', 'Mark label', 'Scheduled'),
      choice('highlight', 'Selected day', 'add', { add: 'Added', remove: 'Removed', none: 'No change' }),
      field('changeLabel', 'Change label', 'Added'),
      ...additions(
        link('otherDate', 'Opposite change on', 'date', 'None'),
        link('optionTable', 'Selected dates in', 'table', 'None'),
        link('optionDate', 'Date of choice', 'option-date', 'Choose a date'),
        field('otherLabel', 'Other change label', 'Removed'),
        field('optionsLabel', 'Alternative dates label', 'One of these'),
      ),
    ],
  },
  milestones: {
    name: 'Step list',
    icon: lines,
    accepts: ['milestone'],
    props: [
      label('Steps', 'Accessible name'),
      { ...choice('layout', 'Layout', 'list', { list: 'List', segments: 'Segments' }), legacyDefault: true },
      ...additions(
        link('stopColumn', 'Stopped status from', 'field', 'Keep active'),
        toggle('upcoming', 'All steps upcoming', false),
      ),
      {
        ...link('stepColumn', 'Current step (from 1)', 'number', 'Use completed steps'),
        legacyDefault: true,
      },
      range('completed', 'Completed steps', 0, 0, 7),
    ],
  },
  milestone: {
    name: 'Step label',
    icon: lines,
    props: [
      label('Step'),
      showWith,
      field('status', 'Status', '', true),
      link('column', 'Read status', 'field', 'Use status'),
      toggle('clock', 'Format as clock time', false),
      link('offset', 'Add minutes', 'number', 'No offset'),
      link('duration', 'Range length in minutes', 'number', 'Single time'),
      toggle('appendLength', 'Include duration in label', false),
      toggle('required', 'Flag missing value', false),
    ],
  },
  'binary-choice': {
    name: 'Binary choice',
    icon: circle,
    props: [
      label('Question', 'Question'),
      field('first', 'First option', 'Yes'),
      field('second', 'Second option', 'No'),
      field('error', 'Missing answer', 'Choose an answer'),
      toggle('divider', 'Divider', false),
    ],
  },
  'sheet-actions': {
    name: 'Sheet actions',
    icon: box,
    props: [
      label('Done', 'Primary action'),
      choice('behavior', 'On press', 'none', {
        none: 'None',
        close: 'Close',
        save: 'Save row',
        confirm: 'Validate & confirm',
      }),
      field('counter', 'Count label', 'answered'),
      link('clearField', 'Clear on save', 'field', 'Keep other fields'),
      field('secondary', 'Secondary action', '', true),
      link('copyFrom', 'Copy value from', 'number', 'No value'),
      link('copyTo', 'Write to', 'number', 'Choose a number'),
      toggle('clock', 'Format as clock time', false),
      field('toast', 'Confirmation message', '', true),
    ],
  },
  'big-number': {
    name: 'Big number',
    icon: box,
    props: [
      label('Total', 'Kicker'),
      toggle('showRange', 'Use date range as kicker', false),
      field('amount', 'Value', '0'),
      ...aggregate,
    ],
  },
  'section-container': {
    name: 'Section container',
    icon: box,
    accepts: ['list-row'],
    props: [label('Rows', 'Name')],
  },
  'list-row': {
    name: 'List row',
    icon: lines,
    props: [
      label('Row', 'Title'),
      field('sub', 'Subtitle', '', true),
      field('amount', 'Value', '', true),
      toggle('tappable', 'Show as tappable', false),
      ...aggregate,
      choice('portion', 'Date window', 'all', { all: 'All', first: 'Week 1', second: 'Week 2' }),
      toggle('showRange', 'Use date range as title', false),
    ],
  },
  screen: { name: 'Screen', icon: box, props: [label('Screen', 'Name')], fixed: true, accepts: blocks },
  'top-nav': {
    name: 'Top nav',
    icon: box + 'M3 10h18',
    props: [
      label('Title', 'Title'),
      toggle('filter', 'Filter tool', false),
      toggle('showTools', 'Show unlinked gallery tools', false),
      route('accountTarget', 'Account'),
      route('filterTarget', 'Filters'),
      route('searchTarget', 'Search'),
      route('todoTarget', 'To-dos'),
      route('assistantTarget', 'Assistant'),
    ],
  },
  'nav-pill': {
    name: 'Nav pill',
    icon: 'M7 7h10a5 5 0 1 1 0 10H7A5 5 0 0 1 7 7ZM8 12h.2M12 12h.2M16 12h.2',
    props: [
      label('Navigation', 'Name'),
      choice('active', 'Active destination', 'time', {
        home: 'Home',
        pay: 'Pay',
        savings: 'Savings',
        time: 'Time',
        team: 'Team',
      }),
      ...['Home', 'Pay', 'Savings', 'Time', 'Team', 'Settings'].map((name) =>
        route(name.toLowerCase() + 'Target', name),
      ),
    ],
  },
  'section-header': {
    name: 'Section header',
    icon: 'M4 6v12M14 6v12M4 12h10M18 9h3v7',
    props: [
      label('Section title', 'Title'),
      choice('level', 'Level', 'h2', { h2: 'Heading', h3: 'Subheading' }),
      link('column', 'Read from', 'field', 'Use title'),
      field('tool', 'Action label', '', true),
      route('toolTarget', 'Open screen'),
    ],
  },
  'sequence-rail': {
    name: 'Sequence rail',
    icon: 'm6 8-4 4 4 4m12-8 4 4-4 4M9 12h6',
    props: [
      label('Periods', 'Accessible name'),
      ...pageData,
      ...dateWindow,
      link('caption', 'Caption', 'field', 'Choose a field'),
      toggle('pin', 'Pin under navigation', false),
      toggle('locked', 'Keep initial selection', false),
      field('tool', 'Action label', '', true),
      route('toolTarget', 'Open screen'),
      field('today', 'First caption', '', true),
      field('firstValue', 'First value', ''),
      field('end', 'Second caption', '', true),
      field('secondValue', 'Second value', ''),
      field('custom', 'Third caption', '', true),
      field('prompt', 'Third value', '', true),
    ],
  },
  'action-row': {
    name: 'Action row',
    icon: box + 'M7 9h6M7 14h4m4-4 2 2-2 2',
    props: [
      label('Start a task', 'Title'),
      field('sub', 'Subtitle', 'Choose an option.', true),
      field('cta', 'Action label', 'Start'),
      choice('art', 'Artwork', 'calendar', { calendar: 'Calendar', clock: 'Clock', chart: 'Chart' }),
      choice('variant', 'Variant', 'compact', { compact: 'Compact', card: 'Card', footer: 'Footer' }),
      choice('action', 'On press', 'open', { open: 'Open', none: 'None', confirm: 'Confirmation' }),
      destination,
      dateRail,
      link('railStatus', 'Subtitle field', 'rail-field', 'Use subtitle'),
      ...aggregate,
      field('suffix', 'Unit', '', true),
      link('settledField', 'Complete when filled', 'field', 'Use initial state'),
      toggle('settled', 'Initially complete', false),
      field('doneTitle', 'Completed title', 'Complete'),
      field('doneSub', 'Completed subtitle', '', true),
      field('undoLabel', 'Reverse action', 'Undo'),
    ],
  },
  'range-picker': {
    name: 'Range picker',
    icon: 'M2 12h4m4 0h4m4 0h4M6 9h4v6H6zM14 9h4v6h-4z',
    props: [
      label('Today', 'Anchor'),
      range('from', 'Months before', 3, 0, 12),
      range('to', 'Months after', 6, 0, 12),
      toggle('labels', 'Show stop labels', true),
    ],
  },
  timeline: {
    name: 'Timeline',
    icon: 'M6 4v16M10 6h10m-10 6h7m-7 6h10',
    accepts: ['timeline-entry'],
    props: [
      source,
      link('date', 'Group by day', 'date', 'Choose a date field'),
      link('range', 'Filter dates with', 'range', 'No filter'),
      dateRail,
      link('segments', 'Filter with', 'segments', 'No segments'),
      choice('filterMode', 'Second segment', 'match', { match: 'Matching rows', empty: 'Days without rows' }),
      field('alternate', 'Second empty message', 'No matches'),
      link('flag', 'Attention field', 'field', 'None'),
      field('flagValue', 'Flag when equal to', '', true),
      toggle('months', 'Show month headings', true),
      toggle('inset', 'Keep screen gutters', false),
      label('Nothing to show', 'Empty message'),
    ],
  },
  'timeline-entry': {
    name: 'Entry',
    icon: lines,
    accepts: ['entry-title', 'entry-subtitle', 'entry-badge', 'entry-value'],
    props: [
      toggle('tappable', 'Show as tappable', false),
      destination,
      link('alternateTarget', 'Flagged rows open', 'destination', 'Use same screen'),
      link('requires', 'Open only with', 'field', 'All rows'),
      { ...toggle('hideUnavailable', 'Hide unavailable chevrons', false), legacyDefault: true },
    ],
  },
  'entry-title': { name: 'Title', icon: lines, props: [read] },
  'entry-subtitle': {
    name: 'Subtitle',
    icon: lines,
    props: [
      read,
      link('until', 'End hour', 'number', 'Use field as written'),
      field('prefix', 'Open interval prefix', '', true),
      field('fallback', 'When no start', '', true),
      toggle('hideFlagged', 'Hide on flagged rows', false),
    ],
  },
  'entry-badge': {
    name: 'Badge',
    icon: box,
    props: [
      read,
      choice('tone', 'Tone', 'info', badgeTone),
      field('match', 'When the value equals', '', true),
      choice('matchTone', 'Use this tone', 'success', badgeTone),
      ...additions(toggle('revealSubmitted', 'Bring submitted status into view', false)),
    ],
  },
  'entry-value': {
    name: 'Value',
    icon: lines,
    props: [
      read,
      choice('format', 'Format', 'plain', { plain: 'As written', hours: 'Hours', duration: 'Interval' }),
      link('until', 'End hour', 'number', 'Choose a number'),
      link('otherwise', 'Fallback field', 'number', 'None'),
      field('fallback', 'Missing value', '', true),
    ],
  },
  instance: {
    name: 'Linked composition',
    icon: box + 'M8 8h8v8H8z',
    accepts: ['argument'],
    props: [
      label('Linked composition', 'Name'),
      link('template', 'Original', 'template', 'Choose a card or layout'),
      choice('elevation', 'Elevation', 'inherit', {
        inherit: 'Inherit',
        flat: 'Flat',
        soft: 'Soft',
        raised: 'Raised',
      }),
      ...condition,
    ],
  },
  argument: {
    name: 'Input override',
    icon: lines,
    props: [
      link('input', 'Input', 'input', 'Choose an input'),
      field('label', 'Replacement label', '', true),
      field('value', 'Replacement value', '', true),
      link('column', 'Field from this row', 'field', 'Use text or answer'),
      answer,
    ],
  },
  card: {
    name: 'Card',
    icon: box,
    accepts: content,
    props: [
      label('Card', 'Composition name'),
      showWith,
      toggle('reusable', 'Show in Add', false),
      choice('elevation', 'Elevation', 'soft', { flat: 'Flat', soft: 'Soft', raised: 'Raised' }),
      ...layout,
    ],
  },
  layout: {
    name: 'Layout',
    icon: column,
    accepts: blocks,
    props: [
      label('Layout', 'Composition name'),
      showWith,
      ...additions(toggle('whenListsEmpty', 'Only when sibling collections are empty', false)),
      ...additions(link('stackFor', 'Stack for multiple selections in', 'table', 'Keep direction')),
      { ...toggle('tinted', 'Tinted background', false), legacyDefault: true },
      toggle('reusable', 'Show in Add', false),
      ...layout,
      ...additions(
        toggle('alignTop', 'Align row contents to top', false),
        choice('ruleAbove', 'Divider above', 'none', {
          none: 'None',
          full: 'Full width',
          inset: 'After leading item',
        }),
      ),
      link('repeat', 'Repeat rows from', 'table', 'No repetition'),
      choice('scope', 'Show', 'all', { all: 'All rows', first: 'First row', last: 'Last row' }),
      link('weight', 'Size by', 'number', 'Equal widths'),
    ],
  },
  text: {
    name: 'Text',
    icon: 'M4 5h16M4 5v3m16-3v3M12 5v14m-4 0h8',
    props: [
      label('Text', 'Text'),
      showWith,
      field('port', 'Input name', '', true),
      link('column', 'Read from', 'field', 'Use text'),
      choice('format', 'Format', 'plain', {
        plain: 'As written',
        hours: 'Hours',
        usd: 'Dollars',
        span: 'Time range',
        duration: 'Duration',
        clock: 'Clock time',
      }),
      link('until', 'End hour', 'number', 'Choose a number'),
      field('fallback', 'Missing value', '', true),
      toggle('mutedFallback', 'De-emphasize missing value', false),
      ...additions(toggle('quote', 'Quotation marks', false)),
      field('prefix', 'Prefix', '', true),
      field('suffix', 'Suffix', '', true),
      choice('style', 'Type', 'body', {
        body: 'Body',
        strong: 'Strong',
        kicker: 'Kicker',
        figure: 'Figure',
        small: 'Small',
        title: 'Title',
        label: 'Label',
      }),
      toggle('muted', 'Secondary ink', false),
      toggle('hug', 'Fit to text', false),
    ],
  },
  shape: {
    name: 'Shape',
    icon: circle,
    props: [
      choice('shape', 'Shape', 'dot', { dot: 'Dot', bar: 'Bar' }),
      choice('color', 'Color', 'data', { data: 'Record', one: 'First', two: 'Second', three: 'Third' }),
    ],
  },
  icon: {
    name: 'Icon',
    icon: calendar,
    props: [
      choice('glyph', 'Symbol', 'calendar', {
        calendar: 'Calendar',
        clock: 'Clock',
        check: 'Check',
        team: 'Team',
        swapHoriz: 'Exchange',
        hand: 'Hand',
      }),
      ...additions(
        link('symbolColumn', 'Symbol from', 'field', 'Use symbol'),
        toggle('tile', 'Soft background', false),
      ),
    ],
  },
  'progress-ring': {
    name: 'Progress ring',
    icon: 'M21 12a9 9 0 1 1-9-9v4a5 5 0 1 0 5 5h4ZM16 3.9A9 9 0 0 1 20.1 8',
    props: [
      label('Progress', 'Accessible name'),
      link('column', 'Read value from', 'number', 'Use number'),
      range('value', 'Value', 16),
      range('total', 'Total', 24, 1),
      tone,
      toggle('number', 'Show number', true),
    ],
  },
  badge: {
    name: 'Badge',
    icon: box + 'M8 12h8',
    props: [
      label('Badge'),
      showWith,
      field('port', 'Input name', '', true),
      link('column', 'Read from', 'field', 'Use label'),
      choice('tone', 'Tone', 'success', { neutral: 'Neutral', ...badgeTone }),
      { ...field('positiveMatch', 'Success when equal to', '', true), legacyDefault: true },
      { ...field('negativeMatch', 'Danger when equal to', '', true), legacyDefault: true },
      toggle('dot', 'Dot', false),
      choice('size', 'Size', 'sm', { sm: 'Small', md: 'Medium' }),
      toggle('follow', 'Follow action state', false),
    ],
  },
  'definition-row': {
    name: 'Definition row',
    icon: 'M3 7h6m5 0h7M3 17h6m5 0h7',
    props: [
      label('Label', 'Term'),
      showWith,
      field('port', 'Input name', '', true),
      toggle('trim', 'Use card bottom padding', false),
      link('termColumn', 'Term field', 'field', 'Use term'),
      link('column', 'Value field', 'field', 'Use text or answer'),
      field('value', 'Value', 'Detail', true),
      ...additions(toggle('wrapValue', 'Wrap value', false)),
      choice('bind', 'Read from', 'literal', {
        literal: 'Text',
        from: 'Start date',
        to: 'End date',
        kind: 'Request type',
        duration: 'Duration',
        comment: 'Comment',
      }),
      answer,
      ...condition,
    ],
  },
  modal: {
    name: 'Multi-step form',
    icon: box + 'M7 8l4 4m0-4-4 4',
    fixed: true,
    props: [
      label('New form', 'Title'),
      ...access,
      field('toast', 'On submission', 'Changes applied'),
      link('source', 'Create or update rows in', 'table', 'Keep as answers'),
      ...currentConditions,
      ...additions(
        link('titleColumn', 'Title from selection', 'field', 'Use title'),
        link('subtitleColumn', 'Subtitle from selection', 'field', 'Use step name'),
      ),
      ...additions(choice('writeMode', 'Save as', 'auto', {
        auto: 'Edit selection or add a row',
        edit: 'Edit selected row only',
        create: 'Always add a row',
      })),
      ...additions(
        link('parentSource', 'Link to current record in', 'table', 'No parent record'),
        link('parentKey', 'Parent key', 'parent-field', 'Choose a field'),
        link('relation', 'Save parent key in', 'field', 'Choose a field'),
        link('parentProperty', 'Also update parent field', 'text', 'Leave parent unchanged'),
        field('parentValue', 'New parent value', '', true),
      ),
    ],
  },
  steps: {
    name: 'Step indicator',
    accepts: ['step'],
    icon: 'M4 5h1M4 12h1M4 19h1M9 5h11M9 12h11M9 19h11',
    fixed: true,
    props: [label('Request steps', 'Accessible name')],
  },
  step: {
    name: 'Step',
    icon: circle + 'M8 12h8m-4-4 4 4-4 4',
    accepts: [...blocks, 'field-shell', 'question'],
    props: [
      label('Step', 'Step name'),
      field('ask', 'Question', 'What do you need?'),
      field('help', 'Help', '', true),
      spacing('grouped'),
      ...condition,
    ],
  },
  'page-footer': {
    name: 'Page footer',
    icon: box + 'M3 15h18',
    fixed: true,
    accepts: ['button'],
    props: [label('Footer', 'Name'), ...layout],
  },
  question: {
    name: 'Form field',
    tasks: ['Text', 'Number', 'Choices', 'Date', 'Time'],
    icon: box + 'M7 9h10M7 13h6',
    props: [
      label('New field'),
      choice('kind', 'Control', 'choices', {
        choices: 'Choices',
        select: 'Select from table',
        attachment: 'Simulated attachment',
        text: 'Text',
        number: 'Number',
        date: 'Date',
        time: 'Time',
      }),
      ...additions(
        toggle('multiline', 'Multiple lines', false),
        link('maxChars', 'Character limit from', 'parent-field', 'No limit'),
      ),
      link('writeField', 'Save answer to', 'form-field', 'Leave unbound'),
      field('options', 'Options separated by |', 'Yes | No'),
      source,
      link('option', 'Option label', 'field', 'Choose a field'),
      field('prompt', 'Placeholder', '', true),
      field('initial', 'Starting answer', '', true),
      field('minimum', 'Minimum', '', true),
      field('maximum', 'Maximum', '', true),
      choice('format', 'Display', 'plain', { plain: 'Number', usd: 'Dollars', percent: 'Percent' }),
      toggle('required', 'Required', true),
      field('help', 'Help text', '', true),
      field('error', 'Error message', '', true),
      ...condition,
    ],
  },
  'field-shell': {
    name: 'Field',
    icon: box + 'M7 9h7',
    props: [
      label('Field'),
      field('help', 'Help text', '', true),
      field('error', 'Missing value', '', true),
      toggle('required', 'Required', true),
    ],
  },
  'date-picker': {
    name: 'Date picker',
    icon: calendar,
    fixed: true,
    props: [field('prompt', 'Placeholder', 'Choose a date'), field('waiting', 'Waiting message', '', true)],
  },
  'select-field': {
    name: 'Select field',
    icon: box + 'm12 10 3 3 3-3',
    fixed: true,
    props: [
      source,
      link('option', 'Option label', 'field', 'Choose a field'),
      link('detail', 'Trailing value', 'field', 'None'),
      field('suffix', 'Suffix', '', true),
      field('detailLabel', 'Trailing label', '', true),
      field('prompt', 'Placeholder', 'Choose an option'),
    ],
  },
  'choice-group': {
    name: 'Choice group',
    icon: lines,
    fixed: true,
    props: [
      field('full', 'First option', 'Full day'),
      field('half', 'Second option', 'Half day'),
      field('hours', 'Third option', 'Hours'),
    ],
  },
  'text-input': {
    name: 'Text input',
    icon: lines,
    fixed: true,
    props: [range('lines', 'Lines', 4, 1, 6), field('placeholder', 'Placeholder', '', true)],
  },

  segments: {
    name: 'Segmented control',
    icon: 'M8 6h8a6 6 0 1 1 0 12H8A6 6 0 1 1 8 6ZM12 6v12',
    props: [
      label('View', 'Accessible name'),
      toggle('locked', 'Keep initial selection', false),
      field('first', 'First segment', 'First'),
      field('second', 'Second segment', 'Second'),
      field('third', 'Third segment', '', true),
      choice('value', 'Initial selection', 'first', { first: 'First', second: 'Second', third: 'Third' }),
    ],
  },
  field: {
    name: 'Text field',
    tasks: ['Standalone input'],
    icon: 'M8 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M10 8h4m-2 0v8m-2 0h4',
    props: [
      label('Note for your manager'),
      field('text', 'Value', '', true),
      field('placeholder', 'Placeholder', 'Add a note', true),
      field('help', 'Help text', '', true),
      toggle('multi', 'Multiple lines', false),
    ],
  },
  switch: {
    name: 'Switch',
    icon: 'M8 6h8a6 6 0 1 1 0 12H8A6 6 0 1 1 8 6ZM18.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
    props: [
      label('Notify my team'),
      field('detail', 'Supporting text', '', true),
      toggle('on', 'On by default', true),
    ],
  },
  banner: {
    name: 'Banner',
    icon: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 9h.2m3.8 0h6m-6 5h5',
    props: [
      label('Update', 'Title'),
      link('titleColumn', 'Title from', 'field', 'Use title'),
      field('message', 'Message', '', true),
      link('column', 'Message from', 'field', 'Use message'),
      choice('tone', 'Tone', 'neutral', {
        neutral: 'Neutral',
        info: 'Info',
        success: 'Success',
        warning: 'Warning',
        danger: 'Danger',
      }),
      link('toneColumn', 'Tone from', 'field', 'Use tone'),
      showWith,
      ...additions(toggle('operationError', 'Show operation errors', false)),
    ],
  },
  alert: {
    name: 'Inline alert',
    icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-9v.5',
    props: [
      label('Your manager will review this request.', 'Message'),
      ...additions(showWith, link('multipleFrom', 'Only for multiple selections in', 'table', 'Always')),
      link('column', 'Read from', 'field', 'Use message'),
      choice('tone', 'Tone', 'info', {
        info: 'Info',
        success: 'Success',
        warning: 'Warning',
        danger: 'Danger',
      }),
    ],
  },
  button: {
    name: 'Button',
    icon: 'M8 7h8a5 5 0 0 1 0 10H8A5 5 0 0 1 8 7ZM9 12h6',
    props: [
      label('Continue'),
      ...access,
      choice('action', 'On press', 'next', {
        next: 'Next',
        back: 'Back',
        skip: 'Skip',
        submit: 'Submit',
        remove: 'Delete row',
        restart: 'Restart',
        none: 'None',
      }),
      destination,
      choice('navigation', 'On press', 'open', { open: 'Open', back: 'Go back', close: 'Close page' }),
      ...currentConditions,
      ...additions(
        choice('placement', 'Position', 'auto', {
          auto: 'Automatic',
          footer: 'Page footer',
          body: 'In page',
        }),
        choice('whenChosen', 'Show button', 'always', {
          always: 'Always',
          some: 'With a selection',
          empty: 'With no available choices',
          ready: 'Before a refusal',
          refused: 'After a refusal',
        }),
        field('manyLabel', 'Multiple selections label', '', true),
      ),
      toggle('guard', 'Disable until valid', false),
      link('source', 'Write new rows to', 'table', 'Choose a destination'),
      link('writeDate', 'Day', 'date', 'Choose a date field'),
      link('writeName', 'Selected option', 'text', 'Choose a text field'),
      link('writeDuration', 'Duration', 'text', 'None'),
      link('writeHours', 'Hours', 'number', 'None'),
      link('writeStatus', 'Status', 'text', 'None'),
      field('statusLabel', 'Initial status', '', true),
      choice('variant', 'Variant', 'primary', {
        primary: 'Primary',
        ghost: 'Ghost',
        plain: 'Text',
        row: 'Navigation row',
        destructive: 'Destructive',
      }),
      choice('size', 'Size', 'md', { sm: 'Small', md: 'Medium', lg: 'Large' }),
      ...additions(
        field('supporting', 'Supporting text', '', true),
        choice('leading', 'Leading icon', 'none', {
          none: 'None',
          swapHoriz: 'Exchange',
          hand: 'Hand',
          calendar: 'Calendar',
          clock: 'Clock',
        }),
      ),
      choice('icon', 'End icon', 'none', { none: 'None', arrow: 'Arrow', check: 'Check', send: 'Send' }),
      choice('state', 'State', 'enabled', { enabled: 'Enabled', disabled: 'Disabled', loading: 'Loading' }),
      toggle('full', 'Full width', true),
    ],
  },
};

export function layer(
  type: string,
  id: string,
  values: Record<string, Value> = {},
  children?: Layer[],
): Layer {
  const def = components[type]!;
  const defaults = Object.fromEntries(def.props.map((p) => [p.key, p.initial]));
  return {
    id,
    type,
    label: '',
    ...defaults,
    ...values,
    ...(children || def.accepts ? { children: children ?? [] } : {}),
  };
}
export const composable = (item: Layer) =>
  ['card', 'layout', 'panel', 'event-list', 'action-stack', 'quick-links'].includes(item.type);
export const pinned = (item: Layer) => !!components[item.type]!.fixed || !!item.fixed;
// Empty-state messages describe the absence of rows, never the layer itself.
export const layerName = (item: Layer) => item.type === 'timeline' ? caption(item) : item.label || caption(item);
export function caption(item: Layer) {
  if (
    ['split', 'list-pane', 'detail-pane'].includes(item.type) ||
    item.type === 'board' ||
    item.type === 'full-page' ||
    item.type === 'sheet'
  )
    return item.label;
  if (item.type === 'layout') return item.direction === 'row' ? 'Row' : 'Column';
  return components[item.type]!.name;
}

export function recordForm(id: string) {
  const step = newStep(id + '-step');
  step.label = 'Details';
  step.ask = 'Enter the details';
  Object.assign(step.children![0]!.children![0]!, { label: 'Save', action: 'submit' });
  return layer('modal', id, { label: 'Edit record' }, [
    layer('steps', id + '-steps', { label: 'Details' }, [step]),
  ]);
}

export function newForm(id: string) {
  const steps = ['Details', 'Options', 'Review'].map((label, i) => {
    const step = newStep(id + '-step-' + i);
    step.label = label;
    const footer = step.children![0]!;
    if (i > 0) {
      footer.direction = 'row';
      footer.gap = 'close';
      footer.children!.push(
        layer('button', step.id + '-back', { label: 'Back', variant: 'ghost', action: 'back', full: false }),
      );
    }
    if (i === 2) {
      step.ask = 'Check your answers';
      Object.assign(step.children![0]!.children![0]!, { label: 'Submit', action: 'submit' });
    }
    return step;
  });
  return layer('modal', id, { label: 'New form', toast: 'Changes applied' }, [
    layer('steps', id + '-steps', { label: 'Form steps' }, steps),
  ]);
}

export function newStep(id: string) {
  return layer('step', id, {}, [layer('page-footer', id + '-foot', {}, [layer('button', id + '-next')])]);
}
