/**
 * The design: every screen of shift swap and cover, for the three people a request passes
 * through. One flow serves both kinds. A cover asks people; a swap asks people for a shift of
 * theirs. Everything else is the same screen.
 *
 * A screen is a function of the world (model.ts), of whose phone it is, and of where that phone
 * is. Each fact drawn is bound to the catalog (catalog.ts) and each control names the rules that
 * let it show (rules.ts). Where a gap is open the screen draws its fallback, so the bench can
 * show the design as meant and as it could be built today.
 *
 * The words on the screens are this design's own, plain and few.
 */
import type { Piece, Screen, Tone, Withheld } from '../../kit.ts';
import type { Bind, GapId, Seat } from './catalog.ts';
import {
  answer,
  replyBlock,
  ask,
  cancel,
  cannotStart,
  byWhen,
  clock,
  dayTitle,
  decide,
  directionOf,
  eligibleCover,
  eligibleSwap,
  holder,
  hours,
  hoursUntil,
  allocationLine,
  allocationOf,
  daysInARow,
  daysOff,
  lengthOf,
  INELIGIBLE,
  NOW,
  shiftsIf,
  stops,
  weekDays,
  elsewhere,
  dateOf,
  rangeOf,
  DAYS_OFF,
  weekHours,
  weekStart,
  segmentsLine,
  segmentsOf,
  segmentTimes,
  offers,
  openOn,
  partyOf,
  people,
  scheduleOf,
  seenBy,
  shiftById,
  shiftKnown,
  span,
  THE_SHIFT,
  work,
  worldAt,
  type Moment,
  type Party,
  type PersonId,
  type Reason,
  type Request,
  type Result,
  type Shift,
  type World,
  type Env,
} from './model.ts';
import { REAL, type Kind, type RuleId } from './rules.ts';

type P = Piece<Bind, RuleId>;
type S = Screen<Bind, RuleId>;

// ---------------------------------------------------------------------------------- a phone

/** Where a phone is, and what its holder has entered and not yet sent. */
export interface Nav {
  at: 'week' | 'shift' | 'pick' | 'hub' | 'request' | 'incoming' | 'team' | 'list' | 'review';
  /** Where a request's page was opened from, and so where closing it goes. */
  from: 'week' | 'hub' | 'shift';
  kind: Kind;
  /** Chosen for the request: people for a cover, shifts for a swap. */
  picks: string[];
  /** A day chosen in the calendar of shifts to swap for, to show only that day. */
  day: number | null;
  note: string;
  scope: 'own' | 'other';
  query: string;
  /** What stands over the page. */
  over: 'send' | 'confirm' | 'reasons' | null;
  reasons: Reason[] | null;
  /** What this phone just did, said back until it moves on. */
  did: 'accepted' | 'declined' | 'approved' | 'rejected' | null;
  error: string | null;
  toast: string | null;
  /** Closed requests whose news this phone has opened. Kept on the phone, nowhere else. */
  seen: string[];
  /** A closed request opened to be read again, by its id. */
  past: string | null;
  /** The week the Schedule shows, counted from this one: -1 to 2. The story is in the next. */
  week: number;
  /** The days shown: the scheduled ones, or the others. */
  show: 'scheduled' | 'free';
}

export const navFor = (seat: Seat): Nav => ({
  at: seat === 'manager' ? 'team' : 'week',
  kind: 'swap',
  from: 'week',
  picks: [],
  day: null,
  note: '',
  scope: 'own',
  query: '',
  over: null,
  reasons: null,
  did: null,
  error: null,
  toast: null,
  seen: [],
  past: null,
  week: 1,
  show: 'scheduled',
});

/** A phone started over, keeping only what it has already seen. */
const fresh = (p: Phone, patch: Partial<Nav>): Nav => ({ ...navFor(p.seat), seen: p.nav.seen, ...patch });

export interface Phone {
  seat: Seat;
  world: World;
  nav: Nav;
  /** Move within this phone. */
  go(patch: Partial<Nav>): void;
  /** Change the world. Every phone sees what comes of it. */
  act(run: (world: World) => Result): Result;
}

// ---------------------------------------------------------------------------------- words

const KIND: Record<Kind, string> = { swap: 'Swap', cover: 'Cover' };

/** What a phone just did, said for a moment. Declining and cancelling are no success, and are not marked as one. */
const toastOf = (text: string | null): S['toast'] => (text ? { text, tone: text === 'Request declined' || text === 'Request cancelled' ? 'neutral' : 'success' } : undefined);

const STAGE: Record<string, { text: string; tone: Tone }> = {
  onCoworkers: { text: 'Waiting for a coworker', tone: 'info' },
  onManager: { text: 'Waiting for a manager', tone: 'info' },
};

/** `filled`: someone accepted, so an ask the system withdrew was no longer needed. With nobody accepted, it was withdrawn because that coworker could no longer take the shift. */
const REPLY = (party: Party, filled = true): { text: string; tone: Tone } =>
  party.ceased
    ? { text: filled ? 'Not needed' : 'No longer eligible', tone: 'neutral' }
    : party.reply === 'accepted'
      ? { text: 'Accepted', tone: 'positive' }
      : party.reply === 'declined'
        ? { text: 'Declined', tone: 'negative' }
        : { text: 'No reply yet', tone: 'neutral' };

const OUTCOME = (request: Request): { text: string; tone: Tone } =>
  request.status === 'approved'
    ? { text: 'Approved', tone: 'positive' }
    : request.status === 'rejected'
      ? { text: 'Rejected', tone: 'negative' }
      : { text: request.ended === 'lapsed' ? 'Ran out of time' : 'Cancelled', tone: 'neutral' };


/** `Sam Okafor`, `Sam and Priya`, `Sam, Priya and 2 more`: short enough for one line of a row. */
const shortNames = (ids: readonly PersonId[]): string =>
  ids.length === 1
    ? people[ids[0]!].name
    : ids.length === 2
      ? `${people[ids[0]!].first} and ${people[ids[1]!].first}`
      : `${people[ids[0]!].first}, ${people[ids[1]!].first} and ${ids.length - 2} more`;

/** Where an open request stands, in a word or two, for the shift it is on. */
const standingBadge = (request: Request): { text: string; tone: Tone } =>
  request.stage === 'onManager'
    ? { text: 'Waiting for a manager', tone: 'info' }
    : request.parties.every((party) => party.reply === 'declined')
      ? { text: 'Declined', tone: 'negative' }
      : { text: `${KIND[request.kind]} asked`, tone: 'info' };

// ---------------------------------------------------------------------------------- shared pieces

const built = (world: World, gap: GapId): boolean => world.env.built[gap];

const TIMES: Bind = {
  derived: ['shift.start', 'shift.end'],
  how: 'The start and the end, as times of day.',
};

/** How much of a shift a card holds: its lines in brief, or its day as steps with where it is charged under it. */
type Density = 'brief' | 'full';

const SEGMENTS: Bind = 'shift.segments';
const ALLOCATION: Bind = 'shift.allocation';

/**
 * What a shift card holds under its title. `bound`: the shift is the reader's own, so each line
 * is bound to its own fact. Otherwise the card says where the whole of it comes from.
 * `thin`: only a start, an end and a total are known (a request on the old lane carries no more).
 * `dated`: the card names its day. A sheet that already has the day as its title leaves it out.
 */
function shiftLines(s: Shift, density: Density, bound: boolean, thin = false, dated = true): P[] {
  const b = (bind: Bind): Bind | undefined => (bound ? bind : undefined);
  const day: P = { t: 'text', look: 'strong', text: dayTitle(s.day), bind: b({ derived: ['shift.start'], how: 'The day the shift starts.' }) };
  const times: P = { t: 'pair', line: true, term: span(s.from, s.to), value: { text: `${hours(lengthOf(s))} hours`, bind: b('shift.hours') }, bind: b(TIMES) };
  if (thin) return [day, times];
  const job: P = { t: 'text', look: dated ? 'small' : 'strong', text: work, bind: b('shift.label') };
  const lines: P[] = dated ? [day, times, job] : [job, times];
  if (density === 'brief') {
    lines.push(
      { t: 'text', look: 'small', text: segmentsLine(s), bind: b(SEGMENTS), why: 'The meal and the breaks in a line. The whole day is on the shift itself.' },
      { t: 'text', look: 'small', text: allocationLine(s), bind: b(ALLOCATION), fr: ['FR-SHARED-06'] },
    );
  } else {
    lines.push({
      t: 'steps',
      bind: b(SEGMENTS),
      fr: ['FR-SHARED-05'],
      why: 'The day in order, as the Schedule shows a shift: its start, the meal and the breaks, its end. None has begun, so each is a number.',
      steps: [
        { label: 'Start', status: clock(s.from) },
        ...segmentsOf(s).map((segment) => ({ label: segment.label, status: segmentTimes(segment) })),
        { label: 'End', status: clock(s.to) },
      ],
    });
  }
  return lines;
}

/** Where a shift is charged, in a card of its own under the shift's. */
function allocationCard(s: Shift, bound: boolean): P {
  return {
    t: 'card',
    bind: bound ? ALLOCATION : undefined,
    fr: ['FR-SHARED-06'],
    why: 'Each line is named as the source names it. A shift can have more or fewer of them.',
    kids: [{ t: 'text', look: 'strong', text: 'Labor allocation' }, ...allocationOf(s).map((a): P => ({ t: 'pair', term: a.term, value: a.value }))],
  };
}

/** A shift from the reader's own schedule: every fact on it is mapped. */
function ownShift(s: Shift, title: string | null, density: Density = 'brief'): P[] {
  const card: P = {
    t: 'card',
    fr: ['FR-SHARED-01', 'FR-SHARED-02', 'FR-SHARED-07'],
    kids: [...(title ? [{ t: 'text', look: 'label', text: title } as P] : []), ...shiftLines(s, density, true, false, title !== null)],
  };
  return density === 'full' ? [card, allocationCard(s, true)] : [card];
}

/**
 * A shift named by a request, for whoever reads the request. On the new lane the request holds
 * only the shift's id. The reader's own shift is found in their schedule by that id (gap 14),
 * whole. Anyone else's comes by following its link (gap 9). With neither there is nothing
 * honest to draw.
 */
function requestShift(world: World, request: Request, shiftId: string, reader: PersonId, title: string, density: Density = 'brief'): P[] {
  const s = shiftById(shiftId);
  const how = shiftKnown(world, request, shiftId, reader);
  const fr = ['FR-SHARED-01', 'FR-SHARED-02', 'FR-SHARED-08'];
  if (!how) {
    return [
      {
        t: 'card',
        fr,
        bind: { gap: 9, how: 'The request carries the shift\'s id and no times.' },
        why: 'Drawn only to show what is missing. This seat cannot ship while gap 9 is open.',
        kids: [
          { t: 'text', look: 'label', text: title },
          { t: 'text', look: 'small', text: 'Its day and times cannot be shown yet.' },
        ],
      },
    ];
  }
  const bind: Bind =
    how === 'carried'
      ? shiftId === request.shift
        ? 'request.shift'
        : 'asked.shift'
      : how === 'joined'
        ? { gap: 14, how: 'Found in the reader\'s own schedule by the shift\'s id: the whole shift, as the schedule holds it.' }
        : { gap: 9, how: 'Read by following the shift\'s link: the whole shift, its parts and where it is charged. It loads after the request, and can fail by itself.' };
  const card: P = { t: 'card', fr, bind, kids: [{ t: 'text', look: 'label', text: title }, ...shiftLines(s, density, how === 'joined', how === 'carried')] };
  return density === 'full' && how !== 'carried' ? [card, allocationCard(s, how === 'joined')] : [card];
}

/** A line of a week: the day, the work, its times, its hours. */
/** Whether a day is behind today, today, or ahead: what its date block's shade says. */
const tense = (day: number): 'past' | 'today' | 'future' => (day === NOW.day ? 'today' : day < NOW.day ? 'past' : 'future');

function dayRow(s: Shift, extra: Partial<Extract<P, { t: 'row' }>> = {}): P {
  return {
    t: 'row',
    lead: { date: s.day, time: tense(s.day) },
    title: { text: work, bind: 'shift.label' },
    sub: { text: span(s.from, s.to), bind: TIMES },
    end: { text: hours(lengthOf(s)), bind: 'shift.hours' },
    ...extra,
  };
}

// ---------------------------------------------------------------------------------- a week, drawn

const OWN_WEEK: Bind = {
  derived: ['shift.start', 'shift.end', 'shift.hours'],
  how: 'The reader\'s own shifts in the week, as they stand and as they would be.',
};

/**
 * The reader's week as a calendar: the days they work, the shift they would give away and the
 * one they would take. Two weeks when the two shifts fall in different ones.
 */
function weekStrip(mine: readonly Shift[], lose: Shift | null, gains: readonly Shift[], says: Pick<P, 'bind' | 'why' | 'fr'>): P {
  const starts = [...new Set([lose, ...gains].filter((s): s is Shift => !!s).map((s) => weekStart(s.day)))].sort((a, b) => a - b);
  const one = gains.length === 1;
  return {
    t: 'days',
    ...says,
    weeks: starts.map((start) =>
      weekDays(start).map((day) => ({
        day,
        has: mine.some((s) => s.day === day && s.id !== lose?.id),
        change: one && gains[0]!.day === day ? ('gain' as const) : lose?.day === day ? ('lose' as const) : undefined,
        count: !one && gains.some((s) => s.day === day) ? 1 : undefined,
        today: day === NOW.day,
      })),
    ),
    key: [
      { mark: 'has', text: 'You work' },
      ...(lose ? [{ mark: 'lose' as const, text: 'You give up' }] : []),
      ...(one ? [{ mark: 'gain' as const, text: 'You take' }] : gains.length ? [{ mark: 'count' as const, text: 'You take one' }] : []),
    ],
  };
}

