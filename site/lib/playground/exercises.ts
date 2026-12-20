// Disposable authoring exercises. These are plain documents, with no custom
// renderers, event handlers, fixture IDs in the runtime, or external services.
import { layer as part, recordForm, type Layer, type Value } from './catalog.ts';
import type { Design, Table } from './model.ts';

type Props = Record<string, Value>;
function data(id: string, name: string, fields: string[], rows: string[][], numbers: string[] = []): Table {
  return {
    id,
    name,
    fields: fields.map((key) => ({
      id: key,
      name: key[0]!.toUpperCase() + key.slice(1),
      type: numbers.includes(key) ? 'number' : 'text',
    })),
    rows: rows.map((r) => Object.fromEntries(fields.map((f, i) => [f, r[i] ?? '']))),
  };
}
function study(title: string, tables: Table[], body: Layer[], ...screens: Layer[]): Design {
  return {
    tables,
    selected: 'main',
    layers: [
      part('board', 'main', { label: title }, [
        part('top-nav', 'heading', { label: title, filter: false, showTools: false }),
        ...body,
      ]),
      ...screens,
    ],
  };
}
const line = (id: string, children: Layer[], props: Props = {}) =>
  part('layout', id, { direction: 'row', gap: 'related', ...props }, children);
const stack = (id: string, children: Layer[], props: Props = {}) =>
  part('layout', id, { gap: 'bonded', ...props }, children);
const caption = (id: string, label: string) => part('text', id, { label, style: 'small', muted: true });
const read = (id: string, column: string, style = 'strong', props: Props = {}) =>
  part('text', id, { column, style, ...props });
const tag = (id: string, column: string, tone = 'neutral') => part('badge', id, { column, tone });
const header = (id: string, label: string) => part('section-header', id, { label });
const go = (id: string, label: string, target: string, variant = 'ghost') =>
  part('button', id, { label, target, variant });
const page = (id: string, title: string, children: Layer[], props: Props = {}) =>
  part('full-page', id, { label: title, title, ...props }, children);
const list = (id: string, label: string, source: string, props: Props, children: Layer[]) =>
  part('collection', id, { label, source, ...props }, children);
const act = (id: string, label: string, source: string, props: Props) =>
  part('record-action', id, { label, source, ...props });
const ask = (writeField: string, label: string, kind = 'text', props: Props = {}) =>
  part('question', 'ask-' + writeField, { label, writeField, kind, ...props });
function edit(id: string, source: string, title: string, ask: string, fields: Layer[]) {
  const form = recordForm(id);
  Object.assign(form, { label: title, source, toast: title + ' saved' });
  const step = form.children![0]!.children![0]!;
  step.ask = ask;
  const footer = step.children![0]!;
  Object.assign(footer, { direction: 'row', gap: 'close' });
  footer.children!.push(part('button', id + '-delete', { label: 'Remove', action: 'remove', variant: 'ghost' }));
  step.children!.unshift(...fields);
  return form;
}

