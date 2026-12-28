/**
 * What a screen of this design may show: the facts the domain holds about shift swap and cover
 * requests, each with its id, what it means, which lane carries it and whether it has been seen
 * in real data. Distilled from a record of where every field comes from, kept outside this
 * repository; that record leads, and this file is brought up to date by hand when it changes.
 * The ids are names of ours. The names the source gives the same facts are in
 * `catalog.local.json` beside this file, local and git-ignored.
 *
 * A screen binds what it draws to one of these ids (`Bind`, below). `tools/designs.mjs` fails on
 * anything else, and `astro check` fails first: the ids are types.
 *
 * - `mapped`: has a meaning and a known source. A screen may show it.
 * - `internal`: plumbing (an identity, a join key). A design may lean on it, never draw it.
 * - `unmapped`: in the model with no known source yet. Not to be shown: raise a gap.
 * - `gaps`: what a design needs that the domain does not offer today.
 */

/** The two services a request can travel on: the new one, and the one it is taking over from. */
export type Lane = 'new' | 'old';

/** Whether a field has turned up in a captured response on a lane. `unchecked`: nobody looked. */
export type Seen = 'seen' | 'unseen' | 'unchecked';

export type Grain = 'instant' | 'span' | 'quantity' | 'date-span' | 'bundle' | 'label' | 'flag' | 'id';

export interface Fact {
  /** The thing it is a fact about. */
  readonly type: string;
  readonly meaning: string;
  readonly grain: Grain;
  /** The lanes that carry it. None: worked out from other facts. */
  readonly lanes: readonly Lane[];
  readonly seen: Partial<Record<Lane, Seen>>;
  /** A value of the kind it holds, from this design's own story. Null where no real capture holds one. */
  readonly sample: string | null;
  /** What the real data does not show, where that limits a design. */
  readonly note?: string;
}