/** What a change comes to: the week's hours and one more count, each as it would be, with how it is now under it. */
function weekFigures(before: readonly Shift[], after: readonly Shift[], day: number, second: 'off' | 'row', says: Pick<P, 'bind' | 'why' | 'fr'>): P {
  const count = second === 'off' ? daysOff : daysInARow;
  const [was, will] = [weekHours(before, day), weekHours(after, day)];
  const [had, has] = [count(before, day), count(after, day)];
  return {
    t: 'figures',
    ...says,
    items: [
      { label: 'Week\'s hours', value: hours(will), sub: will === was ? 'No change' : `${hours(was)} now` },
      { label: second === 'off' ? 'Days off' : 'Days in a row', value: String(has), sub: has === had ? 'No change' : `${had} now` },
    ],
  };
}

/** `30:00`, `30:00 or 34:00`, `26:00 to 34:00`: one count over the ways a request could go. */
const among = (values: readonly number[], write: (n: number) => string): string => {
  const set = [...new Set(values)].sort((a, b) => a - b);
  return set.length === 1 ? write(set[0]!) : set.length === 2 ? `${write(set[0]!)} or ${write(set[1]!)}` : `${write(set[0]!)} to ${write(set.at(-1)!)}`;
};

/** The same two counts when more than one shift was asked for: each as it could come out. */
function weekFiguresAmong(before: readonly Shift[], afters: readonly (readonly Shift[])[], day: number, says: Pick<P, 'bind' | 'why' | 'fr'>): P {
  return {
    t: 'figures',
    stack: true,
    ...says,
    items: [
      { label: 'Week\'s hours', value: among(afters.map((after) => weekHours(after, day)), hours), sub: `${hours(weekHours(before, day))} now` },
      { label: 'Days off', value: among(afters.map((after) => daysOff(after, day)), String), sub: `${daysOff(before, day)} now` },
    ],
  };
}

/** Every open request the reader is part of, with which way it runs and whether they can answer it. */
function mine(world: World, seat: Seat, who: PersonId): { request: Request; direction: 'outgoing' | 'incoming'; toAnswer: boolean }[] {
  const request = world.request;
  if (!request || !world.env.may.read) return [];
  const direction = directionOf(request, who);
  if (!direction) return [];
  return [{ request, direction, toAnswer: offers(request, seat, who).answer && world.env.may.answer }];
}

/** A request that still waits for the reader's own reply. */
const awaitsMe = (request: Request, seat: Seat, who: PersonId): boolean => directionOf(request, who) === 'incoming' && offers(request, seat, who).answer;

/** A request the reader still has a part in: one they asked, or one they accepted. */
const stillMine = (request: Request, who: PersonId): boolean => directionOf(request, who) === 'outgoing' || partyOf(request, who)?.reply === 'accepted';

/**
 * The way in to requests: quick links at the head of the Schedule. One for what is asked of the
 * reader, with a count, and one for what is under way. A link shows only while something lies
 * behind it, and without the permission to read requests there is neither.
 */
/** The closed request whose ending the reader has not been told yet, where a receipt says how it ended. */
function unreadNews(p: Phone): Request | undefined {
  const who = holder[p.seat];
  const last = p.world.closed[0];
  const part = last ? partyOf(last, who) : undefined;
  const due =
    last &&
    receipt(p.world, last) &&
    !p.nav.seen.includes(last.id) &&
    (last.by === who ? last.ended !== 'withdrawn' : !!part && !part.ceased && (last.status === 'cancelled' ? part.reply !== 'declined' : part.reply === 'accepted'));
  return due ? last : undefined;
}

function requestLinks(p: Phone): P[] {
  const who = holder[p.seat];
  const all = mine(p.world, p.seat, who);
  const toAnswer = all.filter((x) => awaitsMe(x.request, p.seat, who));
  // A request the reader declined, or was no longer needed for, is over for them: it is in neither.
  const pending = all.filter((x) => !awaitsMe(x.request, p.seat, who) && stillMine(x.request, who));
  const items: Extract<P, { t: 'links' }>['items'][number][] = [];
  const { way } = p.world.env;
  const always = way.links === 'always' && p.world.env.may.read;
  if (toAnswer.length || always) {
    items.push({
      label: 'Incoming requests',
      icon: 'incoming',
      count: toAnswer.length || undefined,
      spoken: toAnswer.length ? `Incoming requests, ${toAnswer.length} waiting for your answer` : undefined,
      act: () => p.go(toAnswer.length ? { at: 'incoming', from: 'week', toast: null } : { at: 'hub', toast: null }),
      bind: { derived: ['request.direction', 'request.mayAccept'], how: 'How many requests from others the server still lets the reader answer.' },
      gate: ['may.read'],
      fr: ['FR-SWAP-38', 'FR-COVER-26'],
      why: 'What is asked of you leads the Schedule, with a count of how many wait for an answer. It shows only while one does. One request opens as it is; more than one would open as a list, and each from there. The existing web app keeps this on a home tile and in the calendar. The icon set has no tray for what comes in: its download mark is the nearest.',
    });
  }
  if (pending.length || always) {
    items.push({
      label: 'Pending requests',
      icon: 'pending',
      act: () => p.go({ at: 'hub', toast: null }),
      bind: { derived: ['request.direction', 'request.waitsOn', 'asked.reply'], how: 'Whether the reader has an open request they asked, or accepted and now wait on.' },
      gate: ['may.read'],
      fr: ['FR-SHARED-19'],
      why: 'What you asked, and what you accepted, while it is still under way. It shows only while something is. It carries no count: a count is work waiting for the reader, and this waits on someone else. The icon set has no hourglass: its pending actions mark is the nearest.',
    });
  }
  // One way a closed request could be told: a link of its own, with a dot while there is news.
  const past = way.news === 'dot' ? p.world.closed.filter((request) => directionOf(request, who) && receipt(p.world, request)) : [];
  if (past.length) {
    const fresh = !!unreadNews(p);
    items.push({
      label: 'Past requests',
      icon: 'past',
      unread: fresh,
      spoken: fresh ? 'Past requests, 1 new' : undefined,
      act: () => p.go({ at: 'hub', seen: [...p.nav.seen, ...past.map((request) => request.id)], toast: null }),
      bind: { gap: 12, how: 'Closed requests, and whether one has closed since the reader last looked. That it is new is kept on the phone.' },
      gate: ['may.read', 'may.see.history'],
      fr: ['FR-SWAP-60', 'FR-SHARED-24'],
      why: 'An option still open: closed requests get a link of their own, and a dot says one has just closed.',
    });
  }
  return items.length ? [{ t: 'links', name: 'Requests', items }] : [];
}

// ---------------------------------------------------------------------------------- the request, read by whoever asked

/** Nobody asked can still say yes: each declined, or was withdrawn by the system. */
function noOneLeft(request: Request): boolean {
  return request.stage === 'onCoworkers' && request.parties.every((party) => party.reply === 'declined' || party.ceased);
}

const stoppedName = (request: Request): string => (request.parties.every((party) => party.reply === 'declined') ? 'Everyone declined' : 'No one can take it');

/** Where the request stands on its way, and what the asker is still down for. */
function standing(request: Request): P[] {
  const taker = request.parties.find((party) => party.reply === 'accepted');
  if (noOneLeft(request)) {
    return [
      {
        t: 'track',
        at: 1,
        of: 3,
        name: stoppedName(request),
        over: 'stopped',
        bind: { derived: ['asked.reply', 'asked.withdrawn'], how: 'Every coworker asked has declined, or the system withdrew the ask from them.' },
        fr: ['FR-SWAP-34', 'FR-COVER-22'],
        why: 'What the service does when everyone declines was never observed. The request stays open, so the screen says what to do next.',
      },
      { t: 'text', look: 'small', text: request.kind === 'swap' ? 'Nobody took it. You each still work your own shift.' : 'Nobody took it. You still work this shift.', bind: { none: 'Words of ours.' } },
    ];
  }
  return [
    {
      t: 'track',
      at: request.stage === 'onManager' ? 2 : 1,
      of: 3,
      name: STAGE[request.stage]!.text,
      bind: 'request.waitsOn',
      fr: ['FR-SWAP-28', 'FR-COVER-19', 'FR-SHARED-22'],
      why: 'Three steps: a coworker accepts, a manager approves, it is done. The stage is drawn as how far along it is. The existing web app says it in a title and a banner apart.',
    },
    {
      t: 'text',
      look: 'small',
      text:
        request.stage === 'onManager'
          ? `${people[taker!.who].first} accepted. You still work this shift until a manager approves.`
          : request.kind === 'swap'
            ? 'You each work your own shift until then.'
            : 'You still work this shift until then.',
      bind: { none: 'Words of ours.' },
      why: 'The stage is always said with who is still down to work.',
    },
  ];
}

/** Everyone asked, each with their reply. */
function asked(world: World, request: Request, reader: PersonId): P {
  return {
    t: 'group',
    title: 'Asked',
    bind: 'request.asked',
    fr: ['FR-SWAP-29', 'FR-SWAP-33', 'FR-SWAP-34', 'FR-COVER-20'],
    why: 'Whoever asked sees everyone and how each replied. A coworker never sees this list: they see only their own ask.',
    kids: seenBy(request, reader).map((party): P => {
      const theirs = party.shift ? shiftById(party.shift) : null;
      const known = theirs && shiftKnown(world, request, theirs.id, reader);
      return {
        t: 'row',
        lead: { initials: people[party.who].initials },
        title: { text: people[party.who].name, bind: 'asked.name' },
        sub: theirs
          ? known
            ? {
                text: `${dayTitle(theirs.day)} · ${span(theirs.from, theirs.to)}`,
                bind: known === 'carried' ? 'asked.shift' : { gap: 9, how: 'Read by following the shift\'s link.' },
              }
            : { text: 'Their shift cannot be shown yet', bind: { gap: 9, how: 'The request carries the shift\'s id and no times.' } }
          : undefined,
        more: party.note ? [{ text: `“${party.note}”`, bind: 'asked.replyNote' as Bind, why: 'What they said with their reply. When they replied is left off the row.' }] : [],
        badge: {
          ...REPLY(party, request.parties.some((one) => one.reply === 'accepted')),
          bind: party.ceased ? 'asked.withdrawn' : 'asked.reply',
          fr: ['FR-SWAP-31', 'FR-SWAP-32', 'FR-COVER-21', 'FR-COVER-22'],
        },
      };
    }),
  };
}

/** When a reply is wanted by, as the system set it, and the note sent with the request. */
function requestFacts(request: Request, noteTerm: string): P[] {
  const out: P[] = [];
  if (request.due) {
    // Once someone has accepted nobody is left to reply: the same day is when the request ends.
    out.push({ t: 'pair', term: request.stage === 'onManager' ? 'Ends if not approved by' : 'Reply by', value: { text: byWhen(request.due), bind: 'request.replyByShown' },
      gate: ['limit.reply-by'],
      fr: ['FR-SHARED-16'],
      why: 'The owner\'s ruling: the system sets the reply-by, from the employer\'s configuration and in some places from regulation. Whoever asks never sets it. It is worked out when the request is processed, so it is shown only once the request carries it, whole, as a date and a time.',
    });
  }
  if (request.note) {
    out.push({ t: 'quote', initials: people[request.by].initials, name: noteTerm, text: { text: `“${request.note}”`, bind: 'request.askerNote' }, fr: ['FR-SHARED-15'] });
  }
  return out;
}

/** The rules that keep Cancel off a request, as it stands for this reader. */
function cancelStops(p: Phone, request: Request): RuleId[] {
  const out: RuleId[] = [];
  if (!p.world.env.may.cancel) out.push('may.cancel');
  if (!offers(request, p.seat, holder[p.seat]).cancel) out.push('request.offers.cancel');
  return out;
}

/** Cancel, when the role may and the server offers it on this request. */
function cancelButton(p: Phone, request: Request): P[] {
  if (cancelStops(p, request).length) return [];
  return [
    {
      t: 'button',
      kind: 'secondary',
      label: 'Cancel request',
      act:
        p.world.env.way.cancel === 'dialog'
          ? () => p.go({ over: 'confirm' })
          : () => {
              const result = p.act((w) => cancel(w, holder[p.seat], request));
              p.go(result.ok ? { at: 'week', over: null, toast: 'Request cancelled' } : { error: 'error' in result ? result.error : null });
            },
      bind: 'request.mayCancel',
      gate: ['may.cancel', 'request.offers.cancel'],
      fr: ['FR-SHARED-09', 'FR-SWAP-35', 'FR-COVER-24'],
      why: 'The quiet button at the foot of the page. The filled red button is kept for the dialog that confirms, which opens over the page. A swap just sent comes back with no actions, so the request is read again before this can show (gap 5).',
    },
  ];
}

/** Everyone declined: one button ends the request and opens the list again, on the same kind. */
function askAgain(p: Phone, request: Request): P[] {
  // The request itself is what stands on the shift now; anything else that would stop a new ask still does.
  if (!noOneLeft(request) || cancelStops(p, request).length || stops(p.world, request.kind).some((rule) => rule !== 'shift.has.request')) return [];
  return [
    {
      t: 'button',
      kind: 'primary',
      label: 'Ask someone else',
      act: () => {
        const result = p.act((w) => cancel(w, holder[p.seat], request, true));
        p.go(result.ok ? fresh(p, { at: 'pick', kind: request.kind, note: request.note ?? '' }) : { error: 'error' in result ? result.error : null });
      },
      bind: 'request.mayCancel',
      gate: ['may.cancel', 'request.offers.cancel', request.kind === 'swap' ? 'may.ask.swap' : 'may.ask.cover', request.kind === 'swap' ? 'shift.offers.swap' : 'shift.offers.cover'],
      fr: ['FR-SWAP-34', 'FR-COVER-22'],
      why: 'A shift holds one open request, so asking again means ending this one first. One press does both, and keeps the note.',
    },
  ];
}