function expenses() {
  const claims = data(
    'claims',
    'Expenses',
    ['merchant', 'category', 'amount', 'attendees', 'receipt', 'status'],
    [
      ['Northline Rail', 'Travel', '82.50', '', 'Ticket.pdf', ''],
      ['Oak & Fennel', 'Meals', '46.75', 'Alex and Jules', 'Lunch.jpg', ''],
      ['City Park', 'Other', '16', '', 'Parking.pdf', ''],
    ],
    ['amount'],
  );
  const draft = { where: 'status', matches: '' };
  return study(
    'Expense report',
    [claims],
    [
      stack('summary', [
        part('rollup', 'total', {
          label: 'Reimbursement',
          source: 'claims',
          amountField: 'amount',
          display: 'usd',
          ...draft,
        }),
        caption('limit', 'Up to $250 per report'),
      ]),
      list(
        'drafts',
        'Expenses',
        'claims',
        {
          ...draft,
          interaction: 'open',
          target: 'expense',
          nameColumn: 'merchant',
          empty: 'No unsubmitted expenses.',
        },
        [
          line(
            'receipt-line',
            [
              stack('vendor', [
                read('vendor-name', 'merchant'),
                read('kind', 'category', 'small', { muted: true }),
              ]),
              read('cost', 'amount', 'strong', { format: 'usd', hug: true }),
            ],
            { inset: 'sm' },
          ),
        ],
      ),
      go('add', 'Add expense', 'expense'),
      act('send', 'Submit report', 'claims', {
        scope: 'all',
        ...draft,
        property: 'status',
        setValue: 'Submitted',
        limitField: 'amount',
        ceiling: '250',
        blocked: 'This report exceeds $250. Edit or remove an expense.',
        confirm: 'Submit these expenses?',
        toast: 'Report submitted',
      }),
      go('past', 'Submitted expenses', 'history'),
    ],
    edit('expense', 'claims', 'Expense', 'Expense details', [
      ask('merchant', 'Merchant', 'text', { prompt: 'Business name' }),
      ask('category', 'Category', 'choices', { options: 'Travel | Meals | Other', initial: 'Travel' }),
      ask('amount', 'Amount', 'number', { format: 'usd', minimum: '0.01', prompt: '0.00' }),
      ask('attendees', 'Who attended?', 'text', { showIf: 'ask-category', equals: 'Meals' }),
      ask('receipt', 'Receipt', 'attachment', {
        options: 'Ticket.pdf | Lunch.jpg | Parking.pdf | Receipt.jpg',
        prompt: 'Choose a sample file',
      }),
    ]),
    page('history', 'Submitted expenses', [
      part('rollup', 'claimed', {
        label: 'Submitted',
        source: 'claims',
        where: 'status',
        matches: 'Submitted',
        amountField: 'amount',
        display: 'usd',
      }),
      list(
        'submitted',
        'Submitted',
        'claims',
        { where: 'status', matches: 'Submitted', empty: 'No expenses submitted yet.' },
        [
          line('expense-row', [
            read('business', 'merchant'),
            read('paid', 'amount', 'strong', { format: 'usd', hug: true }),
          ]),
          read('filename', 'receipt', 'small', { muted: true }),
        ],
      ),
    ]),
  );
}

function benefits() {
  const plans = data(
    'plans',
    'Coverage',
    ['plan', 'premium', 'extra', 'minimum', 'deductible', 'election'],
    [
      ['Individual', '48', '0', '0', '$750', 'Chosen'],
      ['Family', '72', '14', '1', '$1,250', ''],
    ],
    ['premium', 'extra', 'minimum'],
  );
  const members = data('members', 'Dependents', ['person', 'relationship'], [['Taylor Reid', 'Partner']]);
  const chosen = { where: 'election', matches: 'Chosen' };
  const price = (id: string) =>
    part('rollup', id, {
      label: 'Per paycheck',
      source: 'plans',
      ...chosen,
      amountField: 'premium',
      factorTable: 'members',
      unitCost: 'extra',
      display: 'usd',
    });
  const eligibility = { countTable: 'members', minRows: 'minimum', blocked: 'Add a dependent to use this plan.' };
  return study(
    'Benefits',
    [plans, members],
    [
      price('deduction'),
      list('options', 'Medical coverage', 'plans', { presentation: 'compare' }, [
        part('card', 'proposal', { label: 'Plan details', gap: 'close' }, [
          read('plan-name', 'plan'),
          read('rate', 'premium', 'title', { format: 'usd' }),
          caption('per', 'Base premium'),
          read('annual', 'deductible'),
          caption('deductible-label', 'Deductible'),
          read('added', 'extra', 'strong', { format: 'usd' }),
          caption('extra-label', 'Per dependent'),
        ]),
        act('choose', 'Choose', 'plans', {
          effect: 'exclusive',
          property: 'election',
          setValue: 'Chosen',
          ...eligibility,
          toast: 'Plan selected',
        }),
      ]),
      header('people', 'Dependents'),
      list(
        'enrolled',
        'Dependents',
        'members',
        { interaction: 'open', target: 'dependent', nameColumn: 'person', empty: 'No dependents added.' },
        [line('member', [read('person-name', 'person'), tag('relation', 'relationship')])],
      ),
      go('new-member', 'Add dependent', 'dependent'),
      go('review', 'Review coverage', 'coverage', 'primary'),
    ],
    edit('dependent', 'members', 'Dependent', 'Dependent details', [
      price('edit-price'),
      ask('person', 'Full name', 'text', { prompt: 'First and last name' }),
      ask('relationship', 'Relationship', 'choices', { options: 'Partner | Child | Other' }),
    ]),
    page('coverage', 'Review coverage', [
      price('review-total'),
      list('summary', 'Current election', 'plans', chosen, [
        read('chosen-plan', 'plan', 'title'),
        part('definition-row', 'review-deductible', { label: 'Deductible', column: 'deductible' }),
        act('enroll', 'Confirm enrollment', 'plans', {
          ...eligibility,
          effect: 'notice',
          confirm: 'Confirm your coverage?',
          toast: 'Coverage confirmed in Preview',
          closeAfter: true,
        }),
      ]),
    ]),
  );
}