export const mapped = {
  'request.id': {
    type: 'request',
    meaning: 'The source\'s identifier of the request; tells requests apart and addresses its actions.',
    grain: 'id',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'request-1',
  },
  'request.kind': {
    type: 'request',
    meaning: 'Which kind of request this is. This design uses two: swap and cover.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'swap',
  },
  'request.askerName': {
    type: 'request',
    meaning: 'The requesting worker\'s name as formatted by the source.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'Maya Alvarez',
  },
  'request.shift': {
    type: 'request',
    meaning: 'The requester\'s shift the request is about: its start, end and total, when the request read embeds them.',
    grain: 'bundle',
    lanes: ['old'],
    seen: { old: 'seen' },
    sample: null,
    note: 'Empty on every request of the new lane: the request carries only the shift\'s id (gap 9).',
  },
  'request.askedAt': {
    type: 'request',
    meaning: 'When the request was raised.',
    grain: 'instant',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: null,
    note: 'Absent on every real swap and cover read on the new lane. Optional in any design.',
  },
  'request.replyBy': {
    type: 'request',
    meaning: 'When the request must be decided by; after it the request lapses.',
    grain: 'instant',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: '2026-12-18T22:00:00.000Z',
  },
  'request.askedAtShown': {
    type: 'request',
    meaning: 'When the request was raised, as the source\'s wall clock reads.',
    grain: 'instant',
    lanes: [],
    seen: {},
    sample: null,
    note: 'Absent on every real swap and cover read on the new lane. Optional in any design.',
  },
  'request.replyByShown': {
    type: 'request',
    meaning: 'The decision due time as the source\'s wall clock reads.',
    grain: 'instant',
    lanes: [],
    seen: {},
    sample: '2026-12-18T14:00:00.000Z',
  },
  'request.status': {
    type: 'request',
    meaning: 'Where the request stands in its life cycle.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'pending',
    note: 'Real captures show only pending requests. Approved, rejected and cancelled rest on the existing web app.',
  },
  'request.direction': {
    type: 'request',
    meaning: 'Whether the request is the reading worker\'s own (outgoing) or a coworker\'s ask of them (incoming).',
    grain: 'label',
    lanes: [],
    seen: {},
    sample: 'outgoing',
    note: 'Every real capture is outgoing. Incoming rests on the code path.',
  },
  'request.waitsOn': {
    type: 'request',
    meaning: 'For a pending request, whether it waits on the coworkers or on the manager.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'onCoworkers',
    note: 'Real swap and cover captures show only "awaiting coworkers". "Awaiting the manager" is proven for another kind of request, and read from the existing web app for these two.',
  },
  'request.notes': {
    type: 'request',
    meaning: 'The notes filed on the request, each with its role, author and time.',
    grain: 'bundle',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: null,
  },
  'request.asked': {
    type: 'request',
    meaning: 'The coworkers the request was sent to, each with their reply.',
    grain: 'bundle',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: null,
  },
  'request.askerNote': {
    type: 'request',
    meaning: 'The requester\'s own note filed with the request.',
    grain: 'label',
    lanes: [],
    seen: {},
    sample: null,
    note: 'No real swap or cover on the new lane carries a note; one real request on the old lane does.',
  },
  'asked.name': {
    type: 'asked coworker',
    meaning: 'The coworker\'s name as formatted by the source.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'Sam Okafor',
  },
  'asked.reply': {
    type: 'asked coworker',
    meaning: 'The coworker\'s reply: accepted, declined, not yet replied, or unknown.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'pending',
    note: 'The only reply ever captured is "pending". Accepted, declined and withdrawn rest on the existing web app.',
  },
  'asked.replyNote': {
    type: 'asked coworker',
    meaning: 'The note the coworker left with their reply.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'unseen' },
    sample: null,
    note: 'Never captured.',
  },
  'asked.repliedAt': {
    type: 'asked coworker',
    meaning: 'When the coworker replied.',
    grain: 'instant',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'unseen' },
    sample: null,
    note: 'Never captured.',
  },
  'asked.repliedAtShown': {
    type: 'asked coworker',
    meaning: 'When the coworker replied, as the source\'s wall clock reads.',
    grain: 'instant',
    lanes: [],
    seen: {},
    sample: null,
    note: 'Never captured.',
  },
  'asked.shift': {
    type: 'asked coworker',
    meaning: 'For a swap, the coworker\'s shift offered in exchange: its start, end and total.',
    grain: 'bundle',
    lanes: ['old'],
    seen: { old: 'seen' },
    sample: null,
    note: 'Empty on every request of the new lane and on every cover (gap 9).',
  },
  'asked.withdrawn': {
    type: 'asked coworker',
    meaning: 'Whether the system withdrew the ask from this coworker, for example because another coworker\'s acceptance filled the request.',
    grain: 'flag',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'false',
    note: 'Never captured as true.',
  },
  'note.text': {
    type: 'note',
    meaning: 'What the note says.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'Family in town that weekend. Thank you.',
  },
  'note.kind': {
    type: 'note',
    meaning: 'The note\'s role: the requester\'s submission note, a reviewer\'s note, or unknown.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'unseen' },
    sample: 'unknown',
    note: 'The real note on the old lane carries no role at all; it is read as the requester\'s when it is the only one.',
  },
  'note.authorName': {
    type: 'note',
    meaning: 'The author\'s name as formatted by the source.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: 'Alvarez, Maya',
  },
  'note.authorRole': {
    type: 'note',
    meaning: 'The author\'s role code as sent by the source.',
    grain: 'label',
    lanes: ['new'],
    seen: { new: 'unseen' },
    sample: null,
  },
  'note.writtenAt': {
    type: 'note',
    meaning: 'When the note was written.',
    grain: 'instant',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: '2026-12-11T09:02:00.000Z',
  },
  'note.writtenAtShown': {
    type: 'note',
    meaning: 'When the note was written, as the source\'s wall clock reads.',
    grain: 'instant',
    lanes: [],
    seen: {},
    sample: '2026-12-11T15:02:00.000Z',
  },
  'request.mayDecide': {
    type: 'request',
    meaning: 'Whether the reading user may decide (approve or reject) this request; for a coworker the same action carries accept or decline.',
    grain: 'flag',
    lanes: ['new', 'old'],
    seen: { new: 'unseen', old: 'seen' },
    sample: null,
    note: 'No manager read was ever captured.',
  },
  'request.mayCancel': {
    type: 'request',
    meaning: 'Whether the requester may withdraw this request.',
    grain: 'flag',
    lanes: ['new', 'old'],
    seen: { new: 'seen', old: 'seen' },
    sample: null,
  },
  'request.mayReassign': {
    type: 'request',
    meaning: 'Whether the reviewer may reject a request by giving the shift to someone else.',
    grain: 'flag',
    lanes: ['new'],
    seen: { new: 'unseen' },
    sample: null,
    note: 'For another kind of request. Nothing in swap or cover uses it.',
  },
  'request.mayAccept': {
    type: 'request',
    meaning: 'Whether the reading worker may accept a coworker’s swap or cover ask.',
    grain: 'flag',
    lanes: ['new', 'old'],
    seen: { new: 'unseen', old: 'unseen' },
    sample: null,
    note: 'No incoming request was ever captured, so the action has not been seen in real data.',
  },
  'request.mayDecline': {
    type: 'request',
    meaning: 'Whether the reading worker may decline a coworker’s swap or cover ask.',
    grain: 'flag',
    lanes: ['new', 'old'],
    seen: { new: 'unseen', old: 'unseen' },
    sample: null,
    note: 'No incoming request was ever captured, so the action has not been seen in real data.',
  },
  'eligible.name': {
    type: 'eligible coworker',
    meaning: 'The coworker\'s name as formatted by the source.',
    grain: 'label',
    lanes: ['new'],
    seen: { new: 'seen' },
    sample: 'Priya Nair',
    note: 'Cover only today, and on the new lane only. A swap\'s coworkers come with the eligible shifts (gap 3).',
  },
  'shift.start': {
    type: 'shift',
    meaning: 'The moment the shift begins.',
    grain: 'instant',
    lanes: ['new', 'old'],
    seen: { new: 'unchecked', old: 'unchecked' },
    sample: '2026-12-16T14:00:00.000Z',
  },
  'shift.end': {
    type: 'shift',
    meaning: 'The moment the shift ends.',
    grain: 'instant',
    lanes: ['new', 'old'],
    seen: { new: 'unchecked', old: 'unchecked' },
    sample: '2026-12-16T08:00:00.000Z',
  },
  'shift.label': {
    type: 'shift',
    meaning: 'The name of the kind of shift, already translated by the source.',
    grain: 'label',
    lanes: ['new', 'old'],
    seen: { new: 'unchecked', old: 'unchecked' },
    sample: '',
  },
  'shift.hours': {
    type: 'shift',
    meaning: 'The scheduled length of the shift as the source formats it; it is shown as given, not recomputed from the start and end.',
    grain: 'quantity',
    lanes: ['new', 'old'],
    seen: { new: 'unchecked', old: 'unchecked' },
    sample: '16.0',
  },
  'shift.segments': {
    type: 'shift',
    meaning: 'The timed parts a shift is made of (work, meal, break), in the order the source gives them.',
    grain: 'bundle',
    lanes: ['new', 'old'],
    seen: { new: 'unchecked', old: 'unchecked' },
    sample: null,
  },
  'shift.allocation': {
    type: 'shift',
    meaning: 'The cost dimensions the shift is charged to (department, location, cost centre and similar), each with its own label and value as the source names them.',
    grain: 'bundle',
    lanes: ['new', 'old'],
    seen: { new: 'unchecked', old: 'unchecked' },
    sample: null,
  },
  'shift.mayAsk': {
    type: 'shift',
    meaning: 'Which kinds of request the worker may start on this shift, cover and swap among them.',
    grain: 'bundle',
    lanes: ['new', 'old'],
    seen: { new: 'unchecked', old: 'unchecked' },
    sample: null,
    note: 'A kind with an open request is simply absent; the sign that one is open is not kept (gap 7).',
  },
} as const satisfies Record<string, Fact>;