const confirmCancel = (p: Phone, expected = p.world.request): S['dialog'] => ({
  title: 'Cancel this request?',
  text: ((taker) => (taker ? `${people[taker.who].first} already accepted. Your shift stays yours.` : 'Your shift stays yours.'))(p.world.request?.parties.find((party) => party.reply === 'accepted')),
  actions: [
    { t: 'button', kind: 'secondary', label: 'Keep request', act: () => p.go({ over: null }) },
    {
      t: 'button',
      kind: 'danger',
      label: 'Cancel request',
      fr: ['FR-SWAP-36', 'FR-SWAP-37', 'FR-COVER-24', 'FR-COVER-25'],
      why: 'The dialog stays up and busy until the server answers. The existing web app closes it at once. No note is taken here for either kind.',
      act: () => {
        const result = p.act((w) => cancel(w, holder[p.seat], expected));
        p.go(result.ok ? { at: 'week', over: null, toast: 'Request cancelled' } : { over: null, error: 'error' in result ? result.error : null });
      },
    },
  ],
});

// ---------------------------------------------------------------------------------- whoever asks

/**
 * Whether the phone can read how a closed request ended. The owner's ruling: not every system
 * of record gives a receipt when the system itself cancels a request. It may simply disappear.
 * Then the app says nothing. A request can also be withdrawn on another device, or cancelled by
 * a manager at the asker's word, and a notice that it is gone would confuse more than it helps.
 */
const receipt = (world: World, last: Request): boolean =>
  built(world, 12) && world.env.may.read && world.env.may.seeHistory && (last.ended !== 'unfilled' || world.env.server.receipt === 'tells');

/** How a closed request ended, in the reader's own terms: for the card at the head of the week, and for the request's sheet once it has closed. */
function news(last: Request, who: PersonId): { title: string; sub: string; quoted: boolean } {
  const asker = last.by === who;
  const theirs = shiftById(last.shift);
  // An approved swap, said in days: the one the reader now works, and the one that went to the other person.
  const taker = last.parties.find((party) => party.reply === 'accepted');
  const traded = last.kind === 'swap' && taker?.shift ? shiftById(taker.shift) : null;
  const swapped = traded
    ? asker
      ? `${dayTitle(traded.day)} is yours. ${dayTitle(theirs.day)} is ${people[taker!.who].first}’s.`
      : `${dayTitle(theirs.day)} is yours. ${dayTitle(traded.day)} is ${people[last.by].first}’s.`
    : 'Your schedule has changed.';
  const title =
    last.status === 'approved'
      ? `${KIND[last.kind]} approved`
      : last.status === 'rejected'
        ? `${KIND[last.kind]} rejected`
        : last.ended === 'lapsed'
          ? `${KIND[last.kind]} ran out of time`
          : `${KIND[last.kind]} cancelled`;
  const sub =
    last.status === 'approved'
      ? last.kind === 'swap'
        ? swapped
        : asker
          ? `${dayTitle(theirs.day)} is no longer yours.`
          : `${dayTitle(theirs.day)} is now yours.`
      : last.status === 'rejected' && asker && last.decided
        ? `“${last.decided}”`
        : asker && last.ended === 'unfilled'
          ? `${last.parties.length === 1 ? `${people[last.parties[0]!.who].first} can` : 'No one asked can'} no longer take it. Nothing changes.`
          : asker
          ? 'Nothing changes.'
          : last.status === 'cancelled' && last.ended !== 'lapsed'
            ? `${people[last.by].first} cancelled it. Nothing changes for you.`
            : 'Nothing changes for you.';
  return { title, sub, quoted: last.status === 'rejected' && asker && !!last.decided };
}

function week(p: Phone): S {
  const who = holder[p.seat];
  // As the Schedule has it: the weeks in a rail pinned under the top nav, the choice of scheduled
  // days or the others, then the chosen week's days under the name of their month.
  const first = 6 + 7 * p.nav.week;
  const inWeek = (day: number): boolean => day >= first && day <= first + 6;
  const shifts = [...scheduleOf(p.world, who), ...elsewhere(who)].filter((s) => inWeek(s.day));
  const off = DAYS_OFF.filter((one) => one.of === who && inWeek(one.day));
  const scheduled = p.nav.show === 'scheduled';
  const rail: P = {
    t: 'rail',
    name: 'Weeks',
    items: ([[-1, 'Last week'], [0, 'This week'], [1, 'Next week'], [2, 'In 2 weeks']] as const).map(([n, name]) => ({
      kicker: name,
      label: rangeOf(6 + 7 * n, 12 + 7 * n),
      on: n === p.nav.week,
      act: () => p.go({ week: n, toast: null }),
    })),
    bind: { none: 'The calendar\'s own weeks, Sunday to Saturday.' },
    why: 'The Schedule\'s own period selector: its weeks in a rail pinned under the top nav, the chosen one filled. The story is in next week.',
  };
  const filter: P = {
    t: 'choice',
    options: [
      { label: 'Scheduled', on: scheduled, act: () => p.go({ show: 'scheduled', toast: null }) },
      { label: 'Not scheduled', on: !scheduled, act: () => p.go({ show: 'free', toast: null }) },
    ],
    bind: { none: 'The Schedule\'s own choice.' },
    why: 'The Schedule\'s own control: the days with something on them, or the others.',
  };
  const shiftRow = (s: Shift): P => {
    const request = openOn(p.world, s.id);
    const seen = request && (built(p.world, 7) || built(p.world, 14));
    const opens = p.seat === 'requester' && s.id === THE_SHIFT;
    return dayRow(s, {
      mark: opens ? 'go' : undefined,
      // Back from the shift's sheet, or from sending or cancelling: the page is where it was left.
      keep: opens && (p.nav.at === 'shift' || !!p.nav.toast),
      act: opens ? () => p.go({ at: 'shift', toast: null }) : undefined,
      badge: seen
        ? {
            ...standingBadge(request),
            bind: { gap: 7, how: 'The shift says it has an open request; or the request is joined to it by the shift\'s id (gap 14). Its stage and replies come with the request.' },
            gate: ['may.read', 'shift.has.request'],
            fr: ['FR-SHARED-21', 'FR-SWAP-05', 'FR-COVER-23'],
            why: 'The shift says how far its request has come: asked, accepted or declined. It opens onto the request. The existing web app takes the way in away and leaves nothing in its place.',
          }
        : undefined,
    });
  };
  const days: P[] = [];
  for (const month of [...new Set(Array.from({ length: 7 }, (_, i) => dateOf(first + i).month))]) {
    const kids: P[] = [];
    for (let day = first; day <= first + 6; day++) {
      if (dateOf(day).month !== month) continue;
      const works = shifts.filter((s) => s.day === day);
      const away = off.filter((one) => one.day === day);
      if (scheduled) {
        kids.push(...works.map(shiftRow));
        kids.push(
          ...away.map((one): P => ({
            t: 'row',
            lead: { date: day, time: tense(day), again: works.length > 0 },
            title: { text: one.kind, bind: { none: 'A day off asked for, as Time off holds it. Outside this design.' } },
            badge: { text: one.approved ? 'Approved' : 'Pending', tone: one.approved ? 'positive' : 'warning' },
            sub: 'Full day',
            end: hours(one.hours),
          })),
        );
      } else if (!works.length && !away.length) {
        kids.push({ t: 'row', lead: { date: day, time: tense(day) }, quiet: true, title: { text: 'Not scheduled', bind: { none: 'A day with no shift and no day off.' } } });
      }
    }
    if (kids.length) days.push({ t: 'group', title: month, kids });
  }
  if (!days.length) days.push({ t: 'empty', title: 'Nothing to show' });
  const head: P[] = [...requestLinks(p)];
  // A request that closed while the reader was away is said once, at the head of the week.
  const last = unreadNews(p);
  if (last && p.world.env.way.news === 'card') {
    const said = news(last, who);
    head.push({
      t: 'card',
      kids: [
        {
          t: 'row',
          lead: { icon: last.kind },
          title: { text: said.title, bind: { gap: 12, how: 'A closed request and how it ended.' } },
          sub: { text: said.sub, bind: said.quoted ? 'note.text' : { none: 'Words of ours.' } },
          mark: 'go',
          act: () => p.go({ at: last.by === who ? 'request' : 'incoming', from: 'week', past: last.id, seen: [...p.nav.seen, last.id], toast: null }),
          bind: { gap: 12, how: 'A closed request the reader has not opened. That it is new is kept on the phone.' },
          gate: ['may.read', 'may.see.history'],
          fr: ['FR-SWAP-60', 'FR-SHARED-24'],
          why: 'New here. How a request ended is told to both people at the head of the schedule, once, and only where the system of record says how it ended. It opens the request as it closed. Where nothing says, the app says nothing: the request may have been withdrawn on another device, or cancelled by a manager at the asker\'s word.',
        },
      ],
    });
  }
  return {
    id: `${p.seat}.week`,
    name: 'The week',
    bar: { title: 'Schedule', lead: people[who].initials, tools: [{ label: 'Schedule preferences', icon: 'preferences' }] },
    body: [rail, ...head, filter, ...days],
    toast: toastOf(p.nav.toast),
    withheld: p.world.env.may.read ? [] : [{ what: 'Requests, and every way in to them', gate: ['may.read'] }],
    fr: ['FR-SHARED-18'],
  };
}

function shiftSheet(p: Phone): S {
  const base = week(p);
  const { world } = p;
  const s = shiftById(THE_SHIFT);
  const mineStill = scheduleOf(world, 'maya').some((own) => own.id === THE_SHIFT);
  const request = openOn(world, THE_SHIFT);
  const seen = request && (built(world, 7) || built(world, 14));
  const [card, allocation] = ownShift(s, null, 'full') as [P, P];
  // The shift whole first: its parts, then where its hours are charged. What can be done about
  // it comes last (the owner's ruling).
  const body: P[] = [card, allocation];
  const withheld: Withheld<RuleId>[] = [];

  if (request && seen) {
    body.push({
      t: 'group',
      title: 'Request',
      kids: [
        {
          t: 'row',
          lead: { icon: request.kind },
          title: `${KIND[request.kind]} request`,
          sub: { text: noOneLeft(request) ? stoppedName(request) : STAGE[request.stage]!.text, bind: 'request.waitsOn' },
          mark: 'go',
          act: () => p.go({ at: 'request', from: 'shift' }),
          bind: { gap: 7, how: 'The shift\'s open request; or the request joined to it by the shift\'s id (gap 14).' },
          gate: ['may.read', 'shift.has.request'],
          fr: ['FR-SHARED-21', 'FR-SWAP-05', 'FR-COVER-23'],
          why: 'The shift says where its request stands and opens onto it. The request is read and cancelled in one place: its own sheet, which opens over this one.',
        },
      ],
    });
  } else if (!request && mineStill) {
    const ways: P[] = [];
    for (const kind of ['swap', 'cover'] as const) {
      const stopped = stops(world, kind);
      if (stopped.length) withheld.push({ what: kind === 'swap' ? 'Ask to swap' : 'Ask for cover', gate: stopped });
      if (cannotStart(world, kind)) continue;
      ways.push({
        t: 'row',
        lead: { icon: kind },
        title: kind === 'swap' ? 'Ask to swap' : 'Ask for cover',
        sub: kind === 'swap' ? 'Trade it for a coworker\'s shift' : 'A coworker takes it',
        mark: 'go',
        act: () => p.go(p.nav.kind === kind ? { at: 'pick', over: null, error: null, query: '', day: null } : fresh(p, { at: 'pick', kind })),
        bind: 'shift.mayAsk',
        gate: [kind === 'swap' ? 'may.ask.swap' : 'may.ask.cover', kind === 'swap' ? 'shift.offers.swap' : 'shift.offers.cover', 'lane'],
        fr: kind === 'swap' ? ['FR-SWAP-01', 'FR-SWAP-02', 'FR-SWAP-04'] : ['FR-COVER-01', 'FR-COVER-02'],
        why: 'Shown only when the role may ask and the server offers it on this shift. The app checks no date and no lock of its own. It opens straight onto who is eligible. Coming back to the same ask finds what was chosen still chosen.',
      });
    }
    if (ways.length) {
      body.push({
        t: 'group',
        title: 'Can\'t work it?',
        kids: ways,
        fr: ['FR-SWAP-03', 'FR-COVER-03'],
        why: 'With neither way offered the whole group is gone.',
      });
    }
  }
  return {
    ...base,
    id: 'requester.shift',
    name: request ? 'The shift, asked' : 'The shift',
    toast: undefined,
    withheld,
    sheet: {
      title: dayTitle(s.day),
      sub: 'Work shift',
      badge: request && seen ? { ...standingBadge(request), bind: 'request.waitsOn' } : { text: 'Scheduled', tone: 'neutral', bind: { none: 'The schedule\'s own word for a shift.' } },
      body,
      close: () => p.go({ at: 'week', over: null }),
    },
  };
}

/** `Sam Okafor`, `Sam Okafor and Priya Nair`, `Sam Okafor and 2 others`. */
const namesIn = (ids: readonly PersonId[]): string =>
  ids.length <= 2 ? ids.map((id) => people[id].name).join(' and ') : `${people[ids[0]!].name} and ${ids.length - 1} others`;

/**
 * The second and last step of asking: what the request comes to, when a reply is wanted by, a
 * note, and Send. A step of the same page, with a way back to the list, which keeps who was chosen.
 */