function marketplace() {
  const shifts = data(
    'shifts',
    'Shifts',
    ['role', 'day', 'start', 'end', 'state', 'slot', 'trade'],
    [
      ['Front desk', 'Mon 12', '8', '12', 'Mine', 'Mon · Front desk, 8–12', ''],
      ['Lobby host', 'Mon 12', '10', '14', 'Open', 'Mon · Lobby host, 10–2', ''],
      ['Concierge', 'Mon 12', '12', '16', 'Open', 'Mon · Concierge, 12–4', ''],
      ['Front desk', 'Tue 13', '9', '13', 'Offered', 'Tue · Front desk, 9–1', ''],
      ['Lobby host', 'Tue 13', '14', '18', 'Open', 'Tue · Lobby host, 2–6', ''],
      ['Concierge', 'Wed 14', '10', '14', 'Pending', 'Wed · Concierge, 10–2', 'Sat · Front desk, 2–6'],
      ['Front desk', 'Sat 17', '14', '18', 'Held', 'Sat · Front desk, 2–6', ''],
      ['Front desk', 'Thu 15', '7', '11', 'Accepted', 'Thu · Front desk, 7–11', ''],
      ['Lobby host', 'Fri 16', '9', '12', 'Rejected', 'Fri · Lobby host, 9–12', ''],
    ],
    ['start', 'end'],
  );
  const open = { interaction: 'open', target: 'details', nameColumn: 'slot', groupBy: 'day', sortBy: 'start' };
  const times = (id: string) => read(id, 'start', 'small', { format: 'span', until: 'end', muted: true });
  const paired = { pairField: 'state', pairName: 'slot', pairWrite: 'trade' };
  const decide = {
    ...paired,
    pair: 'linked',
    pairValue: 'Held',
    blocked: 'The original offer is no longer available.',
  };
  const action = (id: string, label: string, matches: string, setValue: string, props: Props = {}) =>
    act(id, label, 'shifts', {
      where: 'state',
      matches,
      property: 'state',
      setValue,
      confirm: label + '?',
      toast: 'Shift updated',
      closeAfter: true,
      ...props,
    });
  return study(
    'Shift marketplace',
    [shifts],
    [
      go('reviews', 'My requests', 'requests'),
      list(
        'market',
        'Available & owned',
        'shifts',
        { ...open, where: 'state', matches: 'Mine | Open | Offered' },
        [
          part('filters', 'search', { label: 'Search shifts', facet: 'state', sortable: true }),
          line(
            'shift',
            [stack('position', [read('position-name', 'role'), times('hours')]), tag('status', 'state', 'info')],
            { inset: 'sm' },
          ),
        ],
      ),
    ],
    page(
      'details',
      'Shift details',
      [
        part('card', 'shift-card', { label: 'Shift', gap: 'close' }, [
          read('job', 'role', 'title'),
          read('when', 'day'),
          times('range'),
        ]),
        stack(
          'actions',
          [
            action('offer', 'Offer for trade', 'Mine', 'Offered'),
            action('withdraw', 'Withdraw offer', 'Offered', 'Mine', { variant: 'ghost' }),
            action('trade', 'Request trade', 'Open', 'Pending', {
              checkOverlap: true,
              dayField: 'day',
              startField: 'start',
              endField: 'end',
              statusField: 'state',
              reserved: 'Mine | Offered | Held | Accepted | Pending',
              ...paired,
              pair: 'choose',
              pairValue: 'Offered',
              pairSet: 'Held',
              blocked: 'Check for overlapping shifts and make sure you have an offer available.',
              toast: 'Trade requested',
            }),
            action('accept', 'Accept request', 'Pending', 'Accepted', { ...decide, pairSet: 'Traded' }),
            action('reject', 'Reject request', 'Pending', 'Rejected', {
              ...decide,
              pairSet: 'Offered',
              variant: 'ghost',
            }),
          ],
          { gap: 'close' },
        ),
      ],
      { source: 'shifts', record: '3', badgeColumn: 'state' },
    ),
    page('requests', 'My requests', [
      list(
        'decisions',
        'Trade requests',
        'shifts',
        { ...open, where: 'state', matches: 'Pending | Accepted | Rejected', empty: 'No requests.' },
        [
          line('request', [
            stack('requested', [read('work', 'role'), times('shift-time')]),
            tag('decision', 'state'),
          ]),
          read('proposal', 'trade', 'small', { muted: true }),
        ],
      ),
    ]),
  );
}

