// The provider adapts the bench's business rules to authored records.
// No screens, routes, column IDs or layer IDs are owned here.
import { mapped } from './requests/catalog.ts';
import { REAL, rules, type RuleId } from './requests/rules.ts';
import {
  answer,
  ask,
  builtToday,
  byWhen,
  cancel,
  cannotStart,
  dayTitle,
  eligibleCover,
  eligibleSwap,
  segmentsLine,
  allocationLine,
  work,
  weekStart,
  type Shift,
  daysOff,
  decide,
  directionOf,
  envAsDesigned,
  offers,
  partyOf,
  people,
  replyBlock,
  requestQueue,
  span,
  shiftsIf,
  weekHours,
  hours,
  daysInARow,
  segmentsOf,
  segmentTimes,
  allocationOf,
  shiftLine,
  THE_SHIFT,
  elsewhere,
  DAYS_OFF,
  scheduleOf,
  seenBy,
  shiftById,
  shiftKnown,
  start,
  type PersonId,
  type Request,
  type Result,
} from './requests/model.ts';
import { revision, type Context, type Domain, type Source } from '../../site/lib/playground/provenance.ts';

const actors = ['maya', 'sam', 'priya', 'tom', 'lena'] as const;

export function coverFlow(
  sources: Record<string, Source>,
  operations: Domain['operations'],
): NonNullable<Domain['journey']> {
  for (const key of [
    'shift.mayAsk',
    'request.mayCancel',
    'request.mayDecide',
    'shift.segments',
    'shift.allocation',
    'asked.shift',
  ] as const) {
    const source = mapped[key];
    sources[key] = { ...source, revision: revision(source) };
  }
  function derived(key: string, meaning: string, inputs: string[] = [], how?: string, grain = 'label') {
    const source = {
      meaning,
      grain,
      seen: {},
      inputs,
      how,
      note: inputs.length
        ? 'Computed in Preview.'
        : 'Fictional identifier for this simulation. No captured service value.',
    };
    sources[key] = { ...source, revision: revision([source, inputs.map((k) => sources[k]!.revision)]) };
  }
  derived('shift.key', 'The synthetic schedule record linked to a request, such as maya-18.');
  derived('offer.key', 'Synthetic return shift ID for a swap. This lookup is missing today (gap 3).');
  derived('eligible.key', 'The synthetic identity of an eligible coworker, such as sam or priya.');
  for (const [name, meaning] of Object.entries({
    team: 'Search scope offered by the service. The other team is available only when permitted (gap 2).',
    manager: 'Supervisor for the other team. The service needs a supervisor list (gap 2).',
    available: 'This coworker was returned by the eligibility search, excluding the requester.',
  }))
    derived(
      'eligible.' + name,
      meaning,
      ['eligible.key', 'eligible.name'],
      'Read the permitted scopes and the eligible people returned in each.',
    );
  for (const [name, meaning] of Object.entries({
    chooseLimit: 'Maximum people on one invitation (gap 1).',
    noteLimit: 'Maximum characters in the note (gap 1).',
    searchError: 'Failed eligibility lookup.',
    emptyReason: 'Why no eligible coworkers were returned for this search scope.',
    emptyOther: 'Why no coworkers were returned for a different team.',
  }))
    derived(
      'shift.' + name,
      meaning,
      ['shift.key', 'shift.mayAsk'],
      'Read the search outcome and the service rules for this request. Omit limits when unavailable.',
      name.endsWith('Limit') ? 'quantity' : 'label',
    );
  derived(
    'shift.mine',
    'Assigned to the current employee.',
    ['shift.key'],
    'Read the schedule again after each decision.',
  );
  derived(
    'shift.scheduledDate',
    'Local date on the viewing employee’s schedule.',
    ['shift.start', 'shift.mine'],
    'Use the shift date only while the employee is assigned. An invitation alone adds no workday.',
    'instant',
  );
  for (const [name, meaning] of Object.entries({
    giveHours: 'Weekly hours after giving up this shift',
    beforeHours: 'Current weekly hours',
    giveDays: 'Days off after giving up this shift',
    beforeDays: 'Current days off',
  }))
    derived(
      'shift.' + name,
      meaning,
      ['shift.scheduledDate', 'shift.hours', 'offer.key'],
      'Remove the offered shift. For a swap, add each possible return separately and report the possible totals for the original week.',
    );
  derived(
    'request.progress',
    'Current outcome for this reader.',
    ['request.status', 'request.direction', 'asked.reply'],
    'Show only the reader’s own reply unless they sent the request.',
  );
  derived(
    'request.queue',
    'Which Schedule shortcut leads to this request (D18).',
    ['request.direction', 'asked.reply', 'request.status', 'request.mayAccept'],
    'Count open invitations only. Group active requests you sent or accepted in Pending requests without a count.',
  );
  derived(
    'request.heading',
    'The kind of request and the person on the other side.',
    ['request.kind', 'request.askerName', 'asked.name', 'asked.reply'],
    'Show the requester to a coworker. Only the requester sees recipient names.',
  );
  derived(
    'request.deadline',
    'Deadline in the context of the current stage.',
    ['request.replyByShown', 'request.waitsOn'],
    'Show the time to reply or the time approval expires.',
  );
  derived(
    'request.stageLabel',
    'Who needs to act next.',
    ['request.waitsOn'],
    'Describe whether a coworker or manager is next.',
  );
  derived(
    'request.currentStep',
    'Position in the three-step approval process.',
    ['request.waitsOn', 'asked.reply'],
    'Step one waits for a coworker. Step two waits for a manager. A finished or stopped request shows its outcome instead.',
    'quantity',
  );
  derived(
    'request.shiftBadge',
    'Open request on this assigned shift.',
    ['request.waitsOn', 'asked.reply'],
    'Mark a visible open request on the requester’s timeline.',
  );
  derived(
    'request.notice',
    'A new outcome the reader has not opened (D15).',
    ['request.direction', 'request.status', 'asked.reply'],
    'Show once when the service supplies a receipt. Omit withdrawals by the reader.',
  );
  derived(
    'request.caption',
    'Date and times for a linked shift, or the reply deadline while answering.',
    ['shift.start', 'shift.end', 'request.deadline'],
    'Use only the deadline when a response is possible.',
  );
  derived(
    'request.message',
    'What the decision means for the person viewing it.',
    ['request.progress', 'request.deadline'],
    'Explain what changes, who decides next or why the offer is unavailable.',
  );
  derived(
    'request.outcomeTitle',
    'The kind of request and the final decision.',
    ['request.kind', 'request.status'],
    'Use the recorded outcome only.',
  );
  derived(
    'request.quote',
    'The requester’s note in quotation marks.',
    ['request.askerNote'],
    'Only when a note was sent.',
  );
  derived(
    'request.shiftDate',
    'The date of the requested shift when the reader can see it.',
    ['shift.start'],
    'Use the local date of the linked shift.',
    'instant',
  );
  derived(
    'request.offerDay',
    'The date the reader is considering working.',
    ['shift.start', 'request.mayAccept'],
    'Use the offered start when available for a decision.',
    'instant',
  );
  derived(
    'shift.workingDate',
    'Dates worked in the current schedule.',
    ['shift.scheduledDate'],
    'Omit leave when marking the days worked.',
    'instant',
  );
  derived(
    'request.trade',
    'What the recipient would take on.',
    ['request.direction', 'asked.reply'],
    'Show the offer while the recipient can reply or has accepted.',
  );
  for (const [name, meaning] of Object.entries({
    hoursAfter: 'Hours if accepted',
    hoursNow: 'Hours now',
    daysAfter: 'Consecutive days if accepted',
    daysNow: 'Consecutive days now',
  }))
    derived(
      'request.' + name,
      meaning,
      ['shift.start', 'shift.end', 'shift.hours', 'asked.shift'],
      'Add the offered shift and, for swaps, remove the recipient’s return shift. Count runs that touch this week.',
    );
  for (const part of ['meal', 'break', 'earlyBreak'])
    derived(
      'shift.' + part,
      'Scheduled ' + (part === 'earlyBreak' ? 'morning break' : part) + ' times.',
      ['shift.segments'],
      'Use the start and end of the matching segment in shift order.',
    );
  for (const dimension of ['Location', 'Department', 'Job'])
    derived(
      'shift.' + dimension,
      dimension + ' charged for the shift.',
      ['shift.allocation'],
      'Use this named labor allocation when present.',
    );
  derived(
    'shift.openable',
    'The reader can inspect this shift.',
    ['shift.key', 'shift.mine'],
    'The reference marks Friday as the shift to inspect. Additional shifts can be enabled in Data.',
  );
  // Eligible shifts are assumed in the design. Their time fields use the
  // schedule vocabulary, but the search itself is still missing (gap 3).
  const offerInputs: Record<string, string[]> = {
    name: ['eligible.name'],
    day: ['shift.start'],
    date: ['shift.start'],
    span: ['shift.start', 'shift.end'],
    hours: ['shift.hours'],
    summary: ['shift.start', 'shift.end', 'shift.hours'],
    breaks: ['shift.segments'],
    allocation: ['shift.allocation'],
    work: ['shift.label'],
  };
  for (const [name, meaning] of Object.entries({
    name: 'Coworker offering the shift',
    day: 'Date of the return shift',
    date: 'Local date used for day filtering',
    span: 'Time range of the return shift',
    hours: 'Hours on the return shift',
    summary: 'Times and hours in the eligible list',
    team: 'Permitted search scope',
    manager: 'Supervisor for that scope',
    available: 'Returned by the eligible shift search',
    breaks: 'Breaks and meal of a selected shift',
    allocation: 'Location, department and job on a selected shift',
    work: 'Type of work on a selected shift',
  }))
    derived(
      'offer.' + name,
      meaning,
      ['offer.key', ...(offerInputs[name] ?? ['shift.mayAsk'])],
      ['work', 'breaks', 'allocation'].includes(name)
        ? 'Follow only chosen shift links for the review (gap 9).'
        : 'Use the permitted two-week search results (gaps 2 and 3).',
      name === 'date' ? 'instant' : 'label',
    );
  for (const [name, meaning] of Object.entries({
    title: 'Request type and heading',
    tradeTitle: 'Trade summary title',
    invitation: 'What the requester is asking for',
    returnDate: 'The day this recipient gives up',
    returnSpan: 'Times this recipient gives up',
    returnHours: 'Hours this recipient gives up',
    returnLabel: 'Summary of the requested return shift',
    returnHeading: 'Heading for multiple return shifts',
    returnWarning: 'Allocation change compared with the original shift',
    reviewTitle: 'Forecast assumption for the current selection',
    availableAction: 'An action is offered on the shift',
    emptySwap: 'Why no shifts can be chosen',
    period: 'Two-week search window',
    repliesFor: 'Return shift attached to this reply',
  }))
    derived(
      'request.' + name,
      meaning,
      ['returnDate', 'returnSpan', 'returnHours', 'repliesFor'].includes(name)
        ? ['asked.shift', 'request.kind', 'offer.key']
        : name === 'returnWarning'
          ? ['offer.allocation', 'shift.allocation']
          : ['shift.key', 'request.kind', 'offer.key'],
      ['returnDate', 'returnSpan', 'returnHours', 'repliesFor'].includes(name)
        ? 'Read the shift in exchange for this reply. The new service lacks this bundle (gap 9).'
        : 'Use the current request and shift. Before sending, compare each selected option independently.',
      name === 'returnDate' ? 'instant' : 'label',
    );
  function command(
    key: string,
    name: string,
    facts: string[],
    keys: RuleId[],
    extra: Partial<Domain['operations'][string]> = {},
  ) {
    const definition = { name, facts, rules: keys.map((k) => k + ' · ' + rules[k].says), ...extra };
    operations[key] = {
      ...definition,
      revision: revision([definition, keys.map((k) => rules[k]), facts.map((f) => sources[f]!.revision)]),
    };
  }
  const sendRules: RuleId[] = ['may.ask.cover', 'shift.offers.cover', 'shift.has.request'];
  const interval = ['shift.dayShown', 'shift.start', 'shift.end'];
  const shift = ['shift.key', 'shift.mayAsk', ...interval];
  const scheduledInterval = ['shift.scheduledDate', 'shift.start', 'shift.end'];
  const swapRules: RuleId[] = [
    'may.ask.swap',
    'shift.offers.swap',
    'shift.has.request',
    'limit.search.dates',
    'limit.search.team',
  ];
  command('request.findSwap', 'Ask to swap', ['shift.key', 'shift.mayAsk', ...scheduledInterval], swapRules, {
    required: scheduledInterval,
    timeRange: { start: 'shift.start', end: 'shift.end' },
  });
  command(
    'request.swap',
    'Send swap request',
    [...shift, 'offer.key', 'offer.name', 'offer.day', 'offer.date', 'offer.span', 'request.askerNote'],
    [...swapRules, 'limit.asked', 'limit.note', 'limit.reply-by'],
    {
      required: interval,
      timeRange: { start: 'shift.start', end: 'shift.end' },
      answers: ['request.askerNote'],
      selection: {
        id: 'offer.key',
        label: 'offer.name',
        details: [['offer.day', 'offer.date'], 'offer.span'],
      },
    },
  );
  for (const [op, label, gates] of [
    ['request.switchCover', 'Ask for cover instead', sendRules],
    ['request.switchSwap', 'Ask to swap instead', swapRules],
  ] as const)
    command(op, label, shift, gates, {
      required: interval,
      timeRange: { start: 'shift.start', end: 'shift.end' },
    });
  command(
    'request.findCover',
    'Ask for cover',
    ['shift.key', 'shift.mayAsk', ...scheduledInterval],
    sendRules,
    { required: scheduledInterval, timeRange: { start: 'shift.start', end: 'shift.end' } },
  );
  command(
    'request.retrySearch',
    'Try again',
    ['shift.key', 'shift.searchError', 'eligible.available'],
    ['limit.search.team'],
  );
  command(
    'request.cover',
    'Send cover request',
    [...shift, 'eligible.key', 'eligible.name', 'request.askerNote'],
    [...sendRules, 'limit.asked', 'limit.note', 'limit.reply-by'],
    {
      required: interval,
      timeRange: { start: 'shift.start', end: 'shift.end' },
      answers: ['request.askerNote'],
      selection: { id: 'eligible.key', label: 'eligible.name' },
    },
  );
  command(
    'request.cancel',
    'Cancel request',
    ['request.mayCancel', 'request.status'],
    ['may.cancel', 'request.offers.cancel'],
    {
      confirmation: {
        title: 'Cancel this request?',
        message: 'This closes the invitation for everyone. Your shift stays on your schedule.',
      },
    },
  );
  return {
    triggers: ['request.swap', 'request.findSwap', 'request.cover', 'request.findCover', 'request.cancel'],
    identity: 'shift.key',
    participants: actors.map((id) => ({ id, name: people[id].first })),
    options: [
      { key: 'lane', label: 'Service', values: { new: 'New service', old: 'Old service' } },
      {
        key: 'ask',
        label: 'Request',
        values: { on: 'Can ask', off: 'Read only', closed: 'Unavailable shift' },
      },
      { key: 'swap', label: 'Swap', values: { on: 'Can swap', off: 'Cover only' } },
      { key: 'teams', label: 'Teams', values: { both: 'Both teams', own: 'My team only' } },
      {
        key: 'search',
        label: 'Search',
        values: {
          fine: 'Available',
          noCover: 'Swaps only',
          empty: 'No eligible coworkers',
          fails: 'Fail once',
        },
      },
      {
        key: 'limit',
        label: 'Recipients',
        values: { usual: 'Up to ' + REAL.asked.max, one: 'One coworker' },
      },
      { key: 'read', label: 'Requests', values: { on: 'Can view', off: 'Hidden' } },
      { key: 'reply', label: 'Coworkers', values: { on: 'Can reply', off: 'Read only' } },
      { key: 'cancel', label: 'Cancellation', values: { on: 'Allowed', off: 'Unavailable' } },
      { key: 'decide', label: 'Manager', values: { on: 'Can decide', off: 'Read only' } },
    ],
    open(context) {
      const env = envAsDesigned();
      if (context.mode === 'today') env.built = builtToday();
      env.lane = context.lane === 'old' ? 'old' : 'new';
      env.may.askSwap = context.swap !== 'off' && context.ask !== 'off';
      env.shift.swap = context.ask !== 'closed';
      env.may.askCover = context.ask !== 'off';
      env.shift.cover = context.ask !== 'closed';
      env.may.read = context.read !== 'off';
      env.may.answer = context.reply !== 'off';
      env.may.cancel = context.cancel !== 'off';
      env.may.decide = context.decide !== 'off';
      env.limit.otherTeam = !!env.built[2] && context.teams !== 'own';
      if (context.limit === 'one') env.limit.asked = 1;
      env.server.search =
        context.search === 'fails' ? 'fails' : context.search === 'empty' ? 'empty' : 'fine';
      let world = start(env);
      const opened = new Set<PersonId>();
      return (subject, participant) => {
        const reader = actors.find((p) => p === participant)!;
        const current = world;
        const failed = current.env.server.search === 'fails';
        const available = new Set<PersonId>(
          context.search === 'noCover'
            ? []
            : [
                ...eligibleCover(current, 'dana', ''),
                ...(env.limit.otherTeam ? eligibleCover(current, 'luis', '') : []),
              ],
        );
        const request = current.request ?? current.closed[0];
        const scheduled = scheduleOf(current, reader);
        const assignment = new Map([...scheduled, ...elsewhere(reader)].map((s) => [s.id, s.day]));
        const calendarDays = new Map(
          DAYS_OFF.filter((off) => off.of === reader).map((off) => ['leave-' + off.day, off]),
        );
        const key = subject.values['shift.key'] ?? '';
        const valid = validShift(subject.values);
        const swap = request?.kind === 'swap';
        const kind = swap ? 'Swap' : 'Cover';
        const offeredReturns =
          reader === 'maya' && !request && !cannotStart(current, 'swap', key)
            ? [
                ...eligibleSwap(current, 'dana', ''),
                ...(env.limit.otherTeam ? eligibleSwap(current, 'luis', '') : []),
              ]
            : [];
        const options = new Map(offeredReturns.map((s) => [s.id, s]));
        const gains = (subject.choices ?? []).flatMap((c) => options.get(c['offer.key'] ?? '') ?? []);
        const related =
          request && request.shift === key && directionOf(request, reader) ? request : undefined;
        const party = request && partyOf(request, reader);
        const given = swap && party?.shift ? shiftById(party.shift) : null;
        const visible = request && env.may.read && directionOf(request, reader);
        const queue = request && env.may.read ? requestQueue(request, reader) : '';
        const receipt =
          request &&
          request.status !== 'pending' &&
          env.may.read &&
          env.may.seeHistory &&
          env.built[12] &&
          (request.ended !== 'unfilled' || env.server.receipt === 'tells');
        const fresh =
          receipt &&
          !opened.has(reader) &&
          (request.by === reader
            ? request.ended !== 'withdrawn'
            : party &&
              !party.ceased &&
              (request.status === 'cancelled' ? party.reply !== 'declined' : party.reply === 'accepted'));
        const offeredShift = request && shiftById(request.shift);
        const taker = request?.parties.find((p) => p.reply === 'accepted');
        const access = visible && shiftKnown(current, request!, request!.shift, reader);
        const missing: Context = {};
        if (related && !access && !assignment.has(key)) {
          for (const id of ['shift.start', 'shift.end', 'shift.hours', 'shift.dayShown'])
            missing[id] = 'Gap 9 · The linked shift is unavailable.';
        }
        const startBlock = cannotStart(current, 'cover', key);
        const startReason =
          reader !== 'maya'
            ? 'Only the requester can start this exercise.'
            : request
              ? 'Restart to try a new request.'
              : startBlock;
        const send =
          startReason ||
          (!assignment.has(key) || !valid ? 'Review the selected shift and its schedule values.' : null);
        const sendSwap =
          reader !== 'maya' || request
            ? 'A new request is unavailable.'
            : cannotStart(current, 'swap', key) ||
              (!assignment.has(key) || !valid ? 'Review the selected shift and its schedule values.' : null);
        const complete = (s: Shift) => validShift(subject.lookup?.(s.id) ?? {});
        const incomplete = 'Review the linked shifts and their schedule values.';
        const reviewedReturns = gains.length === (subject.choices?.length ?? 0) && gains.every(complete);
        const respond = (accept: boolean) =>
          accept && given && !complete(given)
            ? incomplete
            : !valid || !related || current.request !== related
              ? 'No open invitation for this shift.'
              : replyBlock(current, reader, accept, related.id);
        const withdraw =
          !!related && valid && env.may.read && env.may.cancel && offers(related, 'requester', reader).cancel;
        const progress = request && visible ? outcome(request, reader) : '';
        const status =
          progress ||
          (reader === 'maya'
            ? startReason ||
              (key ? 'Your shift stays on your schedule until approval.' : 'Choose a shift to swap or cover.')
            : 'No invitations yet.');
        const conflict =
          missing['shift.start'] && !respond(false)
            ? 'FR-SWAP-40 pairs both replies. The current design still offers Decline alone. Owner decision pending.'
            : '';
        function commit(result: Result) {
          if (!result.ok)
            return {
              ok: false,
              message: 'error' in result ? result.error : 'The request changed. Review it again.',
            };
          world = result.world;
          return { ok: true, message: outcome((world.request ?? world.closed[0])!, reader) };
        }
        const exchange = swap && taker?.shift ? shiftById(taker.shift) : null;
        const validExchange = !exchange || (complete(exchange) && !!offeredShift && complete(offeredShift));
        const canDecide =
          current.request &&
          (reader === current.request.by || party?.reply === 'accepted') &&
          env.may.read &&
          env.may.decide &&
          offers(current.request, 'manager', 'dana').decide;
        return {
          actor: people[reader].first,
          initials: people[reader].initials,
          service: env.lane,
          status: conflict
            ? 'Shift times unavailable · Review the conflict.'
            : related && party && !env.may.answer && offers(related, 'coworker', reader).answer
              ? 'Read only · You cannot reply to this request.'
              : status,
          start: startBlock,
          conflict,
          path: missing['shift.start'] || status,
          requirements: given
            ? { 'request.accept': ['request.returnDate', 'request.returnSpan'] }
            : undefined,
          blocked: {
            'request.switchCover': !failed && !options.size ? send : 'Return shifts are available.',
            'request.switchSwap': !failed && !available.size ? sendSwap : 'Coworkers are available.',
            'request.findSwap': sendSwap,
            'request.swap': sendSwap || (!reviewedReturns ? incomplete : null),
            'request.findCover': send,
            'request.retrySearch': (send && sendSwap) || (failed ? null : 'The search did not fail.'),
            'request.cover': send,
            'request.accept': respond(true),
            'request.decline': respond(false),
            'request.cancel': withdraw ? null : 'Cancellation is unavailable.',
          },
          missing,
          controls: {
            'request.swap': { toast: 'Sent. A coworker answers next.' },
            'request.cover': { toast: 'Sent. A coworker answers next.' },
            'request.cancel': {
              toast: 'Request cancelled',
              cancelLabel: 'Keep request',
              explanation:
                (taker ? people[taker.who].first + ' already accepted. ' : '') + 'Your shift stays yours.',
            },
            'request.decline': { toast: 'Request declined' },
            'request.accept': {
              toast: 'Accepted. A manager decides next.',
              confirmation: given
                ? 'Swap shifts with ' + people.maya.first + '?'
                : 'Cover ' + people.maya.first + '’s shift?',
              explanation:
                offeredShift && given
                  ? 'You work ' +
                    dayTitle(offeredShift.day) +
                    ' and give up ' +
                    dayTitle(given.day) +
                    '. You cannot take it back once you accept.'
                  : offeredShift
                    ? 'You work ' +
                      dayTitle(offeredShift.day) +
                      ', ' +
                      span(offeredShift.from, offeredShift.to) +
                      '. You cannot take it back once you accept.'
                    : '',
            },
          },
          onVisit(operations) {
            if (
              related &&
              receipt &&
              operations.some((op) => ['request.cancel', 'request.accept'].includes(op))
            )
              opened.add(reader);
          },
          projectRow(values) {
            if ('offer.key' in values) {
              const id = values['offer.key'] ?? '';
              if (reader !== 'maya' || request || cannotStart(current, 'swap', key)) return {};
              const s = options.get(id);
              if (s) return returnFacts(s, env.built[9] && gains.includes(s));
              // A failed or empty lookup still offers the permitted search scopes.
              const known = shiftById(id);
              if (!known || !actors.includes(known.of as (typeof actors)[number]) || known.of === 'maya')
                return {};
              const own = people[known.of].under === 'dana';
              return own || env.limit.otherTeam
                ? {
                    'offer.team': own ? 'My team' : 'Another team',
                    'offer.manager': own ? '' : people.luis.name,
                  }
                : {};
            }
            if ('eligible.key' in values) {
              if (reader !== 'maya') return {};
              const reply =
                request && env.may.read
                  ? seenBy(request, reader).find((p) => p.who === values['eligible.key'])
                  : undefined;
              if (!reply && (request || !env.may.askCover || !env.shift.cover)) return {};
              const person = actors.find((p) => p !== 'maya' && p === values['eligible.key']);
              if (!person || people[person].name !== values['eligible.name']) return {};
              const own = people[person].under === 'dana';
              if (!own && !env.limit.otherTeam && !reply) return {};
              return {
                ...(available.has(person) || reply ? values : {}),
                'eligible.team': own ? 'My team' : 'Another team',
                'eligible.manager': own ? '' : people.luis.name,
                'eligible.available': available.has(person) ? 'yes' : '',
                'request.repliesFor': reply?.shift ? shiftLine(shiftById(reply.shift)) : '',
                'asked.replyNote': reply?.note ?? '',
                'asked.reply': !reply
                  ? ''
                  : reply.ceased
                    ? 'Not needed'
                    : reply.reply === 'pending'
                      ? 'No reply yet'
                      : reply.reply === 'accepted'
                        ? 'Accepted'
                        : 'Declined',
              };
            }
            if (!('shift.key' in values)) return values;
            const id = values['shift.key']!;
            const leave = calendarDays.get(id);
            if (leave)
              return {
                'shift.scheduledDate': calendarDate(leave.day),
                'shift.label': leave.kind,
                'shift.hours': String(leave.hours),
                'request.shiftBadge': leave.approved ? 'Approved' : 'Pending',
              };
            const mine = assignment.has(id);
            const linked = request && visible && request.shift === id;
            if (!mine && !linked) return {};
            const row: Context = { 'shift.mine': mine ? 'yes' : 'no' };
            if (!validShift(values) && !elsewhere(reader).some((s) => s.id === id)) return {};
            if (mine || access)
              for (const f of Object.keys(values))
                if (f.startsWith('shift.') && f !== 'shift.mine') row[f] = values[f]!;
            // The bench counts days from December 2026. Keep the calendar
            // date independent of the reviewer's time zone and invitation access.
            const day = assignment.get(id);
            row['shift.scheduledDate'] = day === undefined ? '' : calendarDate(day);
            row['shift.openable'] =
              reader === 'maya' &&
              scheduled.some((s) => s.id === id && (s.id === THE_SHIFT || values['shift.openable'] === 'yes'))
                ? 'yes'
                : '';
            row['shift.workingDate'] = scheduled.some((s) => s.id === id) ? row['shift.scheduledDate'] : '';
            const s = shiftById(id);
            if (s && row['shift.openable'] && !request) {
              const after = shiftsIf(scheduled, id, null);
              const was = weekHours(scheduled, s.day),
                will = weekHours(after, s.day);
              const had = daysOff(scheduled, s.day),
                has = daysOff(after, s.day);
              row['shift.giveHours'] = hours(will);
              row['shift.beforeHours'] = will === was ? 'No change' : hours(was) + ' now';
              row['shift.giveDays'] = String(has);
              row['shift.beforeDays'] = has === had ? 'No change' : had + ' now';
              if (gains.length && key === id) forecast(row, scheduled, s, gains);
              row['request.availableAction'] =
                !cannotStart(current, 'cover', id) || !cannotStart(current, 'swap', id) ? 'yes' : '';
              row['request.period'] = 'Dec ' + weekStart(s.day) + ' – ' + (weekStart(s.day) + 13);
              row['request.emptySwap'] = env.limit.otherTeam
                ? 'No coworker has a shift you can swap for in these dates. Try another team.'
                : 'No coworker has a shift you can swap for right now.';
              row['shift.chooseLimit'] = env.built[1] ? String(env.limit.asked) : '';
              row['shift.noteLimit'] = env.built[1] ? String(REAL.note) : '';
              row['shift.searchError'] = failed ? 'Nothing was found because something went wrong.' : '';
              row['shift.emptyOther'] = 'No coworker is eligible right now.';
              row['shift.emptyReason'] = env.limit.otherTeam
                ? 'No coworker on your team is eligible. Try another team.'
                : row['shift.emptyOther'];
            }
            if (s && (mine || (access && access !== 'carried'))) {
              const parts = segmentsOf(s);
              for (const [i, part] of parts.entries()) {
                const key =
                  part.kind === 'meal' ? 'meal' : i === 0 && parts.length > 1 ? 'earlyBreak' : 'break';
                row['shift.' + key] = segmentTimes(part);
              }
              for (const item of allocationOf(s)) row['shift.' + item.term] = item.value;
            }
            if (linked) {
              row['request.direction'] = visible!;
              row['request.status'] = request.status;
              row['request.queue'] = queue;
              row['request.notice'] = fresh ? visible! : '';
              const accepted = taker;
              const names =
                reader === request.by
                  ? accepted
                    ? people[accepted.who].name
                    : request.parties.length === 1
                      ? people[request.parties[0]!.who].name
                      : request.parties.length === 2
                        ? request.parties.map((p) => people[p.who].first).join(' and ')
                        : request.parties
                            .slice(0, 2)
                            .map((p) => people[p.who].first)
                            .join(', ') +
                          ' and ' +
                          (request.parties.length - 2) +
                          ' more'
                  : people[request.by].name;
              row['request.heading'] = kind + ' · ' + names;
              row['request.title'] = kind + ' request';
              row['request.tradeTitle'] = 'The ' + kind.toLowerCase();
              row['request.invitation'] = swap ? 'asks to swap shifts with you' : 'asks you to cover a shift';
              const manager = request.stage === 'onManager';
              row['request.stageLabel'] =
                request.status === 'pending'
                  ? manager
                    ? 'Waiting for a manager'
                    : 'Waiting for a coworker'
                  : progress;
              if (reader === request.by && request.status === 'pending') {
                if (request.parties.every((p) => p.reply === 'declined'))
                  row['request.outcomeTitle'] = 'Everyone declined';
                else row['request.currentStep'] = manager ? '2' : '1';
              }
              row['request.shiftBadge'] =
                queue === 'You asked' && (env.built[7] || env.built[14])
                  ? manager
                    ? 'Waiting for a manager'
                    : request.parties.every((p) => p.reply === 'declined')
                      ? 'Declined'
                      : kind + ' asked'
                  : '';
              row['request.deadline'] =
                request.due && request.status === 'pending'
                  ? manager
                    ? 'Ends ' + byWhen(request.due) + ' if not approved'
                    : 'Reply by ' + byWhen(request.due)
                  : '';
              const answering = queue === 'Incoming requests' && env.may.answer;
              row['request.shiftDate'] = offeredShift && access ? calendarDate(offeredShift.day) : '';
              row['request.caption'] = answering
                ? row['request.deadline']
                : offeredShift && access
                  ? shiftLine(offeredShift)
                  : '';
              row['request.quote'] = request.note ? '“' + request.note + '”' : '';
              row['request.trade'] = answering || queue === 'You accepted' ? 'You would work' : '';
              if (given && row['request.trade']) {
                row['request.returnDate'] = calendarDate(given.day);
                row['request.returnSpan'] = span(given.from, given.to);
                row['request.returnHours'] = hours(given.hours);
                row['request.returnLabel'] = 'You would give up';
              }
              if (receipt && offeredShift) {
                const byMe = reader === request.by;
                row['request.outcomeTitle'] = kind + ' ' + request.status;
                row['request.message'] =
                  request.status === 'approved'
                    ? swap && accepted?.shift
                      ? 'You now work ' +
                        dayTitle(byMe ? shiftById(accepted.shift).day : offeredShift.day) +
                        '.'
                      : dayTitle(offeredShift.day) + (byMe ? ' is no longer yours.' : ' is now yours.')
                    : byMe
                      ? 'Nothing changes.'
                      : (request.status === 'cancelled' ? people[request.by].first + ' cancelled it. ' : '') +
                        'Nothing changes for you.';
              } else if (reader === request.by) {
                row['request.message'] = accepted
                  ? people[accepted.who].first +
                    ' accepted. You still work this shift until a manager approves.'
                  : request.parties.every((p) => p.reply === 'declined')
                    ? 'Nobody took it. You still work this shift.'
                    : swap
                      ? 'You each work your own shift until then.'
                      : 'You still work this shift until then.';
              } else if (answering && !access) {
                row['request.message'] =
                  'The shift’s day and times are not available yet, so you cannot accept it.';
              } else if (!answering) {
                row['request.message'] = party?.ceased
                  ? 'No longer needed. Nothing changes for you.'
                  : party?.reply === 'declined'
                    ? 'You declined. Nothing changes for you.'
                    : party?.reply === 'accepted'
                      ? 'You accepted. It now waits for a manager. The shift is not yours until then.' +
                        (request.due ? ' It ends ' + byWhen(request.due) + ' if not approved.' : '')
                      : 'You can read this request. Answering requests is not turned on for you.';
              }
              if (offeredShift && access && answering) {
                const before = scheduleOf(current, reader);
                const after = shiftsIf(before, given?.id ?? null, { ...offeredShift, of: reader });
                const day = offeredShift.day;
                row['request.offerDay'] = calendarDate(day);
                const was = weekHours(before, day),
                  will = weekHours(after, day);
                const had = daysInARow(before, day),
                  has = daysInARow(after, day);
                row['request.hoursAfter'] = hours(will);
                row['request.hoursNow'] = will === was ? 'No change' : hours(was) + ' now';
                row['request.daysAfter'] = String(has);
                row['request.daysNow'] = had === has ? 'No change' : had + ' now';
              }
              row['request.progress'] = progress;
              row['request.askerNote'] = request.note ?? '';
              row['request.askerName'] = people[request.by].name;
              row['request.replyByShown'] = request.due ? byWhen(request.due) : '';
            }
            return row;
          },
          display: (_, sample) => sample,
          eventLabel: 'Manager decision',
          events: canDecide
            ? [true, false].map((approve) => ({
                label: approve ? 'Approve' : 'Reject',
                apply: () =>
                  approve && !validExchange
                    ? incomplete
                    : commit(decide(world, approve, '', false, current.request)).message,
              }))
            : [],
          apply(op, { choices, answers }) {
            if (current !== world) return { ok: false, message: 'The request changed. Review it again.' };
            if (op === 'request.switchCover' && !failed && !options.size && !send)
              return { ok: true, message: '' };
            if (op === 'request.switchSwap' && !failed && !available.size && !sendSwap)
              return { ok: true, message: '' };
            if (op === 'request.findSwap' && !sendSwap) return { ok: true, message: '' };
            if (op === 'request.swap' && !sendSwap) {
              const picks = choices.map((c) => c['offer.key'] ?? '');
              if (!picks.length || gains.length !== picks.length || gains.some((s, i) => s.id !== picks[i]))
                return { ok: false, message: 'Review the return shifts again.' };
              return commit(
                ask(current, { kind: 'swap', shift: key, picks, note: answers['request.askerNote'] ?? '' }),
              );
            }
            if (op === 'request.retrySearch' && failed && (!send || !sendSwap)) {
              world = {
                ...current,
                env: { ...current.env, server: { ...current.env.server, search: 'fine' } },
              };
              return { ok: true, message: '' };
            }
            if (op === 'request.findCover' && !send) return { ok: true, message: '' };
            if (op === 'request.cover' && !send) {
              if (context.search === 'noCover')
                return { ok: false, message: 'The choices changed. Review who can be asked.' };
              const picks = choices.map((c) => c['eligible.key'] ?? '');
              if (
                choices.some(
                  (c, i) =>
                    !actors.some(
                      (p) => p !== 'maya' && p === picks[i] && people[p].name === c['eligible.name'],
                    ),
                )
              )
                return { ok: false, message: 'Review the selected coworkers and their names.' };
              return commit(
                ask(current, { kind: 'cover', shift: key, picks, note: answers['request.askerNote'] ?? '' }),
              );
            }
            if (op === 'request.cancel' && withdraw) return commit(cancel(world, reader, related));
            if (related && party && (op === 'request.accept' || op === 'request.decline'))
              return commit(
                answer(world, reader, op === 'request.accept', answers['asked.replyNote'] ?? '', related.id),
              );
            return { ok: false, message: 'Operation unavailable.' };
          },
        };
      };
    },
  };
}