function sendStep(p: Phone): { body: P[]; foot: P[] } {
  const { world, nav } = p;
  const { env } = world;
  const swap = nav.kind === 'swap';
  const rules = built(world, 1);
  const own = shiftById(THE_SHIFT);
  const mineNow = scheduleOf(world, 'maya');
  const gains = swap ? nav.picks.map(shiftById) : [];
  const sure = !swap || gains.length === 1;
  const back = () => p.go({ over: null, error: null });
  const body: P[] = [];

  if (nav.error) body.push({ t: 'note', tone: 'negative', text: nav.error, bind: { none: 'The server\'s own message.' }, fr: ['FR-SHARED-17', 'FR-SWAP-26', 'FR-COVER-18'] });

  // Who is asked, said first: the step before chose them, and this one sends to them.
  body.push({
    t: 'pair',
    term: 'Asking',
    value: { text: namesIn(swap ? [...new Set(gains.map((gain) => gain.of))] : (nav.picks as PersonId[])), bind: { none: 'Whoever was chosen on the step before.' } },
  });

  const insight: Pick<P, 'bind' | 'why'> = {
    bind: swap ? { gap: 3, how: 'The reader\'s own week, with the day and hours of the shift they would take.' } : OWN_WEEK,
    why: 'New here: what the request does to the week, seen before it is sent. Counted from the reader\'s own schedule. It states hours and days and judges nothing: the rules are the server\'s.',
  };
  body.push({ t: 'text', look: 'label', text: swap ? (sure ? 'If the swap goes through' : 'If one of them accepts') : 'If a coworker takes it' });
  if (sure) body.push(weekFigures(mineNow, shiftsIf(mineNow, own.id, gains[0] ? { ...gains[0], of: 'maya' } : null), own.day, 'off', insight));
  else body.push(weekFiguresAmong(mineNow, gains.map((gain) => shiftsIf(mineNow, own.id, { ...gain, of: 'maya' })), own.day, insight));
  body.push(weekStrip(mineNow, own, gains, insight));
  if (nav.picks.length > 1) {
    body.push({
      t: 'note',
      inline: true,
      tone: 'info',
      text: swap ? 'The first to accept swaps with you.' : 'The first to accept takes the shift.',
      bind: { none: 'Words of ours.' },
      why: 'Accepting is a race: the first coworker to accept wins and the request goes on to a manager. The others are no longer needed. It is said here because it is not obvious.',
    });
  }

  // A shift to swap for comes in the list with a coworker, its times and its hours. Its place and
  // job are read only for the ones chosen, before anything is sent.
  if (swap && built(world, 9)) {
    const link: Bind = { gap: 9, how: 'Read by following each chosen shift\'s link before sending: its parts and where it is charged.' };
    const why = 'New here. A swap can land at another place or job, and the list of shifts does not say so. The chosen ones are read, so it is seen before sending.';
    if (gains.length === 1) {
      body.push({ t: 'card', bind: link, why, fr: ['FR-SHARED-06'], kids: [{ t: 'text', look: 'label', text: 'You would work' }, ...shiftLines(gains[0]!, 'brief', false)] });
      const differs = unlike(own, gains[0]!);
      if (differs) body.push({ t: 'note', inline: true, tone: 'info', text: `A different ${differs} from your shift.`, bind: link, why: 'The card shows it. This line says it.' });
    } else {
      body.push({
        t: 'group',
        title: 'You would work one of',
        bind: link,
        why,
        fr: ['FR-SHARED-06'],
        kids: gains.map((gain): P => ({
          t: 'row',
          lead: { date: gain.day, time: tense(gain.day) },
          title: span(gain.from, gain.to),
          sub: allocationLine(gain),
          end: hours(lengthOf(gain)),
        })),
      });
      if (gains.some((gain) => unlike(own, gain))) body.push({ t: 'note', inline: true, tone: 'info', text: 'Some are at a different place or job from your shift.', bind: link });
    }
  }

  // No reply-by is asked for or shown here: the system sets it when it processes the request,
  // so there is none to read before sending. The request shows it once it carries one.
  body.push(
    {
      t: 'field',
      kind: 'area',
      label: 'Note',
      value: nav.note,
      max: rules ? REAL.note : undefined,
      set: (value) => {
        nav.note = value;
      },
      bind: 'request.askerNote',
      gate: ['limit.note'],
      fr: ['FR-SHARED-14', 'FR-SWAP-20', 'FR-SWAP-21'],
      why: 'One note. The field stops at the server\'s limit and draws no count, as the system\'s text field does.',
    },
    {
      t: 'note',
      inline: true,
      tone: 'info',
      text: swap ? 'You each work your own shift until a coworker accepts and a manager approves.' : 'You still work this shift until a coworker accepts and a manager approves.',
      bind: { none: 'Words of ours.' },
      fr: ['FR-COVER-17'],
      why: 'Said before sending, for both kinds. The existing web app holds this sentence and never shows it.',
    },
  );

  const send = () => {
    const result = p.act((w) => ask(w, { kind: nav.kind, picks: nav.picks, note: nav.note }));
    // Sent: the page closes, and the schedule says so. The request is behind the link at its head.
    // The other way still open: the new request's own page, which says where it stands.
    if (result.ok) p.go(fresh(p, env.way.sent === 'request' ? { at: 'request', kind: nav.kind } : { at: 'week', kind: nav.kind, toast: 'Sent. A coworker answers next.' }));
    else p.go({ error: 'error' in result ? result.error : 'Something went wrong. Try again in a few minutes.' });
  };
  return {
    body,
    foot: [
      {
        t: 'buttons',
        kids: [
          {
            t: 'button',
            kind: 'plain',
            label: nav.error ? 'Try again' : 'Back',
            act: nav.error ? send : back,
            why: 'Back to the list, with everything chosen kept. It stands beside the main button, as the way round a step does on this system\'s request pages. After the server says no it is the way to try once more.',
          },
          {
            t: 'button',
            kind: 'primary',
            label: nav.error ? (swap ? 'Choose another shift' : 'Choose someone else') : 'Send request',
            fr: ['FR-SWAP-23', 'FR-SWAP-24', 'FR-SWAP-25', 'FR-COVER-15', 'FR-COVER-16'],
            why: 'Never off. Where the server said no, sending the same again would say the same: the main button goes back to the list.',
            act: nav.error ? back : send,
          },
        ],
      },
    ],
  };
}

/**
 * Asking, on one page: who is eligible. It opens straight from the shift, since choosing is
 * the first thing to do. With no one eligible the flow ends here, and says so.
 */
function pick(p: Phone): S {
  const { world, nav } = p;
  const { env } = world;
  const swap = nav.kind === 'swap';
  const own = shiftById(THE_SHIFT);
  const rules = built(world, 1);
  const atMost = rules ? env.limit.asked : Infinity;
  const full = nav.picks.length >= atMost;
  const search = built(world, 2);
  const otherTeam = search && env.limit.otherTeam;
  const scope: PersonId = otherTeam && nav.scope === 'other' ? 'luis' : 'dana';
  const withheld: Withheld<RuleId>[] = search && !env.limit.otherTeam ? [{ what: 'Search another team', gate: ['limit.search.team'] }] : [];
  const toggle = (id: string) => () => {
    const on = nav.picks.includes(id);
    if (!on && full) return;
    p.go({ picks: on ? nav.picks.filter((other) => other !== id) : [...nav.picks, id], error: null });
  };
  // Closing keeps what was chosen: opening the same ask again finds it as it was left.
  const leave = () => p.go({ at: 'shift', over: null, query: '', day: null, error: null });
  const other: Kind = swap ? 'cover' : 'swap';
  // Whoever said no to the request just ended on this shift is marked and listed last. They can
  // be asked again: the server's list still holds them.
  const before = built(world, 12) && env.may.seeHistory ? world.closed.find((r) => r.by === 'maya' && r.shift === THE_SHIFT && r.kind === nav.kind) : undefined;
  const saidNo = new Set((before?.parties ?? []).filter((party) => party.reply === 'declined').map((party) => (swap ? party.shift : party.who)));
  const declined = (id: string): Extract<P, { t: 'row' }>['badge'] =>
    saidNo.has(id) ? { text: 'Declined', tone: 'neutral', bind: { gap: 12, how: 'Their reply to the request that was just ended.' }, gate: ['may.see.history'] } : undefined;
  const last = <T,>(ids: readonly T[], idOf: (one: T) => string): T[] => [...ids.filter((one) => !saidNo.has(idOf(one))), ...ids.filter((one) => saidNo.has(idOf(one)))];
  /** Everything in the list as it is now shown, to tell what was chosen and is out of sight. */
  const inView: string[] = [];
  const body: P[] = [
    {
      t: 'field',
      kind: 'search',
      label: 'Name',
      value: nav.query,
      ghost: 'Search by name',
      set: (value) => p.go({ query: value }),
      bind: { none: 'What is typed. It narrows the search the server runs.' },
      fr: ['FR-SWAP-11', 'FR-COVER-06'],
    },
  ];
  if (otherTeam) {
    body.push({
      t: 'choice',
      options: [
        { label: 'My team', on: nav.scope === 'own', act: () => p.go({ scope: 'own', day: null }) },
        { label: 'Another team', on: nav.scope === 'other', act: () => p.go({ scope: 'other', day: null }) },
      ],
      bind: { gap: 2, how: 'Offered only when the server\'s rules for the search allow another supervisor.' },
      gate: ['limit.search.team'],
      fr: ['FR-SWAP-12', 'FR-COVER-07'],
      why: 'Always in view when allowed, and gone when the service is not set up for it. The existing web app hides it behind a button in one form and shows it outright in another.',
    });
    if (nav.scope === 'other') {
      body.push({
        t: 'field',
        kind: 'pick',
        label: 'Team of',
        value: people.luis.name,
        bind: { gap: 2, how: 'The list of supervisors is a read the domain does not have yet.' },
        gate: ['limit.search.team'],
        why: 'If the list cannot be read, the field says so and the search stays on the worker\'s own team.',
      });
    }
  }

  const fr = swap ? ['FR-SWAP-13', 'FR-SWAP-14', 'FR-SWAP-16'] : ['FR-COVER-08', 'FR-COVER-09'];
  /** Nothing to choose from, and nothing typed: the flow ends here. */
  let none = false;
  if (env.server.search === 'fails') {
    body.push(
      {
        t: 'note',
        tone: 'negative',
        title: 'The search did not work',
        text: 'Nothing was found because something went wrong.',
        bind: { none: 'A failed read. Its message is the server\'s.' },
        fr: ['FR-SWAP-15', 'FR-COVER-10'],
        why: 'The existing web app shows a failed search as no results. Here it is said, and can be tried again.',
      },
      { t: 'button', kind: 'secondary', label: 'Try again', act: () => p.go({ error: null }), why: 'It runs the search again.' },
    );
  } else if (swap) {
    const found = eligibleSwap(world, scope, nav.query).filter((s) => s.of !== 'maya');
    const mineNow = scheduleOf(world, 'maya');
    if (found.length === 0) {
      none = !nav.query;
      body.push({
        t: 'empty',
        title: nav.query ? 'No shifts by that name' : 'No shifts to swap for',
        text: nav.query ? undefined : otherTeam ? 'No coworker has a shift you can swap for in these dates. Try another team.' : 'No coworker has a shift you can swap for right now.',
        fr,
        bind: { gap: 3, how: 'The server returned no eligible shifts.' },
        why: 'With no one eligible the request cannot be made, and the screen says so. Another team is offered only where the server\'s rules for the search allow it.',
      });
    } else {
      body.push(
        { t: 'text', look: 'strong', text: 'Dec 13 – 26' },
        {
          t: 'days',
          weeks: [13, 20].map((start) =>
            weekDays(start).map((day) => {
              const there = found.filter((s) => s.day === day).length;
              return {
                day,
                has: mineNow.some((s) => s.day === day && s.id !== own.id),
                change: day === own.day ? ('lose' as const) : undefined,
                count: there || undefined,
                on: nav.day === day,
                act: there ? () => p.go({ day: nav.day === day ? null : day }) : undefined,
              };
            }),
          ),
          key: [
            { mark: 'has', text: 'You work' },
            { mark: 'lose', text: 'This shift' },
            { mark: 'count', text: 'Can swap' },
          ],
          bind: { gap: 3, how: 'The days the eligible shifts fall on, over the reader\'s own schedule.' },
          gate: ['limit.search.dates'],
          fr: ['FR-SWAP-10'],
          why: 'New here: the two weeks searched, drawn. A dot is a day with a shift to swap for, beside the days already worked. Tapping a day shows only that day. Two weeks at a time, not the whole 90 days: the one real search that ran long timed out.',
        },
      );
    }
    const shown = nav.day ? found.filter((s) => s.day === nav.day) : found;
    inView.push(...shown.map((s) => s.id));
    if (found.length) body.push({ t: 'text', look: 'small', text: atMost > 1 ? 'Choose one or more.' : 'Choose one.', bind: { none: 'Words of ours.' } });
    for (const day of [...new Set(shown.map((s) => s.day))]) {
      body.push({
        t: 'group',
        title: dayTitle(day),
        fr,
        why: 'Only what the server says is eligible. The app decides nothing about who can swap.',
        kids: last(shown.filter((s) => s.day === day), (s) => s.id)
          .map((s): P => {
            const on = nav.picks.includes(s.id);
            return {
              t: 'row',
              lead: { initials: people[s.of].initials },
              title: { text: people[s.of].name, bind: { gap: 3, how: 'The eligible shift\'s coworker.' } },
              sub: { text: `${span(s.from, s.to)} · ${hours(lengthOf(s))} hours`, bind: { gap: 3, how: 'The eligible shift\'s start, end and total hours. Nothing else comes with it: no job, no parts, no allocation.' } },
              more:
                world.env.way.offer === 'listed' && built(world, 9)
                  ? [{ text: allocationLine(s), bind: { gap: 9, how: 'Read by following the link of every shift the list shows: one read for each.' } }]
                  : undefined,
              badge: declined(s.id),
              mark: on ? 'on' : 'off',
              off: full && !on,
              act: toggle(s.id),
            };
          }),
      });
    }
  } else {
    const found = eligibleCover(world, scope, nav.query).filter((id) => id !== 'maya');
    if (found.length === 0) {
      none = !nav.query;
      body.push({
        t: 'empty',
        title: nav.query ? 'No one by that name' : 'No one can cover this shift',
        text: nav.query ? undefined : otherTeam && nav.scope === 'own' ? 'No coworker on your team is eligible. Try another team.' : 'No coworker is eligible right now.',
        fr,
        bind: { derived: ['eligible.name'], how: 'The server returned no eligible coworkers.' },
        why: 'With no one eligible the request cannot be made, and the screen says so. Another team is offered only where the server\'s rules for the search allow it.',
      });
    } else {
      inView.push(...found);
      body.push({ t: 'text', look: 'small', text: atMost > 1 ? 'Choose one or more.' : 'Choose one.', bind: { none: 'Words of ours.' } });
      body.push({
        t: 'group',
        title: `${found.length} can cover this shift`,
        fr,
        bind: { derived: ['eligible.name'], how: 'How many eligible coworkers the server returned.' },
        why: 'Only who the server says is eligible. The app decides nothing about who can cover. Whoever asks is left out: the real service has been seen to offer them their own name.',
        kids: last(found, (id) => id).map((id): P => {
          const on = nav.picks.includes(id);
          return {
            t: 'row',
            lead: { initials: people[id].initials },
            title: { text: people[id].name, bind: 'eligible.name' },
            badge: declined(id),
            mark: on ? 'on' : 'off',
            off: full && !on,
            act: toggle(id),
          };
        }),
      });
    }
  }
  if (rules && full && nav.picks.length > 0) {
    body.push({
      t: 'note',
      inline: true,
      tone: 'info',
      text: `That is the most you can ask: ${atMost}.`,
      bind: { gap: 1, how: 'The most a request may ask, from the server\'s rules.' },
      gate: ['limit.asked'],
      fr: ['FR-SWAP-18', 'FR-SWAP-19', 'FR-COVER-12', 'FR-COVER-13'],
      why: 'Held at the moment of choosing: the rest of the list goes quiet. The existing web app lets it through and refuses on sending.',
    });
  }
  const hidden = nav.picks.filter((id) => !inView.includes(id));
  if (hidden.length) {
    const at = body.findIndex((piece) => piece.t === 'text' && piece.text.startsWith('Choose one'));
    body.splice(at < 0 ? body.length : at + 1, 0, {
      t: 'note',
      inline: true,
      tone: 'info',
      text: `Also chosen: ${shortNames(hidden.map((id) => (swap ? shiftById(id).of : (id as PersonId))))}.`,
      bind: { none: 'What was chosen and is not in the list as it is now shown.' },
      why: 'A search or another team changes the list and never what was chosen. Whoever is chosen and out of sight is named, so nothing is sent unseen.',
    });
  }
  const n = nav.picks.length;
  const first = n ? people[swap ? shiftById(nav.picks[0]!).of : (nav.picks[0] as PersonId)].first : '';
  if (nav.over === 'send' && n > 0) {
    // The second step of the same page. Over a page like this the system opens a picker for one
    // of its fields and nothing else, so sending is a step of the page and not a sheet on it.
    const step = sendStep(p);
    return {
      id: 'requester.send',
      name: swap ? 'Sending a swap' : 'Sending a cover',
      bar: { title: swap ? 'Ask to swap' : 'Ask for cover', sub: `${dayTitle(own.day)} · ${span(own.from, own.to)}`, close: leave },
      body: step.body,
      foot: step.foot,
      fr: swap ? ['FR-SWAP-23', 'FR-SWAP-24'] : ['FR-COVER-15', 'FR-COVER-16'],
    };
  }
  return {
    id: 'requester.pick',
    name: swap ? 'Choosing shifts' : 'Choosing coworkers',
    bar: { title: swap ? 'Ask to swap' : 'Ask for cover', sub: `${dayTitle(own.day)} · ${span(own.from, own.to)}`, close: leave },
    body,
    foot:
      none && n === 0
        ? [
            ...(cannotStart(world, other)
              ? []
              : [
                  {
                    t: 'button',
                    kind: 'secondary',
                    label: other === 'cover' ? 'Ask for cover instead' : 'Ask to swap instead',
                    act: () => p.go(fresh(p, { at: 'pick', kind: other })),
                    gate: [other === 'swap' ? 'may.ask.swap' : 'may.ask.cover', other === 'swap' ? 'shift.offers.swap' : 'shift.offers.cover'],
                    why: 'Where this ask ends, the other one is a press away, when the role and the shift allow it.',
                  } as P,
                ]),
            { t: 'button', kind: 'plain', label: 'Back to your shift', act: leave, why: 'Where no one is eligible the flow ends, with one plain way out.' },
          ]
        : n > 0
          ? [
              {
                t: 'button',
                kind: 'primary',
                label: swap ? (n === 1 ? `Continue with ${first}’s shift` : `Continue with ${n} shifts`) : n === 1 ? `Continue with ${first}` : `Continue with ${n} coworkers`,
                act: () => p.go({ over: 'send', query: '' }),
                fr: swap ? ['FR-SWAP-17'] : ['FR-COVER-11'],
                why: 'It is there once someone is chosen, and says how many. Choose as many as wanted, then go on. The existing web app adds one at a time, with a toast for each.',
              },
            ]
          : undefined,
    withheld,
    fr: swap ? ['FR-SWAP-06', 'FR-SWAP-07', 'FR-SWAP-08', 'FR-SWAP-09', 'FR-SWAP-27'] : ['FR-COVER-04', 'FR-COVER-05', 'FR-COVER-06'],
  };
}