function directory() {
  const people = data(
    'staff',
    'People',
    ['name', 'position', 'team', 'managerId', 'email', 'extension', 'employeeId'],
    [
      ['Maya Chen', 'Operations lead', 'Operations', '', 'maya@example.test', 'Ext. 210', 'E01'],
      ['Leo Park', 'Guest services lead', 'Guest services', 'E01', 'leo@example.test', 'Ext. 221', 'E02'],
      ['Nora Reed', 'Coordinator', 'Guest services', 'E02', 'nora@example.test', 'Ext. 222', 'E03'],
      ['Cal Ellis', 'Concierge', 'Guest services', 'E02', 'cal@example.test', 'Ext. 223', 'E04'],
      ['Avery Bell', 'People lead', 'People', 'E01', 'avery@example.test', 'Ext. 250', 'E05'],
      ['Zoe Lin', 'Recruiter', 'People', 'E05', 'zoe@example.test', 'Ext. 251', 'E06'],
      ['Sam Patel', 'Planner', 'Operations', 'E01', 'sam@example.test', 'Ext. 211', 'E07'],
    ],
  );
  const identity = (id: string) => part('instance', id, { template: 'identity', label: 'Employee identity' });
  const profile = { interaction: 'open', target: 'profile', nameColumn: 'name', sortBy: 'name' };
  const contact = (id: string, label: string, messageField: string) =>
    act(id, label, 'staff', { effect: 'notice', messageField, variant: 'ghost' });
  return study(
    'Directory',
    [people],
    [
      list('employees', 'People', 'staff', { ...profile, groupBy: 'team', beside: true }, [
        part('filters', 'find', {
          label: 'Search by name',
          searchField: 'name',
          facet: 'team',
          allLabel: 'All teams',
        }),
        line(
          'identity',
          [
            part('avatar', 'avatar', { column: 'name', port: 'Initials' }),
            stack('person', [
              read('employee', 'name', 'strong', { port: 'Name' }),
              read('job', 'position', 'small', { muted: true, port: 'Position' }),
            ]),
          ],
          { label: 'Employee identity', inset: 'sm', reusable: true },
        ),
      ]),
    ],
    page(
      'profile',
      'Profile',
      [
        identity('person-detail'),
        line('contact', [contact('mail', 'Email', 'email'), contact('phone', 'Call', 'extension')], {
          gap: 'close',
        }),
        part('definition-row', 'team-name', { label: 'Team', column: 'team' }),
        header('leader', 'Reports to'),
        list(
          'boss',
          'Manager',
          'staff',
          {
            ...profile,
            relation: 'employeeId',
            parentKey: 'managerId',
            singleMatch: true,
            empty: 'No manager listed.',
          },
          [identity('manager-identity')],
        ),
        header('reports', 'Direct reports'),
        list(
          'team-list',
          'Direct reports',
          'staff',
          { ...profile, relation: 'managerId', parentKey: 'employeeId', empty: 'No direct reports.' },
          [identity('report-identity')],
        ),
      ],
      { source: 'staff', record: '2' },
    ),
  );
}

