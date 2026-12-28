/**
 * A swap or a cover request played out: the people, their shifts, the request's life from asked
 * to decided, and what the server would offer each reader at each moment. No screen in it and no
 * browser: the bench plays it, and `tools/designs.mjs` walks it.
 *
 * The life is the one the real service keeps. A request waits on coworkers, then on a manager.
 * Accepting is a race: the first coworker to accept wins and sends the request on to a manager,
 * and the rest are no longer needed. A coworker sees only that the asker asked them, never who
 * else was asked (`seenBy`); only the asker sees everyone. Both are the owner's word:
 * no incoming request was ever captured. Whoever asked may cancel while it waits. What happens when everyone declines was never observed, so here the request
 * simply stays open until it is cancelled or it lapses.
 *
 * The story is the gallery's one person's (packages/aura_gallery/lib/src/persona.dart): Friday
 * 11 December 2026, two minutes past nine. The names are this design's own.
 */
import { gaps, type GapId, type Lane, type Seat } from './catalog.ts';
import { REAL, type Kind, type RuleId } from './rules.ts';

// ---------------------------------------------------------------------------------- people

export type PersonId = 'maya' | 'sam' | 'priya' | 'tom' | 'lena' | 'dana' | 'luis';

export interface Person {
  readonly name: string;
  readonly first: string;
  readonly initials: string;
  /** Whose team they are on. */
  readonly under: PersonId | null;
}

export const people: Record<PersonId, Person> = {
  maya: { name: 'Maya Alvarez', first: 'Maya', initials: 'MA', under: 'dana' },
  sam: { name: 'Sam Okafor', first: 'Sam', initials: 'SO', under: 'dana' },
  priya: { name: 'Priya Nair', first: 'Priya', initials: 'PN', under: 'dana' },
  tom: { name: 'Tom Becker', first: 'Tom', initials: 'TB', under: 'dana' },
  lena: { name: 'Lena Voss', first: 'Lena', initials: 'LV', under: 'luis' },
  dana: { name: 'Dana Ortiz', first: 'Dana', initials: 'DO', under: null },
  luis: { name: 'Luis Ortega', first: 'Luis', initials: 'LO', under: null },
};

/** Who holds each phone on the bench. */
export const holder: Record<Seat, PersonId> = { requester: 'maya', coworker: 'sam', manager: 'dana' };

// ---------------------------------------------------------------------------------- time

/** A moment in December 2026. */
export interface When {
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
}

export const NOW: When = { day: 11, hour: 9, minute: 2 };

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** `Fri`. 1 December 2026 is a Tuesday. */
export const dow = (day: number): string => DOW[(day + 1) % 7]!;

/** `Fri, Dec 18`. */
export const dayTitle = (day: number): string => `${dow(day)}, Dec ${day}`;