const calendarDate = (day: number) => new Date(Date.UTC(2026, 11, day)).toISOString().slice(0, 10);

// A display edit cannot silently send an invitation for a different shift.
function validShift(values: Context) {
  const shift = shiftById(values['shift.key'] ?? '');
  return (
    !!shift &&
    values['shift.dayShown'] === dayTitle(shift.day) &&
    values['shift.start'] === String(shift.from) &&
    values['shift.end'] === String(shift.to) &&
    (!('shift.hours' in values) || values['shift.hours'] === String(shift.hours))
  );
}

// Compare each possible exchange independently. A choice of two shifts never
// means Maya will work both.
function forecast(row: Context, before: Shift[], own: Shift, gains: Shift[]) {
  const after = gains.map((gain) => shiftsIf(before, own.id, { ...gain, of: 'maya' }));
  const compare = (count: typeof daysOff, write: (n: number) => string, metric: string) => {
    const now = count(before, own.day);
    const values = [...new Set(after.map((s) => count(s, own.day)))].sort((a, b) => a - b);
    const low = write(values[0]!);
    row['shift.give' + metric] =
      values.length === 1 ? low : low + (values.length === 2 ? ' or ' : ' to ') + write(values.at(-1)!);
    row['shift.before' + metric] =
      after.length === 1 && values[0] === now ? 'No change' : write(now) + ' now';
  };
  compare(weekHours, hours, 'Hours');
  compare(daysOff, String, 'Days');
  const differences = gains.map((gain) =>
    allocationOf(own)
      .filter((a) => allocationOf(gain).find((b) => b.term === a.term)?.value !== a.value)
      .map((a) => a.term.toLowerCase()),
  );
  const terms = differences[0]!;
  const label = terms.length > 1 ? terms.slice(0, -1).join(', ') + ' and ' + terms.at(-1) : terms[0];
  row['request.returnHeading'] = gains.length > 1 ? 'You would work one of' : '';
  row['request.reviewTitle'] = gains.length === 1 ? 'If the swap goes through' : 'If one of them accepts';
  row['request.returnWarning'] = !differences.some((d) => d.length)
    ? ''
    : gains.length === 1
      ? 'A different ' + label + ' from your shift.'
      : 'Some are at a different place or job from your shift.';
}