export type MappedId = keyof typeof mapped;

/**
 * Plumbing. A design may lean on one (to key a list, to join a request to a shift), never draw it.
 */
export const internal = {
  'request.askerId': 'Who asked. Addresses writes and decides whether a request is outgoing or incoming.',
  'request.shiftId': 'The requester\'s shift the request is about. A join key to that shift.',
  'request.reviewerId': 'The first reviewer the source names.',
  'request.assignmentId': 'The requester\'s work assignment. Addresses writes on the old lane; empty on the new one.',
  'asked.id': 'Which coworker. Addresses a reply.',
  'asked.shiftId': 'The shift the coworker would trade. A join key.',
  'note.authorId': 'Who wrote the note.',
  'eligible.id': 'Which coworker. Sent when a cover is asked for.',
  'change.progress': 'Whether a cancel or a reply finished or is still running. Today it only ever says finished.',
  'change.readAgain': 'What to read again after a write: the requests and the schedule.',
} as const;

export type InternalId = keyof typeof internal;

/** In the model, with no known source yet. Not to be shown. */
export const unmapped = {
  'eligible.shiftId': 'The shift an eligible coworker could swap in.',
  'shift.id': 'The shift\'s own id. Without it a request cannot be joined to the reader\'s own schedule (gap 14).',
  'shift.startShown': 'The start as the wall clock reads where the shift is worked.',
  'shift.endShown': 'The end as the wall clock reads where the shift is worked.',
  'shift.code': 'The raw code of the kind of shift.',
  'shift.mealOrBreak': 'Whether the shift stands for a meal or a break.',
  'shift.status': 'The shift\'s own status.',
  'shift.notes': 'Notes on the shift, the note from management among them (gap 13).',
  'shift.alerts': 'Alerts on the shift (gap 13).',
  'shift.baseAllocation': 'The shift\'s base allocations, before any override.',
  'shift.qualifications': 'What a worker must hold to work the shift (gap 13).',
} as const;