/** `8:00 AM`. */
export const clock = (hour: number, minute = 0): string =>
  `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;

/** `8:00 AM – 4:00 PM`. */
export const span = (from: number, to: number): string => `${clock(from)} – ${clock(to)}`;

/** A count of hours as a timecard writes it: `8:00`. */
export const hours = (count: number): string => {
  const minutes = Math.round(count * 60);
  return Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0');
};

/** `Wed, Dec 16, 5:00 PM`, kept on one line: a date and time is read as one thing, and its AM or PM never stands alone. */
export const moment = (at: When): string => `${dayTitle(at.day)}, ${clock(at.hour, at.minute)}`.replace(/ /g, '\u00a0');

/** A reply-by, as the request carries it: a date and a time. The day alone when it runs to the day's end. */
export const byWhen = (at: When): string => (at.hour === 23 && at.minute === 59 ? dayTitle(at.day) : moment(at));

const minutesOf = (at: When): number => (at.day * 24 + at.hour) * 60 + at.minute;

/** Whole hours from now until [at]. */
export const hoursUntil = (at: When): number => Math.floor((minutesOf(at) - minutesOf(NOW)) / 60);

// ---------------------------------------------------------------------------------- shifts

export interface Shift {
  readonly id: string;
  readonly of: PersonId;
  readonly day: number;
  readonly from: number;
  readonly to: number;
  readonly hours: number;
}

const WORK = 'Delivery route';
export const work = WORK;

const shift = (of: PersonId, day: number, from = 8, to = 16, hours = 8): Shift => ({ id: `${of}-${day}`, of, day, from, to, hours });

/** Next week and the week after, as scheduled before anything is asked. */
const SCHEDULED: readonly Shift[] = [
  shift('maya', 12, 9, 13, 4), shift('maya', 14), shift('maya', 15), shift('maya', 16, 7, 17, 10), shift('maya', 18),
  shift('sam', 14), shift('sam', 15), shift('sam', 16), shift('sam', 17), shift('sam', 19, 9, 13, 4),
  shift('priya', 14), shift('priya', 15), shift('priya', 16), shift('priya', 19),
  shift('tom', 15), shift('tom', 16), shift('tom', 17), shift('tom', 20),
  shift('lena', 14), shift('lena', 15), shift('lena', 19, 10, 18),
];

/**
 * The rest of the four weeks the Schedule shows, as its scene has them for the same person: the
 * shifts outside the story's week, by day of December (0 is 30 November), and the days off asked
 * for. The coworker's other weeks repeat his own. None of these can be asked about or swapped for.
 */
const ELSEWHERE: readonly Shift[] = [
  shift('maya', 0), shift('maya', 1), shift('maya', 2), shift('maya', 3, 7, 17, 10), shift('maya', 4, 8, 15, 7),
  shift('maya', 8), shift('maya', 9), shift('maya', 10, 7, 17, 10), shift('maya', 11, 9, 16, 7),
  shift('maya', 21), shift('maya', 22), shift('maya', 23, 8, 14, 6),
  ...[0, 7, 21].flatMap((monday) => [shift('sam', monday), shift('sam', monday + 1), shift('sam', monday + 2), shift('sam', monday + 3), shift('sam', monday + 5, 9, 13, 4)]),
];

/** Someone's shifts in the weeks around the story's. */
export const elsewhere = (who: PersonId): Shift[] => ELSEWHERE.filter((s) => s.of === who);

/** A day off someone asked for: the kind of leave, the whole hours it counts for, and whether it is approved yet. */
export interface DayOff {
  readonly of: PersonId;
  readonly day: number;
  readonly kind: string;
  readonly hours: number;
  readonly approved: boolean;
}

export const DAYS_OFF: readonly DayOff[] = [
  { of: 'maya', day: 7, kind: 'Sick', hours: 8, approved: true },
  { of: 'maya', day: 17, kind: 'Vacation', hours: 8, approved: true },
  { of: 'maya', day: 22, kind: 'Volunteer service', hours: 8, approved: false },
];

/** A day of December as a calendar shows it. 0 and below run back into November. */
export const dateOf = (day: number): { month: string; short: string; date: number } =>
  day >= 1 ? { month: 'December 2026', short: 'Dec', date: day } : { month: 'November 2026', short: 'Nov', date: 30 + day };

/** `Dec 13 – 19`, `Nov 29 – Dec 5`. */
export const rangeOf = (from: number, to: number): string => {
  const [a, b] = [dateOf(from), dateOf(to)];
  return a.short === b.short ? `${a.short} ${a.date} – ${b.date}` : `${a.short} ${a.date} – ${b.short} ${b.date}`;
};

/** The shift the story is about: Maya's, on Friday the 18th. */
export const THE_SHIFT = 'maya-18';

export const shiftById = (id: string): Shift => SCHEDULED.find((s) => s.id === id)!;

// A supplied total can exclude unpaid time within the visible span.
export const lengthOf = (s: Shift): number => s.hours;

// ---------------------------------------------------------------------------------- a week, and what a request does to it

/** The Sunday of the week a day falls in, as the Schedule shows weeks. */
export const weekStart = (day: number): number => day - ((day + 1) % 7);

/** The seven days of that week. */
export const weekDays = (day: number): number[] => Array.from({ length: 7 }, (_, i) => weekStart(day) + i);

/** Hours worked in the week a day falls in. */
export const weekHours = (shifts: readonly Shift[], day: number): number =>
  shifts.filter((s) => weekStart(s.day) === weekStart(day)).reduce((sum, s) => sum + lengthOf(s), 0);

/** Days with no shift in the week a day falls in. */
export const daysOff = (shifts: readonly Shift[], day: number): number =>
  7 - new Set(shifts.filter((s) => weekStart(s.day) === weekStart(day)).map((s) => s.day)).size;

/** The longest run of days worked in a row that touches the week a day falls in. */
export function daysInARow(shifts: readonly Shift[], day: number): number {
  const on = new Set(shifts.map((s) => s.day));
  let best = 0;
  for (const d of weekDays(day)) {
    if (!on.has(d)) continue;
    let from = d;
    let to = d;
    while (on.has(from - 1)) from--;
    while (on.has(to + 1)) to++;
    best = Math.max(best, to - from + 1);
  }
  return best;
}

/** A person's shifts if a request went through: without the one they give, with the one they take. */
export const shiftsIf = (shifts: readonly Shift[], lose: string | null, gain: Shift | null): Shift[] => [
  ...shifts.filter((s) => s.id !== lose),
  ...(gain ? [gain] : []),
];

/** A time of day from minutes past midnight: `2:30 PM`. */
const timeAt = (minutes: number): string => clock(Math.floor(minutes / 60), minutes % 60);

/** Two times as one span, saying AM or PM once where both share it: `12:00 – 12:30 PM`. */
export const between = (from: number, to: number): string => {
  const [a, b] = [timeAt(from), timeAt(to)];
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} – ${b}` : `${a} – ${b}`;
};