function returnFacts(s: Shift, details: boolean): Context {
  const own = people[s.of].under === 'dana';
  return {
    'offer.key': s.id,
    'offer.name': people[s.of].name,
    'offer.day': dayTitle(s.day),
    'offer.date': calendarDate(s.day),
    'offer.span': span(s.from, s.to),
    'offer.hours': hours(s.hours) + ' hours',
    'offer.summary': span(s.from, s.to) + ' · ' + hours(s.hours) + ' hours',
    'offer.team': own ? 'My team' : 'Another team',
    'offer.manager': own ? '' : people.luis.name,
    'offer.available': 'yes',
    ...(details
      ? { 'offer.breaks': segmentsLine(s), 'offer.allocation': allocationLine(s), 'offer.work': work }
      : {}),
  };
}

function outcome(request: Request, reader: PersonId) {
  const party = partyOf(request, reader);
  if (request.status === 'cancelled') return 'Request cancelled';
  if (party?.reply === 'declined') return 'You declined';
  if (party?.ceased) return 'This invitation has closed';
  if (request.status === 'approved') return 'Approved · Schedule updated';
  if (request.status === 'rejected') return 'Rejected · Schedule unchanged';
  if (request.stage === 'onManager')
    return party?.reply === 'accepted'
      ? 'Accepted · Waiting for manager approval'
      : 'Waiting for manager approval';
  return reader === request.by
    ? 'Waiting for replies'
    : people[request.by].first + (request.kind === 'swap' ? ' asked you to swap' : ' asked you for cover');
}