export type Seat = 'requester' | 'coworker' | 'manager';

export interface Gap {
  /** What it is, in a few words. */
  readonly name: string;
  /** What a design needs. */
  readonly need: string;
  /** What the real data says, in a line. */
  readonly real: string;
  /** What the domain does today. */
  readonly today: string;
  /** What a screen does while the gap is open. `null`: there is no honest fallback. */
  readonly fallback: string | null;
  /** The seats that cannot be shipped at all while it is open. */
  readonly blocks: readonly Seat[];
  /** Found while drawing this design; not on the domain's own list. */
  readonly found?: true;
  /**
   * Nothing new to read: the server sends it and the model holds it. Only where it comes from
   * is not written down yet, and a design may not lean on a field until it is.
   */
  readonly paper?: true;
}

export const gaps = {
  1: {
    name: 'The request\'s rules',
    need: 'The request\'s rules from the server: how many may be asked, and the length of the note.',
    real: 'Seen for swap and cover: from 1 to 50 asked; one note of 512 characters. The rules also hold a window for the reply-by and mark its field hidden: the system sets the reply-by when it processes the request, and whoever asks never does (the owner\'s ruling).',
    today: 'Not read. The existing web app shows a reply-by field and sends what is typed.',
    fallback: 'No count shown. The server refuses what it will not take.',
    blocks: [],
  },
  2: {
    name: 'The search\'s rules',
    need: 'The search\'s rules from the server: the range of dates a swap may be looked for in, and whether another supervisor\'s team may be searched.',
    real: 'Seen: about four hours ahead to 90 days for swap; one supervisor criterion, with the worker\'s own as default and a list to read, for swap and cover; five labor filters for swap that the existing web app ignores.',
    today: 'Not read. The list of supervisors is a read the domain does not have.',
    fallback: 'The worker\'s own team only, and for a swap the two weeks from tomorrow.',
    blocks: [],
  },
  3: {
    name: 'Shifts to swap for',
    need: 'The shifts a worker may swap for: whose, when, how long.',
    real: 'Seen, thinly: two full reads, four empty, one that timed out. A coworker, a start, an end, total hours. No job, no parts of the shift, no allocations.',
    today: 'No such read.',
    fallback: null,
    blocks: ['requester'],
  },
  4: {
    name: 'The old lane\'s work assignment',
    need: 'A coworker\'s work assignment, which the old lane uses to say who is asked.',
    real: 'The real cover on the old lane names coworkers by work assignment alone. The new lane sends none.',
    today: 'The cover sent on the old lane is malformed, and finding who can cover fails closed there.',
    fallback: 'On the old lane, no new swap or cover. Reading, cancelling and replying still work.',
    blocks: [],
  },
  5: {
    name: 'What a write answers',
    need: 'What a write answers: the new request\'s id, and every message, after asking, cancelling and deciding.',
    real: 'Asking returns the new id and says it is still in progress. A new swap comes back with no status and no actions, so it must be read again before it can be cancelled. Cancelling returns a message and nothing else.',
    today: 'The id is lost and only the first failure message is kept.',
    fallback: 'After a write, read the requests again and show what comes back.',
    blocks: [],
  },
  6: {
    name: 'The team\'s requests',
    need: 'The requests a manager has to decide.',
    real: 'Never captured. The existing web app lists them from the manager\'s schedule tasks.',
    today: 'The read returns the manager\'s own requests, not the team\'s.',
    fallback: null,
    blocks: ['manager'],
  },
  7: {
    name: 'A shift\'s open request',
    need: 'That a shift already has an open request of a kind.',
    real: 'Seen on three of three shifts: the action that would start a request gives way to one that reads the open one.',
    today: 'The kind is simply missing from what the shift allows. Why is not kept.',
    fallback: 'The shift offers nothing for that kind. The request is found from the list of requests.',
    blocks: [],
  },
  8: {
    name: 'The lane',
    need: 'Which lane a worker is on.',
    real: 'Decided by the operations the worker holds. No worker with only some of them has been seen.',
    today: 'The new lane only when all four of its operations are held, else the old lane on the same terms, else nothing.',
    fallback: 'Kept as it is: all four or nothing.',
    blocks: [],
  },
  9: {
    name: 'The shifts\' times on a request',
    need: 'When the shifts on a request are: the requester\'s, and for a swap the coworker\'s.',
    real: 'A request on the new lane carries each shift\'s id and a link, and no times. One on the old lane carries start, end and total.',
    today: 'Empty on the new lane.',
    fallback: null,
    blocks: ['coworker', 'manager'],
  },
  10: {
    name: 'Why the server refused',
    need: 'Why the server refused an approval: each reason, how grave, and whose it is. A coworker\'s Accept that fails gives one message, and that is enough.',
    real: 'Never captured. Read from the existing web app.',
    today: 'The first message only.',
    fallback: 'One line with the first reason. Nothing can be approved over a warning.',
    blocks: [],
  },
  11: {
    name: 'Approving over a warning',
    need: 'A manager\'s approval over warnings.',
    real: 'Never captured. The existing web app sends the approval again with the warnings it accepts.',
    today: 'No way to send it.',
    fallback: 'A warning stops an approval as an error does. The manager can only reject, or decide elsewhere.',
    blocks: [],
  },
  12: {
    name: 'Closed requests',
    need: 'Closed requests and what became of them.',
    real: 'Only the list of statuses has been seen. The existing web app hides history on a small screen. Not every system of record gives a receipt when the system cancels a request itself: it may simply disappear, and no screen can change that.',
    today: 'Nothing. A closed request leaves the list without a word.',
    fallback: 'The schedule itself is the answer: the shift changed hands, or it did not. The app announces nothing it cannot read. A request can also be withdrawn on another device, or cancelled by a manager at the asker\'s word.',
    blocks: [],
  },
  13: {
    name: 'A shift\'s note and alerts',
    need: 'A shift\'s note from management, what it asks of a worker, and its alerts.',
    real: 'The schedule read is said to carry them. Not checked again here.',
    today: 'In the model, with no known source.',
    fallback: 'A shift is drawn without them.',
    blocks: [],
  },
  14: {
    name: 'A shift\'s own id',
    need: 'A shift\'s own id, to join a request to the reader\'s schedule.',
    real: 'The server sends a shift\'s id on the shift and on every request: the shift asked about, and each coworker\'s for a swap. On three real shifts with an open request the two matched.',
    today: 'The model holds the id on both sides. On the request it is plumbing a design may join by. On the shift its source is not written down in the catalog yet, and a field like that may not be leaned on.',
    fallback: 'The reader\'s own shift on a request waits on gap 9 like anyone else\'s.',
    blocks: [],
    found: true,
    paper: true,
  },
} as const satisfies Record<number, Gap>;