/** A timed part of a shift that is not work: a meal or a break. */
export interface Segment {
  readonly kind: 'meal' | 'break';
  /** `Meal 30m`. */
  readonly label: string;
  /** Minutes past midnight. */
  readonly from: number;
  readonly to: number;
}

/**
 * The meal and the breaks of a shift, as the persona's full day has them: a meal of half an
 * hour four hours in and a break of a quarter six and a half hours in; a short shift has one
 * break half way.
 */
export function segmentsOf(s: Shift): Segment[] {
  const start = s.from * 60;
  if (lengthOf(s) < 6) return [{ kind: 'break', label: 'Break 15m', from: start + 120, to: start + 135 }];
  const out: Segment[] = [
    { kind: 'meal', label: 'Meal 30m', from: start + 240, to: start + 270 },
    { kind: 'break', label: 'Break 15m', from: start + 390, to: start + 405 },
  ];
  // A long day has a second break, in the morning.
  if (lengthOf(s) >= 10) out.unshift({ kind: 'break', label: 'Break 15m', from: start + 120, to: start + 135 });
  return out;
}

export const segmentTimes = (segment: Segment): string => between(segment.from, segment.to);

/** A shift's meal and breaks in a line: `Meal 12:00 PM · Break 2:30 PM`. */
export const segmentsLine = (s: Shift): string =>
  segmentsOf(s)
    .map((segment) => `${segment.kind === 'meal' ? 'Meal' : 'Break'} ${timeAt(segment.from)}`)
    .join(' · ');

/** Where a shift's hours are charged: each with its own name and value, as the source names them. */
export interface Allocation {
  readonly term: string;
  readonly value: string;
}

const ALLOCATED: Record<string, Partial<Record<string, string>>> = {
  'sam-19': { Location: 'East depot', Job: 'Loader' },
  'priya-19': { Department: 'Returns' },
  'tom-20': { Location: 'East depot' },
  'lena-19': { Location: 'East depot', Department: 'Returns', Job: 'Loader' },
};

/** The persona's own: North depot, Delivery. The job and the other depots are this design's. */
export function allocationOf(s: Shift): Allocation[] {
  const base: Record<string, string> = { Location: 'North depot', Department: 'Delivery', Job: 'Driver' };
  return Object.entries({ ...base, ...ALLOCATED[s.id] }).map(([term, value]) => ({ term, value: value! }));
}

export const allocationLine = (s: Shift): string =>
  allocationOf(s)
    .map((a) => a.value)
    .join(' · ');

/** A shift in a line: `Fri, Dec 18 · 8:00 AM – 4:00 PM`. */
export const shiftLine = (s: Shift): string => `${dayTitle(s.day)} · ${span(s.from, s.to)}`;

// ---------------------------------------------------------------------------------- the world

export type Reply = 'pending' | 'accepted' | 'declined' | 'unknown';

export interface Party {
  readonly who: PersonId;
  readonly reply: Reply;
  /** The system withdrew the ask, because someone else accepted. */
  readonly ceased: boolean;
  readonly note: string | null;
  readonly at: When | null;
  /** For a swap, the shift of theirs that was asked for. */
  readonly shift: string | null;
}

export type Stage = 'onCoworkers' | 'onManager' | 'none';

export interface Request {
  readonly id: string;
  readonly kind: Kind;
  readonly by: PersonId;
  readonly shift: string;
  readonly parties: readonly Party[];
  readonly status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  readonly stage: Stage;
  readonly due: When | null;
  readonly note: string | null;
  /** How a cancelled one ended: withdrawn by whoever asked, lapsed, or ended by the system because nobody asked could take it any more. */
  readonly ended?: 'withdrawn' | 'lapsed' | 'unfilled';
  /** The manager's note with the decision. */
  readonly decided?: string | null;
}