function inbox() {
  const items = data(
    'items',
    'Requests',
    ['employee', 'kind', 'detail', 'state'],
    [
      ['Jules Stone', 'Time off', 'Jun 12–13 · 16 hours', 'Pending'],
      ['Kai Blake', 'Expense', 'Client lunch · $38.50', 'Pending'],
      ['Mina Shah', 'Timecard', 'Missing punch · 5:15 PM', 'Pending'],
      ['Sam Patel', 'Trade', 'Front desk · Friday morning', 'Pending'],
      ['Nora Reed', 'Expense', 'Parking · $16.00', 'Pending'],
    ],
  );
  const pending = { where: 'state', matches: 'Pending' };
  const bulk = (id: string, label: string, setValue: string, response: string, variant: string) =>
    act(id, label, 'items', {
      scope: 'selected',
      ...pending,
      property: 'state',
      setValue,
      response,
      variant,
      toast: 'Requests ' + setValue.toLowerCase(),
    });
  return study(
    'Approvals',
    [items],
    [
      part('rollup', 'pending', { label: 'Awaiting review', source: 'items', ...pending, style: 'line' }),
      line(
        'batch',
        [
          bulk('approve', 'Approve', 'Approved', 'fail', 'primary'),
          bulk('decline', 'Decline', 'Declined', 'slow', 'ghost'),
        ],
        { gap: 'close' },
      ),
      list(
        'queue',
        'Inbox',
        'items',
        { ...pending, interaction: 'multiple', nameColumn: 'employee', empty: 'You’re all caught up.' },
        [
          part('filters', 'types', { searchable: false, facet: 'kind' }),
          stack(
            'request',
            [
              line('sender', [read('from', 'employee'), tag('type', 'kind', 'info')]),
              read('summary', 'detail', 'small', { muted: true }),
            ],
            { inset: 'sm' },
          ),
        ],
      ),
      go('decisions', 'Reviewed requests', 'reviewed'),
    ],
    page('reviewed', 'Reviewed requests', [
      list(
        'done',
        'Reviewed',
        'items',
        {
          where: 'state',
          matches: 'Approved | Declined',
          groupBy: 'state',
          scenario: 'loading',
          empty: 'No decisions yet.',
        },
        [
          line('decision', [read('applicant', 'employee'), tag('category', 'kind')]),
          read('description', 'detail', 'small', { muted: true }),
        ],
      ),
    ]),
  );
}

export const exercises = {
  expenses: { label: 'Expense report', create: expenses },
  benefits: { label: 'Benefits enrollment', create: benefits },
  marketplace: { label: 'Shift marketplace', create: marketplace },
  directory: { label: 'Employee directory', create: directory },
  inbox: { label: 'Approval inbox', create: inbox },
};