/** Whoever accepted a request, or everyone asked while nobody has. */
const takers = (request: Request): PersonId[] => {
  const taker = request.parties.find((party) => party.reply === 'accepted');
  return taker ? [taker.who] : request.parties.map((party) => party.who);
};

/** A request as a line in a list, for whoever reads it. */
function requestRow(p: Phone, request: Request, direction: 'outgoing' | 'incoming', act: () => void): P {
  const who = holder[p.seat];
  const own = direction === 'outgoing' ? request.shift : request.kind === 'swap' ? partyOf(request, who)?.shift ?? null : null;
  const shown = direction === 'outgoing' ? request.shift : request.shift;
  const known = shiftKnown(p.world, request, shown, who);
  const party = partyOf(request, who);
  const badge =
    // Their own reply when it took them out of it. Having accepted, they read where it stands, as whoever asked does.
    direction === 'incoming' && party?.ceased
      ? { ...REPLY(party), bind: 'asked.withdrawn' as Bind }
      : direction === 'incoming' && party?.reply === 'declined'
        ? { ...REPLY(party), bind: 'asked.reply' as Bind }
        : { ...STAGE[request.stage]!, bind: 'request.waitsOn' as Bind };
  void own;
  return {
    t: 'row',
    lead: known ? { date: shiftById(shown).day } : { initials: people[direction === 'outgoing' ? request.parties[0]!.who : request.by].initials },
    title:
      direction === 'outgoing'
        ? { text: `${KIND[request.kind]} · ${shortNames(takers(request))}`, bind: { derived: ['request.kind', 'asked.name', 'asked.reply'], how: 'The kind, then whoever accepted, or everyone asked while nobody has.' } }
        : { text: `${KIND[request.kind]} · ${people[request.by].name}`, bind: { derived: ['request.kind', 'request.askerName'], how: 'The kind, then who asks.' } },
    sub: request.due ? { text: request.stage === 'onManager' ? `Ends ${byWhen(request.due)} if not approved` : `Reply by ${byWhen(request.due)}`, bind: 'request.replyByShown' } : undefined,
    badge,
    mark: 'go',
    act,
    bind: 'request.id',
    why: known ? 'It leads with the day of the shift asked about.' : 'With the shift\'s times unknown (gaps 9 and 14) the row leads with a person and has no date.',
  };
}

function hub(p: Phone): S {
  const who = holder[p.seat];
  const all = mine(p.world, p.seat, who);
  const open = (direction: 'outgoing' | 'incoming') => () => p.go({ at: direction === 'outgoing' ? 'request' : 'incoming', from: 'hub', toast: null });
  // What still waits for the reader's own answer has a link of its own. What they declined, or
  // were no longer needed for, is over for them.
  const waiting = all.filter((x) => !awaitsMe(x.request, p.seat, who) && stillMine(x.request, who));
  const body: P[] = [];
  const withheld: Withheld<RuleId>[] = [];
  for (const [direction, title] of [['outgoing', 'You asked'], ['incoming', 'You accepted']] as const) {
    const rows = waiting.filter((x) => x.direction === direction);
    if (!rows.length) continue;
    body.push({
      t: 'group',
      title,
      kids: rows.map((x) => requestRow(p, x.request, x.direction, open(x.direction))),
      bind: { derived: ['request.direction', 'request.replyBy'], how: 'Open requests that run this way, the soonest reply-by first.' },
      fr: ['FR-SHARED-19', 'FR-SHARED-20'],
      why: 'A name in a row is whoever is on the other side, so the heading says which side the reader is on. The existing web app groups by kind, and puts asked and asking together.',
    });
  }
  if (waiting.length === 0) body.push({ t: 'empty', title: 'No pending requests', text: 'Open a shift on your schedule to ask for cover or a swap.', fr: ['FR-SHARED-19'] });
  const closed = p.world.closed.filter((request) => directionOf(request, who) && receipt(p.world, request));
  if (closed.length && built(p.world, 12) && !p.world.env.may.seeHistory) withheld.push({ what: 'Closed requests', gate: ['may.see.history'] });
  if (closed.length && built(p.world, 12) && p.world.env.may.seeHistory) {
    body.push({
      t: 'group',
      title: 'Closed',
      bind: { gap: 12, how: 'Closed requests and how each ended.' },
      gate: ['may.see.history'],
      fr: ['FR-SWAP-60', 'FR-SHARED-24'],
      why: 'A short list of what closed and how. Without it a request leaves this page in silence, and only the schedule tells what happened. A manager\'s note is shown to whoever asked.',
      kids: closed.map((request): P => ({
        t: 'row',
        lead: { date: shiftById(request.shift).day, time: tense(shiftById(request.shift).day) },
        title: `${KIND[request.kind]} · ${request.by === who ? shortNames(takers(request)) : people[request.by].name}`,
        sub: request.decided && request.by === who ? `“${request.decided}”` : undefined,
        badge: OUTCOME(request),
        mark: 'go',
        act: () => p.go({ at: request.by === who ? 'request' : 'incoming', from: 'hub', past: request.id, toast: null }),
      })),
    });
  }
  // A list to choose from is a sheet over the schedule. A request the reader asked opens as a page
  // of its own, and this list closes first. One they accepted opens as a second sheet over this
  // one, and closing that comes back here.
  return {
    ...week(p),
    id: `${p.seat}.hub`,
    name: 'Pending requests',
    sheet: { title: 'Pending requests', body, close: () => p.go({ at: 'week' }) },
    withheld,
    fr: ['FR-SWAP-38', 'FR-COVER-26'],
  };
}

/** The closed request a phone is reading: one it opened by name, or the one that closed under its open sheet. */
function pastFor(p: Phone): Request | undefined {
  const who = holder[p.seat];
  if (p.nav.past) return p.world.closed.find((request) => request.id === p.nav.past);
  const open = p.world.request && directionOf(p.world.request, who);
  return open ? undefined : p.world.closed.find((request) => directionOf(request, who));
}

/** Who asked, in the words of whoever was asked. */
const askedBy = (request: Request): P => ({
  t: 'row',
  lead: { initials: people[request.by].initials },
  title: { text: people[request.by].name, bind: 'request.askerName' },
  sub: { text: request.kind === 'swap' ? 'asks to swap shifts with you' : 'asks you to cover a shift', bind: 'request.kind' },
  more: [...(request.note ? [{ text: `“${request.note}”`, bind: 'request.askerNote' as Bind, fr: ['FR-SHARED-15'] }] : [])],
  fr: ['FR-SWAP-39', 'FR-COVER-27', 'FR-SWAP-45', 'FR-COVER-30'],
  why: 'A coworker sees that they were asked, and by whom. Never who else was asked, nor how anyone else replied.',
});

/** What a coworker reads once the ask was withdrawn from them. After an Accept that failed, the server's own message. */
const withdrawnNote = (nav: Nav): P =>
  nav.error && nav.error !== LATE
    ? {
        t: 'note',
        tone: 'negative',
        title: 'Not accepted',
        text: nav.error,
        bind: { none: 'The server\'s own message.' },
        fr: ['FR-SWAP-44', 'FR-SWAP-43', 'FR-COVER-29', 'FR-SHARED-23'],
        why: 'The owner\'s ruling: when someone\'s eligibility changes after the ask, the system withdraws them from the request at once. If it is open on their phone, Accept fails with the server\'s message. The sheet says it and leaves nothing to press. There is never a state with only Decline, and no list of reasons, as the existing web app has.',
      }
    : {
        t: 'note',
        tone: 'neutral',
        title: 'No longer needed',
        text: nav.error === LATE ? LATE : 'Nothing changes for you.',
        bind: 'asked.withdrawn',
        fr: ['FR-SWAP-33'],
        why: 'Another coworker accepted first. This coworker never knew anyone else was asked, so the screen does not say why. If they pressed Accept a moment too late, it says their answer did not go through.',
      };