export type GapId = keyof typeof gaps;

/**
 * Where what a screen draws comes from. One of:
 * - a mapped fact's id;
 * - `derived`: worked out from mapped facts, with a word on how;
 * - `gap`: it waits on a gap. The screen's own fallback is what is drawn while the gap is open;
 * - `none`: nothing from the domain (words of ours, the state of the screen, the device), with why.
 */
export type Bind =
  | MappedId
  | { readonly derived: readonly MappedId[]; readonly how: string }
  | { readonly gap: GapId; readonly how?: string }
  | { readonly none: string };

/** How a binding stands: what the inspector colours it by. */
export type Standing = 'mapped' | 'derived' | 'gap' | 'none';

export const standingOf = (bind: Bind): Standing =>
  typeof bind === 'string' ? 'mapped' : 'derived' in bind ? 'derived' : 'gap' in bind ? 'gap' : 'none';

/** A displayed clock is formatted from the deadline in the request model.
 * The formatted representation has no separate service observation. */
export const transformations: Partial<Record<MappedId, { inputs: MappedId[]; how: string }>> = {
  'request.replyByShown': { inputs: ['request.replyBy'], how: 'Format the deadline in the source wall clock.' },
};

export function factsOf(bind: Bind): readonly MappedId[] {
  const found = new Set<MappedId>();
  function visit(id: MappedId) {
    if (found.has(id)) return;
    found.add(id);
    transformations[id]?.inputs.forEach(visit);
  }
  if (typeof bind === 'string') visit(bind);
  else if ('derived' in bind) bind.derived.forEach(visit);
  return [...found];
}