/** Everything that can be turned on the bench. */
export interface Env {
  lane: Lane;
  may: {
    read: boolean;
    askSwap: boolean;
    askCover: boolean;
    cancel: boolean;
    answer: boolean;
    seeTeam: boolean;
    decide: boolean;
    seeHistory: boolean;
  };
  /** What the server offers on the shift. */
  shift: { swap: boolean; cover: boolean };
  /** `otherTeam`: the service is set up to let a worker search past their own team. */
  limit: { asked: number; otherTeam: boolean };
  /** How the server answers, to try the unhappy paths. */
  /**
   * Ways the design could go, one for each decision the owner was shown, so that the record of a
   * decision can still draw every option. `envAsDesigned` holds the ones he picked.
   */
  way: { accept: 'dialog' | 'line'; cancel: 'dialog' | 'atOnce'; links: 'while' | 'always'; request: 'sheet' | 'page'; news: 'card' | 'none' | 'dot';
    /** Where sending ends, where a swap's place and job are read, and what an open request does when it goes with no word from the system. */
    sent: 'schedule' | 'request'; offer: 'chosen' | 'listed'; gone: 'says' | 'closes';
  };
  /** `receipt`: whether the system of record says anything when it cancels a request itself. Not all do: with `silent` the request is simply gone. */
  server: { accept: 'fine' | 'refuses' | 'late'; approve: 'fine' | 'warns' | 'refuses'; search: 'fine' | 'empty' | 'fails'; receipt: 'silent' | 'tells' };
  /** Which gaps are closed. */
  built: Record<GapId, boolean>;
}

export interface World {
  readonly env: Env;
  /** Commands address this request. The other shifts keep their own invitations. */
  readonly request: Request | null;
  readonly others?: readonly Request[];
  /** An isolated invitation can be prepared from a row outside the sample roster. */
  readonly assignment?: { shift: string; owner: PersonId };
  /** Requests that are over, the latest first. */
  readonly closed: readonly Request[];
}