/**
 * A request that has closed: a page for whoever asked, a sheet for whoever was asked. Opened from
 * its card or from the Closed list, or because it closed while it was open. It says how it ended,
 * and nothing is left to press.
 */
function closedSheet(p: Phone, last: Request): S {
  const { world, nav } = p;
  const who = holder[p.seat];
  const asker = last.by === who;
  const party = partyOf(last, who);
  const s = shiftById(last.shift);
  const known = shiftKnown(world, last, last.shift, who);
  const told = receipt(world, last);
  const said = news(last, who);
  // An answer pressed a moment too late lands here too, and is told so.
  const late = nav.error === LATE ? `${LATE} ` : '';
  const how: P =
    !asker && party?.ceased
      ? withdrawnNote(nav)
      : !asker && party?.reply === 'declined'
        ? { t: 'note', tone: 'neutral', title: 'You declined', text: 'Nothing changes for you.', bind: 'asked.reply', fr: ['FR-SWAP-42', 'FR-COVER-28'] }
        : told
          ? {
              t: 'note',
              tone: last.status === 'approved' ? 'positive' : 'neutral',
              title: said.title,
              text: `${late}${said.sub}`,
              bind: { gap: 12, how: 'A closed request and how it ended.' },
              gate: ['may.read', 'may.see.history'],
              fr: ['FR-SWAP-60', 'FR-SHARED-24'],
              why: 'A request that ends while it is open stays open, and says how it ended. The card at the head of the schedule opens the same record. Nothing is left to press but Close.',
            }
          : {
              t: 'note',
              tone: 'neutral',
              title: 'This request has closed',
              text: `${late}${asker || party?.reply === 'accepted' ? 'Your schedule shows whether the shift changed hands.' : 'Nothing changes for you.'}`,
              bind: { gap: 12, how: 'The request is no longer among the open ones. How it ended cannot be read.' },
              why: 'Only for a request that was open on the phone when it went: the buttons under the reader\'s hand would no longer work, so it says the request is over. It gives no reason, since none can be read, and offers nothing.',
            };
  const back = nav.from === 'hub' ? 'hub' : 'week';
  // Ended by the system or out of time, and a receipt says so: the record offers the way on.
  const again: P[] =
    asker && told && last.status === 'cancelled' && last.ended !== 'withdrawn' && !stops(world, last.kind).length
      ? [
          {
            t: 'button',
            kind: 'primary',
            label: last.ended === 'lapsed' ? 'Ask again' : 'Ask someone else',
            act: () => p.go(fresh(p, { at: 'pick', kind: last.kind, note: last.note ?? '' })),
            bind: { none: 'A new request for the same shift.' },
            gate: [last.kind === 'swap' ? 'may.ask.swap' : 'may.ask.cover', last.kind === 'swap' ? 'shift.offers.swap' : 'shift.offers.cover'],
            fr: ['FR-SWAP-34', 'FR-COVER-22'],
            why: 'New here, and only where a receipt says the system ended the request or its time ran out. The record that says so offers a new request for the same shift, with the note kept. The server lists only who can still take it.',
          },
        ]
      : [];
  // Who replied what is only known from a receipt. Without one the sheet names who was asked.
  const who2: P = !asker
    ? askedBy(last)
    : told
      ? asked(world, last, who)
      : { t: 'text', look: 'small', text: `You asked ${shortNames(takers(last))}.`, bind: 'request.asked' };
  const title = `${KIND[last.kind]} request`;
  const sub = known ? `${dayTitle(s.day)} · ${span(s.from, s.to)}` : undefined;
  // For whoever asked, a request is a page, and a closed one too. It closes to the schedule.
  if (asker && world.env.way.request === 'page') {
    return {
      id: `${p.seat}.closed`,
      name: 'A closed request',
      bar: { title, sub, close: () => p.go({ at: 'week', past: null, did: null, error: null, over: null, reasons: null }) },
      body: [how, who2],
      foot: again.length ? again : undefined,
      withheld: [],
      fr: ['FR-SWAP-60'],
    };
  }
  return {
    ...week(p),
    id: `${p.seat}.closed`,
    name: 'A closed request',
    sheet: {
      title,
      sub,
      body: [how, who2],
      foot: again.length ? again : undefined,
      close: () => p.go({ at: back, past: null, did: null, error: null, over: null, reasons: null }),
      under: back === 'hub' ? hub(p).sheet : undefined,
    },
    dialog: undefined,
    toast: undefined,
    withheld: [],
    fr: ['FR-SWAP-60'],
  };
}

function requestPage(p: Phone): S {
  const { world, nav } = p;
  const request = world.request;
  // Closed, and read again; or it closed while it was open.
  const past = pastFor(p);
  // The owner's pick (`request-gone-while-open`): a request that goes while it is open,
  // with no word from the system on how it ended, closes to the schedule and nothing is said.
  if (past && !nav.past && !nav.error && !receipt(world, past) && world.env.way.gone === 'closes') return week(p);
  if (past) return closedSheet(p, past);
  if (!request || directionOf(request, 'maya') !== 'outgoing') return week(p);
  const s = shiftById(request.shift);
  const known = shiftKnown(world, request, request.shift, 'maya');
  const stopped = cancelStops(p, request);
  const foot = [...askAgain(p, request), ...cancelButton(p, request)];
  // The owner's picks. For whoever asked, a request is a page of its own
  // (`request-sheet-or-page`), with what may be done about it at its foot. Cancelling asks first,
  // in a dialog (`request-cancel-ask`).
  const confirming = nav.over === 'confirm';
  const name = request.stage === 'onManager' ? 'Asked, and accepted' : noOneLeft(request) ? 'Asked, and declined' : 'Asked';
  const sub = known ? `${dayTitle(s.day)} · ${span(s.from, s.to)}` : undefined;
  const body: P[] = [
    ...(nav.error ? [{ t: 'note', tone: 'negative', text: nav.error, bind: { none: 'The server\'s own message.' } } as P] : []),
    ...standing(request),
    asked(world, request, 'maya'),
    ...requestFacts(request, 'Your note'),
    ...requestShift(world, request, request.shift, 'maya', 'Your shift'),
  ];
  const withheld: Withheld<RuleId>[] = stopped.length ? [{ what: 'Cancel request', gate: stopped }] : [];
  // A page cannot open over a sheet, so the list or the shift's sheet closes first, and the page
  // closes to the schedule. The dialog opens over the page, and Keep request leaves the page as it was.
  if (world.env.way.request === 'page') {
    return {
      id: 'requester.request',
      name,
      bar: { title: `${KIND[request.kind]} request`, sub, close: () => p.go({ at: 'week', toast: null, error: null }) },
      body,
      foot: foot.length ? foot : undefined,
      dialog: confirming ? confirmCancel(p) : undefined,
      withheld,
      fr: ['FR-SWAP-29', 'FR-SWAP-30', 'FR-COVER-20'],
    };
  }
  // The way not taken, kept so the decision's record can draw it: a sheet, the second of two from
  // the list or the shift. No dialog opens over a sheet, so it closes before the dialog asks.
  return {
    ...week(p),
    id: 'requester.request',
    name,
    sheet: confirming
      ? undefined
      : {
          title: `${KIND[request.kind]} request`,
          sub,
          body,
          foot: foot.length ? foot : undefined,
          close: () => p.go({ at: nav.from, toast: null, error: null }),
          under: nav.from === 'hub' ? hub(p).sheet : nav.from === 'shift' ? shiftSheet(p).sheet : undefined,
        },
    dialog: confirming ? confirmCancel(p) : undefined,
    toast: undefined,
    withheld,
    fr: ['FR-SWAP-29', 'FR-SWAP-30', 'FR-COVER-20'],
  };
}

// ---------------------------------------------------------------------------------- the coworker

/** What differs between where two shifts are charged, in words: "location and job". Nothing when they match. */
function unlike(mine: Shift, theirs: Shift): string {
  const other = allocationOf(theirs);
  const terms = allocationOf(mine)
    .filter((a) => other.find((b) => b.term === a.term)?.value !== a.value)
    .map((a) => a.term.toLowerCase());
  return terms.length > 1 ? `${terms.slice(0, -1).join(', ')} and ${terms[terms.length - 1]}` : terms[0] ?? '';
}

/** One of the two shifts of a request, as a line: its day, its times, its hours. */
function tradeRow(world: World, request: Request, shiftId: string, reader: PersonId, title: string): P {
  const how = shiftKnown(world, request, shiftId, reader);
  if (!how) {
    return {
      t: 'row',
      lead: { icon: request.kind },
      title,
      sub: { text: shiftById(shiftId).of === reader ? 'Your shift' : `${people[shiftById(shiftId).of].first}’s shift`, bind: { gap: 9, how: 'The request carries the shift\'s id and no times: whose it is can be said, when it is cannot.' } },
      why: 'Drawn only to show what is missing. This seat cannot ship while gap 9 is open.',
    };
  }
  const s = shiftById(shiftId);
  const bind: Bind =
    how === 'carried'
      ? shiftId === request.shift
        ? 'request.shift'
        : 'asked.shift'
      : how === 'joined'
        ? { gap: 14, how: 'Found in the reader\'s own schedule by the shift\'s id.' }
        : { gap: 9, how: 'Read by following the shift\'s link.' };
  return dayRow(s, { title, sub: { text: span(s.from, s.to), bind }, end: { text: hours(lengthOf(s)), bind }, fr: ['FR-SHARED-01', 'FR-SHARED-02', 'FR-SHARED-08'] });
}

const LATE = 'It closed before your answer went through.';

function incoming(p: Phone): S {
  const { world, nav } = p;
  const me = holder.coworker;
  const request = world.request;
  const party = request ? partyOf(request, me) : undefined;
  const close = () => p.go({ at: nav.from, did: null, error: null, over: null, reasons: null });
  // Closed, and read again; or it closed while this sheet was open. Where the system says how it
  // ended, the sheet stays and says so. Where it says nothing, the sheet closes and nothing is said.
  const past = pastFor(p);
  if (past && !nav.past && !nav.error && !receipt(world, past) && world.env.way.gone === 'closes') return week(p);
  if (past) return closedSheet(p, past);
  if (!request || !party) return week(p);
  const swap = request.kind === 'swap';
  const offered = offers(request, 'coworker', me).answer;
  const can = !replyBlock(world, me, false);
  const asker = people[request.by];
  const theirs = shiftById(request.shift);
  const theirsKnown = shiftKnown(world, request, request.shift, me);
  const given = swap && party.shift ? shiftById(party.shift) : null;
  const accepted = party.reply === 'accepted';
  const withheld: Withheld<RuleId>[] = [];
  const body: P[] = [];

  // What can no longer be answered says so first.
  if (can) {
    // Nothing to say: the sheet asks.
  } else if (party.ceased) {
    body.push(withdrawnNote(nav));
  } else if (accepted) {
    body.push({
      t: 'note',
      tone: 'positive',
      title: 'You accepted',
      text: `${swap ? 'It now waits for a manager. You each keep your own shift until then.' : 'It now waits for a manager. The shift is not yours until then.'}${request.due ? ` It ends ${byWhen(request.due)} if not approved.` : ''}`,
      bind: { derived: ['asked.reply', 'request.waitsOn'], how: 'The reader\'s own reply, and that a manager is next.' },
      fr: ['FR-SWAP-42', 'FR-COVER-28'],
    });
  } else if (party.reply === 'declined') {
    body.push({ t: 'note', tone: 'neutral', title: 'You declined', text: 'Nothing changes for you.', bind: 'asked.reply', fr: ['FR-SWAP-42', 'FR-COVER-28'] });
  } else {
    const stopped: RuleId[] = [...(world.env.may.answer ? [] : (['may.answer'] as const)), ...(offered ? [] : (['request.offers.answer'] as const))];
    withheld.push({ what: 'Accept and Decline', gate: stopped });
    body.push({
      t: 'note',
      tone: 'neutral',
      title: 'You can read this request',
      text: world.env.may.answer ? 'It cannot be answered right now.' : 'Answering requests is not turned on for you.',
      bind: { none: 'Neither the role nor the server offers a reply.' },
      why: 'It says which it is: the role, or this request.',
    });
  }
  if (nav.error && nav.error !== LATE && !party.ceased) body.push({ t: 'note', tone: 'negative', text: nav.error, bind: { none: 'The server\'s own message.' }, fr: ['FR-SWAP-44'] });

  body.push(askedBy(request));

  // Once declined or no longer needed there is nothing left to weigh: the sheet stops here.
  const open = can || accepted;
  if (open) {
    // The trade itself comes first, in the shape the schedule gives a day.
    body.push({
      t: 'group',
      title: swap ? 'The swap' : 'The cover',
      kids: [
        tradeRow(world, request, request.shift, me, 'You would work'),
        ...(given ? [tradeRow(world, request, given.id, me, 'You would give up')] : []),
      ],
      why: 'What is asked, in two lines, before anything else: the shift taken and, for a swap, the shift given up.',
    });
  }
  if (can && theirsKnown) {
    const mineNow = scheduleOf(world, me);
    const says: Pick<P, 'bind' | 'why'> = {
      bind: { gap: 9, how: 'The reader\'s own week from their schedule, with the day and hours of the shift asked about, which come by its link.' },
      why: 'New here: what saying yes does to the week, seen before the answer. Counted from the reader\'s own schedule. It states hours and days and judges nothing: the rules are the server\'s, and they speak when Accept is pressed.',
    };
    body.push(
      { t: 'text', look: 'label', text: 'Your week if you accept' },
      weekFigures(mineNow, shiftsIf(mineNow, given?.id ?? null, { ...theirs, of: me }), theirs.day, 'row', says),
      weekStrip(mineNow, given, [theirs], says),
      {
        t: 'text',
        look: 'small',
        text: 'If you accept, a manager decides next.',
        bind: { none: 'Words of ours.' },
        why: 'The counts judge nothing. Who may take a shift is the server\'s to keep, and it withdraws whoever no longer can. This line says what comes next.',
      },
      ...requestShift(world, request, request.shift, me, 'The shift', 'full'),
    );
  }
  if (can && !theirsKnown) {
    withheld.push({ what: 'Accept', gate: [], gap: 9 });
    body.push({
      t: 'note',
      tone: 'warning',
      text: 'The shift’s day and times are not available yet, so you cannot accept it.',
      bind: { gap: 9, how: 'The request carries the shift\'s id and no times.' },
      why: 'Nobody should say yes to a shift they cannot see. Until its times can be read, Accept is not offered. Declining needs no times.',
    });
  }

  if (can) {
    body.push(
      {
        t: 'field',
        kind: 'area',
        label: `Note to ${asker.first}`,
        value: nav.note,
        set: (value) => {
          nav.note = value;
        },
        bind: 'asked.replyNote',
        fr: ['FR-SWAP-41'],
        why: 'Only where an answer can be given. The existing web app shows the box on a swap even when nothing can be done.',
      },
    );
  }

  const reply = (accept: boolean) => () => {
    const result = p.act((w) => answer(w, me, accept, nav.note, request.id));
    // Answered: the sheet closes, and the schedule says so.
    if (result.ok) return p.go({ at: 'week', did: null, over: null, reasons: null, error: null, toast: accept ? 'Accepted. A manager decides next.' : 'Request declined' });
    // It did not go through: the request moved on while this sheet was open, or the system had
    // withdrawn the reader from it. It is read again, and says which, in the server's words if it gave any.
    if ('late' in result) return p.go({ did: null, over: null, reasons: null, error: result.message ?? LATE });
    p.go({ over: null, error: 'error' in result ? result.error : 'This can no longer be answered.' });
  };
  const gate: RuleId[] = ['may.answer', 'request.offers.answer'];
  const accepts = !replyBlock(world, me, true);
  const asksAgain = world.env.way.accept === 'dialog';
  const foot: P[] = can
    ? [
        ...(accepts
          ? [
              ...(asksAgain
                ? []
                : [
                    {
                      t: 'text',
                      look: 'small',
                      text: 'You cannot take it back once you accept.',
                      bind: { none: 'Words of ours.' },
                      why: 'The other way: one press accepts, so what it means is said at the buttons, where the hand is.',
                    } as P,
                  ]),
              {
                t: 'button',
                kind: 'primary',
                label: 'Accept',
                act: asksAgain ? () => p.go({ over: 'confirm' }) : reply(true),
                bind: 'request.mayAccept',
                gate,
                fr: ['FR-SWAP-40', 'FR-SHARED-09'],
                why: 'The main button of the sheet, over Decline, as a sheet\'s two buttons stand. It asks once more before it sends, since an acceptance cannot be taken back. No dialog opens over a sheet, so the sheet closes and the dialog stands over the schedule.',
              } as P,
            ]
          : []),
        {
          t: 'button',
          kind: 'secondary',
          label: 'Decline',
          act: reply(false),
          bind: 'request.mayDecline',
          gate,
          fr: ['FR-SWAP-40', 'FR-SHARED-09'],
          why: 'Both or neither: the server offers accepting and declining as one action. The owner\'s ruling: Decline never stands alone.',
        },
      ]
    : [];
  // Accepting cannot be taken back, so it is confirmed: the trade in a line, and what it means.
  const confirming = accepts && asksAgain && nav.over === 'confirm';
  const confirmAccept: S['dialog'] = {
    title: swap ? `Swap shifts with ${asker.first}?` : `Cover ${asker.first}’s shift?`,
    text: `${given ? `You work ${dayTitle(theirs.day)} and give up ${dayTitle(given.day)}.` : `You work ${dayTitle(theirs.day)}, ${span(theirs.from, theirs.to)}.`} You cannot take it back once you accept.`,
    actions: [
      { t: 'button', kind: 'secondary', label: 'Go back', act: () => p.go({ over: null }), why: 'Opens the sheet again, as it was.' },
      {
        t: 'button',
        kind: 'primary',
        label: 'Accept',
        act: reply(true),
        bind: 'request.mayAccept',
        gate,
        fr: ['FR-SWAP-40', 'FR-SHARED-09'],
        why: 'The second press sends it. If it fails, the sheet opens again and says why: someone was quicker, or the system had withdrawn the reader.',
      },
    ],
  };
  // A record with what may be done about it at its foot: a sheet over the schedule. From the
  // list of pending requests it is the second of two sheets, and closing it goes back there.
  return {
    ...week(p),
    id: 'coworker.incoming',
    name: can ? (swap ? 'Asked to swap' : 'Asked to cover') : party.ceased ? 'No longer needed' : accepted ? 'Accepted' : 'Answered',
    dialog: confirming ? confirmAccept : undefined,
    sheet: confirming ? undefined : {
      title: `${KIND[request.kind]} request`,
      // While it can be answered the head says by when. After that, which shift it was about.
      sub:
        can && request.due
          ? { text: `Reply by ${byWhen(request.due)}`, bind: 'request.replyByShown', fr: ['FR-SHARED-16'], why: 'The one fact that sets the clock, at the head of the sheet. What is traded is the first thing under it.' }
          : theirsKnown
            ? `${dayTitle(theirs.day)} · ${span(theirs.from, theirs.to)}`
            : undefined,
      body,
      foot: foot.length ? foot : undefined,
      close,
      under: nav.from === 'hub' ? hub(p).sheet : undefined,
    },
    toast: undefined,
    withheld,
    fr: ['FR-SHARED-10'],
  };
}

// ---------------------------------------------------------------------------------- the manager

/** Every reason, under whose it is: a manager decides for both people, and reads both. */
function reasonsByPerson(request: Request, reasons: Reason[]): P[] {
  const bind: Bind = { gap: 10, how: 'Each reason the server gave, how grave it is, and whose it is.' };
  if (request.kind === 'cover') {
    return [{ t: 'group', bind, fr: ['FR-COVER-29', 'FR-SHARED-23'], kids: reasons.map((reason): P => ({ t: 'row', title: reason.text })) }];
  }
  const whose = [...new Set(reasons.map((reason) => reason.who))];
  return whose.map((who): P => ({
    t: 'group',
    title: people[who].name,
    bind,
    fr: ['FR-SWAP-43', 'FR-SHARED-23'],
    kids: reasons.filter((reason) => reason.who === who).map((reason): P => ({ t: 'row', title: reason.text })),
  }));
}

/** The requests that wait on the manager, the soonest to end first. */
function toDecide(world: World): Request[] {
  const { env, request } = world;
  if (!env.may.seeTeam || !built(world, 6) || !request) return [];
  return request.status === 'pending' && request.stage === 'onManager' ? [request] : [];
}

const soon = (request: Request): boolean => !!request.due && hoursUntil(request.due) <= REAL.soonHours;

function team(p: Phone): S {
  const waiting = toDecide(p.world);
  const body: P[] = [];
  if (waiting.length) {
    body.push({
      t: 'card',
      kids: [
        {
          t: 'row',
          title: waiting.length === 1 ? '1 request to decide' : `${waiting.length} requests to decide`,
          sub: 'Swaps and covers your team has agreed',
          mark: 'go',
          act: () => p.go({ at: 'list' }),
          bind: { gap: 6, how: 'The team\'s requests that wait for a decision.' },
          gate: ['may.see.team'],
          fr: ['FR-SWAP-46', 'FR-COVER-31'],
          why: 'Shown only with the permission and something to decide. The existing web app has it as a button in the team schedule\'s header.',
        },
      ],
    });
  }
  body.push({
    t: 'group',
    title: 'Today · Fri, Dec 11',
    bind: { none: 'The team\'s schedule: another feature, here only as the place this starts from.' },
    kids: (['maya', 'sam', 'priya'] as const).map((id): P => ({ t: 'row', lead: { initials: people[id].initials }, title: people[id].name, sub: id === 'maya' ? span(9, 16) : span(8, 16) })),
  });
  return { id: 'manager.team', name: 'The team', bar: { title: 'Team schedule' }, body, toast: toastOf(p.nav.toast) };
}

function list(p: Phone): S {
  const waiting = toDecide(p.world);
  return {
    id: 'manager.list',
    name: 'To decide',
    bar: { title: 'Requests', back: () => p.go({ at: 'team' }) },
    body: waiting.length
      ? [
          {
            t: 'group',
            title: 'To decide',
            bind: { gap: 6, how: 'The team\'s requests, the soonest to end first.' },
            fr: ['FR-SWAP-47', 'FR-SWAP-48'],
            why: 'One list for both kinds, in the order they run out. The existing web app keeps a group for each kind.',
            kids: waiting.map((request): P => {
              const taker = request.parties.find((party) => party.reply === 'accepted')!;
              return {
                t: 'row',
                lead: { initials: people[request.by].initials },
                title: { text: `${KIND[request.kind]} · ${people[request.by].name}`, bind: { derived: ['request.kind', 'request.askerName'], how: 'The kind, then who asks.' } },
                sub: { text: `with ${people[taker.who].name}`, bind: 'asked.name' },
                more: request.due ? { text: `Ends ${byWhen(request.due)}`, bind: 'request.replyByShown' } : undefined,
                badge: soon(request) ? { text: 'Ends soon', tone: 'warning', bind: { derived: ['request.replyBy'], how: `Within ${REAL.soonHours} hours of its end.` } } : undefined,
                mark: 'go',
                act: () => p.go({ at: 'review', did: null, error: null }),
              };
            }),
          },
        ]
      : [{ t: 'empty', title: 'Nothing to decide', text: 'You are all caught up.', fr: ['FR-SWAP-47'] }],
  };
}

function review(p: Phone): S {
  const { world, nav } = p;
  const request = world.request;
  if (nav.did) {
    const last = world.closed[0]!;
    return {
      id: 'manager.review',
      name: nav.did === 'approved' ? 'Approved' : 'Rejected',
      bar: { title: `${KIND[last.kind]} request`, back: () => p.go({ at: 'list', did: null }) },
      body: [
        {
          t: 'note',
          tone: nav.did === 'approved' ? 'positive' : 'neutral',
          title: nav.did === 'approved' ? 'Approved' : 'Rejected',
          text: nav.did === 'approved' ? 'The schedule has changed for both of them.' : 'Their shifts stay as they were.',
          bind: { none: 'What this phone just did. The server\'s own answer is not kept yet (gap 5).' },
          fr: ['FR-SWAP-54', 'FR-COVER-33'],
        },
      ],
      foot: [{ t: 'button', kind: 'secondary', label: 'Back to requests', act: () => p.go({ at: 'list', did: null }) }],
    };
  }
  if (!request || !toDecide(world).includes(request)) return list(p);
  const swap = request.kind === 'swap';
  const taker = request.parties.find((party) => party.reply === 'accepted')!;
  const others = request.parties.filter((party) => party !== taker);
  const can = offers(request, 'manager', 'dana').decide && world.env.may.decide;
  const body: P[] = [
    {
      t: 'text',
      look: 'title',
      text: swap ? `${people[request.by].name} and ${people[taker.who].name} want to swap shifts` : `${people[request.by].name} asks ${people[taker.who].name} to cover a shift`,
      bind: { derived: ['request.askerName', 'asked.name', 'request.kind'], how: 'Who asks, who accepted, and for what.' },
      fr: ['FR-SWAP-49', 'FR-COVER-32'],
    },
  ];
  if (nav.error) body.push({ t: 'note', tone: 'negative', text: nav.error, bind: { none: 'The server\'s own message: the first reason only, while gap 10 is open.' }, fr: ['FR-SWAP-51'] });
  if (request.due && soon(request)) {
    body.push({ t: 'note', tone: 'warning', text: `Ends ${byWhen(request.due)}.`, bind: { derived: ['request.replyBy'], how: `Flagged within ${REAL.soonHours} hours of its end.` }, fr: ['FR-SWAP-49'] });
  }
  body.push(...requestShift(world, request, request.shift, 'dana', `${people[request.by].first}’s shift, to ${people[taker.who].first}`));
  if (swap && taker.shift) body.push(...requestShift(world, request, taker.shift, 'dana', `${people[taker.who].first}’s shift, to ${people[request.by].first}`));
  const said: P[] = [];
  if (request.note) said.push({ t: 'pair', term: people[request.by].first, value: { text: `“${request.note}”`, bind: 'request.askerNote' } });
  if (taker.note) said.push({ t: 'pair', term: people[taker.who].first, value: { text: `“${taker.note}”`, bind: 'asked.replyNote' } });
  if (request.due && !soon(request)) said.push({ t: 'pair', term: 'Ends', value: { text: byWhen(request.due), bind: 'request.replyByShown' } });
  if (said.length) body.push({ t: 'card', kids: said, fr: ['FR-SHARED-15'] });
  if (others.length) {
    body.push({
      t: 'text',
      look: 'small',
      text: `Also asked: ${others.map((party) => `${people[party.who].name} (${REPLY(party).text.toLowerCase()})`).join(', ')}.`,
      bind: 'request.asked',
      why: 'Everyone asked is named. The existing web app shows a manager the first coworker only.',
    });
  }
  if (can) {
    body.push({
      t: 'field',
      kind: 'area',
      label: 'Note (optional)',
      value: nav.note,
      ghost: 'Say why, if it helps',
      set: (value) => {
        nav.note = value;
      },
      bind: 'note.text',
      fr: ['FR-SWAP-56'],
      why: 'New here: the domain can already carry a reviewer\'s note. The existing web app gives a manager nowhere to write one.',
    });
  }
  const rule = (approve: boolean, over = false) => () => {
    const result = p.act((w) => decide(w, approve, nav.note, over, request));
    if (result.ok) return p.go({ did: approve ? 'approved' : 'rejected', over: null, reasons: null, error: null, note: '' });
    if ('reasons' in result) {
      return built(world, 10) ? p.go({ over: 'reasons', reasons: result.reasons, error: null }) : p.go({ error: result.reasons[0]!.text });
    }
    p.go({ error: 'error' in result ? result.error : null });
  };
  const gate: RuleId[] = ['may.decide', 'request.offers.decision'];
  const grave = nav.reasons?.some((reason) => reason.grave) ?? false;
  const canOver = !grave && built(world, 11);
  return {
    id: 'manager.review',
    name: swap ? 'Deciding a swap' : 'Deciding a cover',
    bar: { title: `${KIND[request.kind]} request`, back: () => p.go({ at: 'list', error: null }) },
    body,
    foot: can
      ? [
          {
            t: 'buttons',
            kids: [
              { t: 'button', kind: 'secondary', label: 'Reject', act: rule(false), bind: 'request.mayDecide', gate, fr: ['FR-SWAP-50', 'FR-COVER-33'] },
              { t: 'button', kind: 'primary', label: 'Approve', act: rule(true), bind: 'request.mayDecide', gate, fr: ['FR-SWAP-50', 'FR-COVER-33'] },
            ],
          },
        ]
      : undefined,
    sheet:
      nav.over === 'reasons' && nav.reasons
        ? {
            title: grave ? 'This cannot be approved' : 'Approve anyway?',
            sub: grave ? 'The schedule\'s rules do not allow it.' : 'It bends the schedule\'s rules.',
            body: reasonsByPerson(request, nav.reasons),
            foot: [
              {
                t: 'buttons',
                kids: canOver
                  ? [
                      { t: 'button', kind: 'secondary', label: 'Reject', act: rule(false), gate },
                      {
                        t: 'button',
                        kind: 'primary',
                        label: 'Approve anyway',
                        act: rule(true, true),
                        bind: { gap: 11, how: 'The approval sent again, naming the warnings it accepts.' },
                        gate,
                        fr: ['FR-SWAP-52', 'FR-SWAP-53'],
                      },
                    ]
                  : [
                      { t: 'button', kind: 'plain', label: 'Close', act: () => p.go({ over: null, reasons: null }) },
                      { t: 'button', kind: 'secondary', label: 'Reject', act: rule(false), gate, fr: ['FR-SWAP-52'], why: grave ? undefined : 'With gap 11 open a warning stops an approval as an error does.' },
                    ],
              },
            ],
            close: () => p.go({ over: null, reasons: null }),
          }
        : undefined,
  };
}