const GAPS: readonly GapId[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const builtAll = (on: boolean): Record<GapId, boolean> =>
  Object.fromEntries(GAPS.map((gap) => [gap, on])) as Record<GapId, boolean>;

/**
 * What can be built today: every gap open but the ones that need no new data, only their
 * source written down. The owner's ruling: count the shift's id as available.
 */
export const builtToday = (): Record<GapId, boolean> =>
  Object.fromEntries(GAPS.map((gap) => [gap, 'paper' in gaps[gap]])) as Record<GapId, boolean>;

/** The design as meant: every permission held, everything offered, the real limits, every gap closed. */
export const envAsDesigned = (): Env => ({
  lane: 'new',
  may: { read: true, askSwap: true, askCover: true, cancel: true, answer: true, seeTeam: true, decide: true, seeHistory: true },
  shift: { swap: true, cover: true },
  limit: { asked: REAL.asked.max, otherTeam: true },
  server: { accept: 'fine', approve: 'fine', search: 'fine', receipt: 'silent' },
  way: { accept: 'dialog', cancel: 'dialog', links: 'while', request: 'page', news: 'card', sent: 'schedule', offer: 'chosen', gone: 'closes' },
  built: builtAll(true),
});

export const start = (env: Env = envAsDesigned()): World => ({ env, request: null, closed: [] });

// ---------------------------------------------------------------------------------- reading

/** The shifts someone is down to work, after whatever has been approved. */
export function scheduleOf(world: World, who: PersonId): Shift[] {
  let mine = SCHEDULED.filter((s) => s.of === who);
  for (const done of [...world.closed].reverse()) {
    if (done.status !== 'approved') continue;
    const taker = done.parties.find((p) => p.reply === 'accepted');
    if (!taker) continue;
    const given = shiftById(done.shift);
    const back = taker.shift ? shiftById(taker.shift) : null;
    if (who === done.by) {
      mine = mine.filter((s) => s.id !== given.id);
      if (back) mine.push({ ...back, of: who });
    }
    if (who === taker.who) {
      if (back) mine = mine.filter((s) => s.id !== back.id);
      mine.push({ ...given, of: who });
    }
  }
  return mine.sort((a, b) => a.day - b.day);
}

export const openRequests = (world: World): Request[] =>
  [...(world.request ? [world.request] : []), ...(world.others ?? [])];

/** An operation observes exactly one shift, never an arbitrary list position. */
export const openOn = (world: World, shiftId: string): Request | null =>
  openRequests(world).find((r) => r.shift === shiftId) ?? null;

export function focusShift(world: World, shift: string): World {
  const request = openOn(world, shift);
  if (request === world.request) return world;
  return { ...world, request, others: openRequests(world).filter((r) => r !== request) };
}

function availableReturn(world: World, id: string) {
  const shift = shiftById(id);
  return !!shift && scheduleOf(world, shift.of).some((s) => s.id === id) &&
    !openRequests(world).some((r) => r.shift === id || r.parties.some((p) =>
      p.shift === id && !p.ceased && (p.reply === 'pending' || p.reply === 'accepted')));
}

/**
 * The parties of a request a reader is shown. Whoever asked sees everyone, and so does a
 * manager. A coworker sees only their own part: that they were asked, and what of them.
 */
export const seenBy = (request: Request, reader: PersonId): readonly Party[] =>
  request.by === reader || people[reader].under === null ? request.parties : request.parties.filter((p) => p.who === reader);

export const partyOf = (request: Request, who: PersonId): Party | undefined => request.parties.find((p) => p.who === who);

/** Whether a request is the reader's own, a coworker's ask of them, or neither. */
export const directionOf = (request: Request, who: PersonId): 'outgoing' | 'incoming' | null =>
  request.by === who ? 'outgoing' : partyOf(request, who) ? 'incoming' : null;

/** What the server offers a reader on a request, before permission is weighed. */
export function offers(request: Request, seat: Seat, who: PersonId): { cancel: boolean; answer: boolean; decide: boolean } {
  const open = request.status === 'pending';
  const party = partyOf(request, who);
  return {
    cancel: open && request.by === who,
    answer: open && request.stage === 'onCoworkers' && !!party && party.reply === 'pending' && !party.ceased,
    decide: open && seat === 'manager' && request.stage === 'onManager',
  };
}

/** The two Schedule quick links are disjoint. A read-only coworker can
 * still inspect an invitation while the service offers a reply (D18). */
export function requestQueue(request: Request, who: PersonId): 'Incoming requests' | 'You asked' | 'You accepted' | '' {
  if (request.status !== 'pending') return '';
  if (request.by === who) return 'You asked';
  if (offers(request, 'coworker', who).answer) return 'Incoming requests';
  return partyOf(request, who)?.reply === 'accepted' ? 'You accepted' : '';
}

/** Why a kind of request cannot be started on the shift, or null when it can. */
export function cannotStart(world: World, kind: Kind, shift = THE_SHIFT): string | null {
  const { env } = world;
  if (!(kind === 'swap' ? env.may.askSwap : env.may.askCover)) return 'The role may not ask.';
  if (!env.shift[kind]) return 'The server does not offer it on this shift.';
  if (openOn(world, shift)) return 'The shift already has an open request.';
  if (env.lane === 'old' && !env.built[4]) return 'The old lane cannot send one yet (gap 4).';
  if (kind === 'swap' && !env.built[3]) return 'There is no read of shifts to swap for yet (gap 3).';
  return null;
}

/** The rules that keep a kind of request from being started on the shift. None when it can be, or when only a gap stands in the way. */
export function stops(world: World, kind: Kind): RuleId[] {
  const { env } = world;
  if (!(kind === 'swap' ? env.may.askSwap : env.may.askCover)) return [kind === 'swap' ? 'may.ask.swap' : 'may.ask.cover'];
  if (!env.shift[kind]) return [kind === 'swap' ? 'shift.offers.swap' : 'shift.offers.cover'];
  if (openOn(world, THE_SHIFT)) return ['shift.has.request'];
  if (env.lane === 'old' && !env.built[4]) return ['lane'];
  return [];
}

/** Whether a request's shifts can be shown to a reader, and how they are come by. */
export function shiftKnown(world: World, request: Request, shiftId: string, reader: PersonId): 'carried' | 'joined' | 'followed' | null {
  const { env } = world;
  if (env.lane === 'old') return 'carried';
  // The reader's own shift is already in their schedule: no second read, and nothing to wait for.
  if (env.built[14] && (shiftId === request.shift ? request.by : shiftById(shiftId).of) === reader && request.status === 'pending') return 'joined';
  if (env.built[9]) return 'followed';
  return null;
}

// ---------------------------------------------------------------------------------- who can be asked

/** Who the server says may cover the shift. A name is all it gives. */
export function eligibleCover(world: World, scope: PersonId, query: string, shift = THE_SHIFT): PersonId[] {
  if (world.env.server.search !== 'fine') return [];
  const all: PersonId[] = ['sam', 'priya', 'tom', 'lena'];
  const out = gone(world, shift);
  return all
    .filter((id) => !out.has(id))
    .filter((id) => people[id].under === scope)
    .filter((id) => people[id].name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => people[a].name.localeCompare(people[b].name));
}

/** The shifts the server says may be swapped for: whose, when, how long. */
export function eligibleSwap(world: World, scope: PersonId, query: string, shift = THE_SHIFT): Shift[] {
  if (world.env.server.search !== 'fine') return [];
  const out = gone(world, shift);
  return ['sam-19', 'priya-19', 'tom-20', 'lena-19']
    .filter((id) => availableReturn(world, id))
    .map(shiftById)
    .filter((s) => !out.has(s.of))
    .filter((s) => people[s.of].under === scope)
    .filter((s) => people[s.of].name.toLowerCase().includes(query.trim().toLowerCase()));
}

/**
 * The reply-by of a new request. The system sets it when it processes the request, from the
 * employer's configuration and in some places from regulation; whoever asks never does. It cannot
 * be read before the request is sent, and the app only reads it from the request (the owner's
 * ruling). A request not yet processed carries none, and the screens then show none. Here it
 * stands two days before the shift starts, as a configuration might say: a sample, and no rule
 * of the app's.
 */
export function systemReplyBy(shift = THE_SHIFT): When {
  const s = shiftById(shift);
  return { day: s.day - 2, hour: s.from, minute: 0 };
}

// ---------------------------------------------------------------------------------- writing

/** Why the server would not do it: one reason, whose it is, and whether it can be approved over. */
export interface Reason {
  readonly who: PersonId;
  readonly text: string;
  readonly grave: boolean;
}

/**
 * What a write comes to. `late`: the server would not take it because the request had moved on
 * (another coworker was quicker); the world is as it now stands, for the screen to read again.
 */
export type Result =
  | { ok: true; world: World }
  | { ok: false; reasons: Reason[] }
  | { ok: false; error: string }
  | { ok: false; late: true; world: World; message?: string };

export interface Draft {
  readonly shift?: string;
  readonly kind: Kind;
  /** People for a cover; shifts for a swap. */
  readonly picks: readonly string[];
  readonly note: string;
}

export function ask(world: World, draft: Draft): Result {
  const shift = draft.shift ?? THE_SHIFT;
  world = focusShift(world, shift);
  if (!scheduleOf(world, 'maya').some((s) => s.id === shift)) return { ok: false, error: 'Review the selected shift.' };
  const why = cannotStart(world, draft.kind, shift);
  if (why) return { ok: false, error: why };
  if (draft.note.trim().length > REAL.note) return { ok: false, error: `Keep the note to ${REAL.note} characters.` };
  if (draft.picks.length < REAL.asked.min) return { ok: false, error: 'Nobody is asked.' };
  if (draft.picks.length > world.env.limit.asked) return { ok: false, error: `No more than ${world.env.limit.asked} may be asked.` };
  const scopes: PersonId[] = world.env.limit.otherTeam ? ['dana', 'luis'] : ['dana'];
  const eligible = new Set(scopes.flatMap((scope) => draft.kind === 'swap'
    ? eligibleSwap(world, scope, '', shift).map((s) => s.id)
    : eligibleCover(world, scope, '', shift)));
  if (draft.picks.some((id) => !eligible.has(id)) || new Set(draft.picks).size !== draft.picks.length)
    return { ok: false, error: 'The choices changed. Review who can be asked.' };
  const parties: Party[] = draft.picks.map((pick) => {
    const theirs = draft.kind === 'swap' ? shiftById(pick) : null;
    return { who: theirs ? theirs.of : (pick as PersonId), reply: 'pending', ceased: false, note: null, at: null, shift: theirs?.id ?? null };
  });
  const request: Request = {
    id: `request-${world.closed.length + openRequests(world).length + 1}`,
    kind: draft.kind,
    by: 'maya',
    shift,
    parties,
    status: 'pending',
    stage: 'onCoworkers',
    due: systemReplyBy(shift),
    note: draft.note.trim() || null,
  };
  return { ok: true, world: { ...world, request } };
}

/** How a closed request ended, in the reader's own terms: for the card at the head of the week, and for the request's sheet once it has closed. */
export function news(last: Request, who: PersonId): { title: string; sub: string; quoted: boolean } {
  const kind = last.kind === 'swap' ? 'Swap' : 'Cover';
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
      ? `${kind} approved`
      : last.status === 'rejected'
        ? `${kind} rejected`
        : last.ended === 'lapsed'
          ? `${kind} ran out of time`
          : `${kind} cancelled`;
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

export const REJECTION_NOTE = 'I need you on the Friday route. Sam is new to it.';

export const LATE = 'It closed before your answer went through.';

/** A sample of what the server says to an Accept from someone it has withdrawn. Its own words would stand here. */
export const INELIGIBLE = 'You are no longer eligible for this shift.';

/** Those the system withdrew because they could no longer take the shift: the server stops listing them. */
const gone = (world: World, shift: string): Set<PersonId> =>
  new Set(
    [world.request, ...world.closed]
      .filter((r): r is Request => !!r && r.shift === shift && !r.parties.some((p) => p.reply === 'accepted'))
      .flatMap((r) => r.parties.filter((p) => p.ceased).map((p) => p.who)),
  );

/** Evaluate the actual record again when a confirmation runs. The missing-times
 * exception for Decline remains an open disagreement with the paired reply rule. */
export function replyBlock(world: World, who: PersonId, accept: boolean, expected?: string): string | null {
  const request = world.request;
  if (!world.env.may.read) return 'You can no longer read this request.';
  if (!world.env.may.answer) return 'You no longer have permission to reply.';
  if (!request || (expected && request.id !== expected) || !offers(request, 'coworker', who).answer)
    return 'This can no longer be answered.';
  if (accept && !shiftKnown(world, request, request.shift, who))
    return 'The shift times are unavailable. You cannot accept this request.';
  if (accept && !stillAssigned(world, request, who)) return 'The shift assignment changed.';
  return null;
}

function stillAssigned(world: World, request: Request, who: PersonId) {
  const back = partyOf(request, who)?.shift;
  const assigned = world.assignment?.shift === request.shift
    ? world.assignment.owner === request.by
    : scheduleOf(world, request.by).some((s) => s.id === request.shift);
  return assigned &&
    (request.kind === 'cover' || (!!back && scheduleOf(world, who).some((s) => s.id === back)));
}

/** A simulated race needs another invitation that can still be accepted. */
export function competingResponder(world: World, who: PersonId): PersonId | undefined {
  return world.request?.parties.find((p) => p.who !== who && !replyBlock(world, p.who, true))?.who;
}

export function answer(world: World, who: PersonId, accept: boolean, note: string, expected?: string): Result {
  const block = replyBlock(world, who, accept, expected);
  const request = world.request;
  if (block || !request) return { ok: false, error: block ?? 'This can no longer be answered.' };
  if (accept && world.env.server.accept === 'late') {
    const quicker = competingResponder(world, who);
    const fine: World = { ...world, env: { ...world.env, server: { ...world.env.server, accept: 'fine' } } };
    // Consume this response even if everyone else has already declined.
    if (!quicker) return answer(fine, who, true, note, expected);
    const taken = answer(fine, quicker, true, '');
    return taken.ok ? { ok: false, late: true, world: { ...taken.world, env: world.env } } : taken;
  }
  if (accept && world.env.server.accept === 'refuses') {
    // The owner's ruling: when someone's eligibility changes after the ask, the system
    // withdraws them from the request at once. Their phone finds out when Accept fails with a
    // message. Whoever asked is told nothing, and with no one else asked the request is cancelled.
    const parties = request.parties.map((p): Party => (p.who === who ? { ...p, reply: 'unknown', ceased: true } : p));
    if (parties.some((p) => !p.ceased)) return { ok: false, late: true, message: INELIGIBLE, world: { ...world, request: { ...request, parties } } };
    const done: Request = { ...request, parties, status: 'cancelled', stage: 'none', ended: 'unfilled' };
    return { ok: false, late: true, message: INELIGIBLE, world: { ...world, request: null, closed: [done, ...world.closed] } };
  }
  const at: When = { ...NOW, minute: NOW.minute + 12 };
  const parties = request.parties.map((p): Party => {
    if (p.who === who) return { ...p, reply: accept ? 'accepted' : 'declined', note: note.trim() || null, at };
    // One acceptance fills the request: the ask is withdrawn from everyone still to reply.
    return accept && p.reply === 'pending' ? { ...p, reply: 'unknown', ceased: true } : p;
  });
  return { ok: true, world: { ...world, request: { ...request, parties, stage: accept ? 'onManager' : request.stage } } };
}

export function decide(world: World, approve: boolean, note: string, overWarnings = false, expected = world.request): Result {
  const request = world.request;
  if (!request || request !== expected || !world.env.may.read || !world.env.may.decide || !offers(request, 'manager', 'dana').decide) return { ok: false, error: 'This can no longer be decided.' };
  const taker = request.parties.find((p) => p.reply === 'accepted')!;
  if (approve && !stillAssigned(world, request, taker.who)) return { ok: false, error: 'The shift assignment changed.' };
  if (approve && world.env.server.approve === 'refuses') {
    return { ok: false, reasons: [{ who: taker.who, text: 'Not qualified for this route.', grave: true }] };
  }
  if (approve && world.env.server.approve === 'warns' && !overWarnings) {
    const reasons: Reason[] = [{ who: taker.who, text: 'Over 40 hours that week.', grave: false }];
    if (request.kind === 'swap') reasons.push({ who: request.by, text: 'Less than 10 hours of rest before the next shift.', grave: false });
    return { ok: false, reasons };
  }
  const done: Request = { ...request, status: approve ? 'approved' : 'rejected', stage: 'none', decided: note.trim() || null };
  return { ok: true, world: { ...world, request: null, closed: [done, ...world.closed] } };
}

function end(world: World, ended: 'withdrawn' | 'lapsed'): Result {
  const request = world.request;
  if (!request || request.status !== 'pending') return { ok: false, error: 'There is nothing open to end.' };
  const done: Request = { ...request, status: 'cancelled', stage: 'none', ended };
  return { ok: true, world: { ...world, request: null, closed: [done, ...world.closed] } };
}

// Requests are immutable. A confirmation belongs to the exact version the
// employee saw, even if a newer version has the same request ID.
export function cancel(world: World, who: PersonId = 'maya', expected = world.request, restart = false): Result {
  const request = world.request;
  if (!request || request !== expected || !world.env.may.read || !world.env.may.cancel ||
      !offers(request, 'requester', who).cancel)
    return { ok: false, error: 'This request changed or can no longer be cancelled. Review it again.' };
  if (restart) {
    const why = cannotStart({ ...world, request: null }, request.kind, request.shift);
    if (why) return { ok: false, error: why };
  }
  return end(world, 'withdrawn');
}

/** The reply-by time passed with nothing decided. The system's doing, not a button. */
export const lapse = (world: World): Result => end(world, 'lapsed');

// ---------------------------------------------------------------------------------- moments

/** A moment in the request's life the bench can jump to. */
/** `taken`: another coworker asked accepted first. `withdrawn`: the only coworker asked could no longer take it, and the system ended the request. */
export type Moment = 'start' | 'asked' | 'accepted' | 'taken' | 'approved' | 'declined' | 'rejected' | 'cancelled' | 'lapsed' | 'withdrawn';

const must = (result: Result): World => {
  if (!result.ok) throw new Error('reasons' in result ? result.reasons.map((r) => r.text).join(' ') : 'error' in result ? result.error : 'Too late.');
  return result.world;
};

export const DRAFTS: Record<Kind, Draft> = {
  cover: { kind: 'cover', picks: ['sam', 'priya'], note: 'Family in town that weekend. Thank you!' },
  swap: { kind: 'swap', picks: ['sam-19', 'priya-19'], note: 'Family in town that weekend. Thank you!' },
};

/**
 * The world at a moment, by the happy road to it: asked of Sam and Priya, Sam accepts, Dana
 * decides. The unhappy answers of the server are set aside on the way, since a moment is where
 * the request stands, and put back at the end.
 */
export function worldAt(moment: Moment, kind: Kind, env: Env = envAsDesigned()): World {
  const road: Env = {
    ...env,
    may: { ...env.may, askSwap: true, askCover: true, read: true, answer: true, cancel: true, decide: true },
    shift: { swap: true, cover: true },
    limit: { ...env.limit, asked: REAL.asked.max },
    server: { accept: 'fine', approve: 'fine', search: 'fine', receipt: env.server.receipt },
    built: builtAll(true),
  };
  let world = start(road);
  if (moment === 'withdrawn') {
    // Asked of Sam alone. His eligibility changes, and his Accept fails.
    world = must(ask(world, { ...DRAFTS[kind], picks: DRAFTS[kind].picks.slice(0, 1) }));
    const failed = answer({ ...world, env: { ...road, server: { ...road.server, accept: 'refuses' } } }, 'sam', true, '');
    if (!failed.ok && 'late' in failed) world = { ...failed.world, env: road };
  } else if (moment !== 'start') {
    world = must(ask(world, DRAFTS[kind]));
    if (moment === 'declined') {
      world = must(answer(world, 'sam', false, 'Sorry, I am away that day.'));
      world = must(answer(world, 'priya', false, ''));
    } else if (moment === 'taken') {
      world = must(answer(world, 'priya', true, ''));
    } else if (moment === 'cancelled') {
      world = must(cancel(world));
    } else if (moment === 'lapsed') {
      world = must(lapse(world));
    } else if (moment !== 'asked') {
      world = must(answer(world, 'sam', true, 'Happy to.'));
      if (moment === 'approved') world = must(decide(world, true, ''));
      // A manager's own reason, of a kind the system cannot work out. A swap moves nobody off the
      // week, so being short is no reason; wanting this person on this shift is.
      if (moment === 'rejected') world = must(decide(world, false, REJECTION_NOTE));
    }
  }
  return { ...world, env };
}