// ---------------------------------------------------------------------------------- which screen

export function screenOf(p: Phone): S {
  if (p.seat === 'manager') return p.nav.at === 'review' ? review(p) : p.nav.at === 'list' ? list(p) : team(p);
  // Without the right to read requests there is no screen of theirs to stand on, open or not.
  if (!p.world.env.may.read && (p.nav.at === 'hub' || p.nav.at === 'request' || p.nav.at === 'incoming')) return week(p);
  if (p.seat === 'coworker') return p.nav.at === 'incoming' ? incoming(p) : p.nav.at === 'hub' ? hub(p) : week(p);
  switch (p.nav.at) {
    case 'shift':
      return shiftSheet(p);
    case 'pick':
      return pick(p);
    case 'hub':
      return hub(p);
    case 'request':
      return requestPage(p);
    default:
      return week(p);
  }
}

// ---------------------------------------------------------------------------------- what is in

/**
 * The seats this design is being worked out for. The owner's ruling: the manager is out for
 * now, the employee roles only. The manager's screens stay written here and are checked, and no
 * page draws them. A manager's decision still ends a request: the bench plays it with a button.
 */
export const inScope: readonly Seat[] = ['requester', 'coworker'];

/** The gaps only the manager's side waits on. */
export const parkedGaps: readonly GapId[] = [6, 11];

// ---------------------------------------------------------------------------------- the storyboard

/** One screen at one moment: what the storyboard draws, and what the gate walks. */
export interface Frame {
  seat: Seat;
  /** A word or two under the phone. */
  label: string;
  moment: Moment;
  kind: Kind;
  nav?: Partial<Nav>;
  env?: (env: Env) => void;
  /** Its point is at the foot of what scrolls: the storyboard draws it scrolled there. */
  foot?: boolean;
}

const REFUSED: Reason[] = [
  { who: 'sam', text: 'Less than 10 hours of rest before the next shift.', grave: true },
  { who: 'maya', text: 'More than 5 days in a row.', grave: true },
];
const WARNED: Reason[] = [
  { who: 'sam', text: 'Over 40 hours that week.', grave: false },
  { who: 'maya', text: 'Less than 10 hours of rest before the next shift.', grave: false },
];

export const frames: Frame[] = [
  // Whoever asks.
  { seat: 'requester', label: 'The week', moment: 'start', kind: 'swap' },
  { seat: 'requester', label: 'A shift', moment: 'start', kind: 'swap', nav: { at: 'shift' } },
  { seat: 'requester', label: 'Starting a swap', moment: 'start', kind: 'swap', nav: { at: 'pick' } },
  { seat: 'requester', label: 'One day of them', moment: 'start', kind: 'swap', nav: { at: 'pick', day: 19 } },
  { seat: 'requester', label: 'Picking shifts', moment: 'start', kind: 'swap', nav: { at: 'pick', picks: ['sam-19', 'priya-19'] } },
  { seat: 'requester', label: 'Ready to send', moment: 'start', kind: 'swap', nav: { at: 'pick', over: 'send', picks: ['sam-19'], note: 'Family in town that weekend. Thank you.' } },
  { seat: 'requester', label: 'One of two', moment: 'start', kind: 'swap', nav: { at: 'pick', over: 'send', picks: ['sam-19', 'tom-20'] } },
  { seat: 'requester', label: 'Sent', moment: 'asked', kind: 'swap', nav: { toast: 'Sent. A coworker answers next.' } },
  { seat: 'requester', label: 'The way back', moment: 'asked', kind: 'swap' },
  { seat: 'requester', label: 'Asked', moment: 'asked', kind: 'swap', nav: { at: 'request', from: 'hub' } },
  { seat: 'requester', label: 'On the shift', moment: 'asked', kind: 'swap', nav: { at: 'shift' }, foot: true },
  { seat: 'requester', label: 'Accepted', moment: 'accepted', kind: 'swap', nav: { at: 'request', from: 'hub' } },
  { seat: 'requester', label: 'Cancelling', moment: 'asked', kind: 'swap', nav: { at: 'request', over: 'confirm' } },
  { seat: 'requester', label: 'Everyone declined', moment: 'declined', kind: 'swap', nav: { at: 'request', from: 'hub' } },
  { seat: 'requester', label: 'Pending requests', moment: 'accepted', kind: 'swap', nav: { at: 'hub' } },
  { seat: 'requester', label: 'Swapped', moment: 'approved', kind: 'swap' },
  { seat: 'requester', label: 'Swapped, read again', moment: 'approved', kind: 'swap', nav: { at: 'request', seen: ['request-1'] } },
  { seat: 'requester', label: 'Rejected', moment: 'rejected', kind: 'swap' },
  { seat: 'requester', label: 'Out of time', moment: 'lapsed', kind: 'swap' },
  { seat: 'requester', label: 'Gone without a word', moment: 'withdrawn', kind: 'swap' },
  { seat: 'requester', label: 'Ended, with a receipt', moment: 'withdrawn', kind: 'swap', env: (env) => { env.server.receipt = 'tells'; } },
  { seat: 'requester', label: 'Ended, read again', moment: 'withdrawn', kind: 'swap', nav: { at: 'request', seen: ['request-1'] }, env: (env) => { env.server.receipt = 'tells'; } },
  { seat: 'requester', label: 'Sending a cover', moment: 'start', kind: 'cover', nav: { at: 'pick', over: 'send', kind: 'cover', picks: ['sam', 'priya'] } },
  { seat: 'requester', label: 'Picking coworkers', moment: 'start', kind: 'cover', nav: { at: 'pick', kind: 'cover', picks: ['sam'] } },
  { seat: 'requester', label: 'Another team', moment: 'start', kind: 'cover', nav: { at: 'pick', kind: 'cover', scope: 'other' } },
  { seat: 'requester', label: 'One team only', moment: 'start', kind: 'cover', nav: { at: 'pick', kind: 'cover' }, env: (env) => { env.limit.otherTeam = false; } },
  { seat: 'requester', label: 'May not swap', moment: 'start', kind: 'swap', nav: { at: 'shift' }, env: (env) => { env.may.askSwap = false; }, foot: true },
  { seat: 'requester', label: 'No one eligible', moment: 'start', kind: 'cover', nav: { at: 'pick', kind: 'cover' }, env: (env) => { env.server.search = 'empty'; } },
  { seat: 'requester', label: 'No shifts to swap for', moment: 'start', kind: 'swap', nav: { at: 'pick' }, env: (env) => { env.server.search = 'empty'; } },
  { seat: 'requester', label: 'A search that failed', moment: 'start', kind: 'cover', nav: { at: 'pick', kind: 'cover' }, env: (env) => { env.server.search = 'fails'; } },
  { seat: 'requester', label: 'A cover, asked', moment: 'asked', kind: 'cover', nav: { at: 'request', from: 'shift' } },
  { seat: 'requester', label: 'The most you can ask', moment: 'start', kind: 'cover', nav: { at: 'pick', kind: 'cover', picks: ['sam'] }, env: (env) => { env.limit.asked = 1; } },
  { seat: 'requester', label: 'The server says no', moment: 'start', kind: 'swap', nav: { at: 'pick', over: 'send', picks: ['sam-19'], error: 'This shift can no longer be swapped.' } },
  // The coworker.
  { seat: 'coworker', label: 'The week', moment: 'asked', kind: 'swap' },
  { seat: 'coworker', label: 'Asked to swap', moment: 'asked', kind: 'swap', nav: { at: 'incoming' } },
  { seat: 'coworker', label: 'Asked to cover', moment: 'asked', kind: 'cover', nav: { at: 'incoming' } },
  { seat: 'coworker', label: 'No longer eligible', moment: 'withdrawn', kind: 'swap', nav: { at: 'incoming', error: INELIGIBLE } },
  { seat: 'coworker', label: 'Accepting', moment: 'asked', kind: 'swap', nav: { at: 'incoming', over: 'confirm' } },
  { seat: 'coworker', label: 'Accepted', moment: 'accepted', kind: 'swap', nav: { toast: 'Accepted. A manager decides next.' } },
  { seat: 'coworker', label: 'Accepted, read again', moment: 'accepted', kind: 'swap', nav: { at: 'incoming', from: 'hub' } },
  { seat: 'coworker', label: 'Declined', moment: 'declined', kind: 'swap', nav: { toast: 'Request declined' } },
  { seat: 'coworker', label: 'Times not readable yet', moment: 'asked', kind: 'swap', nav: { at: 'incoming' }, env: (env) => { env.built[9] = false; } },
  { seat: 'coworker', label: 'No longer needed', moment: 'taken', kind: 'swap', nav: { at: 'incoming' } },
  { seat: 'coworker', label: 'Pending requests', moment: 'accepted', kind: 'swap', nav: { at: 'hub' } },
  { seat: 'coworker', label: 'Swapped', moment: 'approved', kind: 'swap' },
  { seat: 'coworker', label: 'Cancelled by the asker', moment: 'cancelled', kind: 'swap' },
  { seat: 'coworker', label: 'Cancelled while it was open', moment: 'cancelled', kind: 'swap', nav: { at: 'incoming' } },
  // The manager.
  { seat: 'manager', label: 'The team', moment: 'accepted', kind: 'swap' },
  { seat: 'manager', label: 'To decide', moment: 'accepted', kind: 'swap', nav: { at: 'list' } },
  { seat: 'manager', label: 'A swap', moment: 'accepted', kind: 'swap', nav: { at: 'review' } },
  { seat: 'manager', label: 'A cover', moment: 'accepted', kind: 'cover', nav: { at: 'review' } },
  { seat: 'manager', label: 'A warning', moment: 'accepted', kind: 'swap', nav: { at: 'review', over: 'reasons', reasons: WARNED } },
  { seat: 'manager', label: 'An error', moment: 'accepted', kind: 'swap', nav: { at: 'review', over: 'reasons', reasons: [REFUSED[0]!] } },
  { seat: 'manager', label: 'Refused, in a line', moment: 'accepted', kind: 'swap', nav: { at: 'review', error: REFUSED[0]!.text }, env: (env) => { env.built[10] = false; } },
  { seat: 'manager', label: 'Approved', moment: 'approved', kind: 'swap', nav: { at: 'review', did: 'approved' } },
];

/** A frame's screen, still: nothing on it answers. */
export function still(frame: Frame, env: Env): S {
  const mine: Env = structuredClone(env);
  frame.env?.(mine);
  const world = worldAt(frame.moment, frame.kind, mine);
  const nav: Nav = { ...navFor(frame.seat), kind: frame.kind, ...frame.nav };
  return screenOf({ seat: frame.seat, world, nav, go: () => {}, act: () => ({ ok: false, error: 'still' }) });
}
