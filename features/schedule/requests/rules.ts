/**
 * What decides the experience before any screen is drawn: who may do what, what the server
 * offers on a shift and on a request, and the limits it sets. A screen names the rules that let
 * each control show (`gate`), and the bench lets every one of them be turned.
 *
 * Three layers, and all three must agree before a control shows:
 * 1. Permission: what the worker's role may do at all.
 * 2. The shift: what the server offers on this one shift.
 * 3. The request: what the server offers on this one request, to this reader.
 *
 * The limits come from the server too. Each says what real data showed, what the existing web
 * app falls back to without it, and which gap stands between it and the domain today.
 */
import type { GapId, MappedId } from './catalog.ts';

export type Kind = 'swap' | 'cover';

export interface Rule {
  readonly layer: 'permission' | 'shift' | 'request' | 'limit' | 'lane';
  /** A few words for it, as a callout beside a screen writes it. */
  readonly name: string;
  readonly says: string;
  /** What a real capture showed, or that none did. */
  readonly real: string;
  /** What shows when the rule is not met. */
  readonly without: string;
  /** The mapped fact that carries the rule to a screen, where there is one. */
  readonly fact?: MappedId;
  /** The gap that keeps it from the domain today. */
  readonly gap?: GapId;
}

export const rules = {
  // ------------------------------------------------------------------ permission
  'may.read': {
    name: 'See requests',
    layer: 'permission',
    says: 'The role may see its own requests and those asked of it.',
    real: 'Held by the one worker captured.',
    without: 'No list of requests, and nothing else of this feature.',
  },
  'may.ask.swap': {
    name: 'Ask for a swap',
    layer: 'permission',
    says: 'The role may ask for a swap.',
    real: 'Held by the one worker captured.',
    without: 'No way to start a swap.',
  },
  'may.ask.cover': {
    name: 'Ask for cover',
    layer: 'permission',
    says: 'The role may ask for cover.',
    real: 'Held by the one worker captured.',
    without: 'No way to start a cover.',
  },
  'may.cancel': {
    name: 'Withdraw a request',
    layer: 'permission',
    says: 'The role may withdraw its own request.',
    real: 'Held by the one worker captured.',
    without: 'No Cancel, whatever the request offers.',
  },
  'may.answer': {
    name: 'Answer a coworker',
    layer: 'permission',
    says: 'The role may accept or decline what a coworker asks. It is the same operation a manager decides with, held as an employee.',
    real: 'No reply was ever captured.',
    without: 'An incoming request can be read and not answered.',
  },
  'may.see.team': {
    name: 'See the team\'s requests',
    layer: 'permission',
    says: 'A manager may see the team\'s requests that wait for a decision.',
    real: 'No manager was ever captured.',
    without: 'No way in to the team\'s requests.',
    gap: 6,
  },
  'may.decide': {
    name: 'Approve or reject',
    layer: 'permission',
    says: 'A manager may approve or reject.',
    real: 'No manager was ever captured.',
    without: 'A request can be read and not decided.',
  },
  'may.see.history': {
    name: 'See closed requests',
    layer: 'permission',
    says: 'The role may read closed requests.',
    real: 'Only the list of statuses has been seen.',
    without: 'No closed requests anywhere.',
    gap: 12,
  },
  // ------------------------------------------------------------------ the shift
  'shift.offers.swap': {
    name: 'A swap, on this shift',
    layer: 'shift',
    says: 'The server offers a swap on this shift. The date, a lock and the kind of shift are all the server\'s to weigh; the app checks none of them.',
    real: 'Seen.',
    without: 'No swap offered on the shift.',
    fact: 'shift.mayAsk',
  },
  'shift.offers.cover': {
    name: 'Cover, on this shift',
    layer: 'shift',
    says: 'The server offers cover on this shift.',
    real: 'Seen.',
    without: 'No cover offered on the shift.',
    fact: 'shift.mayAsk',
  },
  'shift.has.request': {
    name: 'One open request a shift',
    layer: 'shift',
    says: 'The shift already has an open request of a kind. No second one can be started.',
    real: 'Seen on three of three shifts.',
    without: 'The shift looks like any other, and the kind is not offered.',
    gap: 7,
  },
  // ------------------------------------------------------------------ the request
  'request.offers.cancel': {
    name: 'Cancel, on this request',
    layer: 'request',
    says: 'The server offers Cancel on this request. It offers it only to the one who asked, while the request is open.',
    real: 'Seen on every open request read. Missing on a swap just sent, until it is read again.',
    without: 'No Cancel.',
    fact: 'request.mayCancel',
  },
  'request.offers.answer': {
    name: 'A reply, on this request',
    layer: 'request',
    says: 'The server offers a reply on this request. Accept and Decline are one action: both show or neither.',
    real: 'Never seen: no incoming request was captured.',
    without: 'Neither Accept nor Decline.',
    fact: 'request.mayAccept',
  },
  'request.offers.decision': {
    name: 'A decision, on this request',
    layer: 'request',
    says: 'The server offers a decision on this request to a manager.',
    real: 'Never seen: no manager was captured.',
    without: 'Neither Approve nor Reject.',
    fact: 'request.mayDecide',
  },
  // ------------------------------------------------------------------ limits
  'limit.asked': {
    name: 'Most asked at once',
    layer: 'limit',
    says: 'How many coworkers, or shifts, one request may ask.',
    real: 'From 1 to 50, for swap and for cover.',
    without: 'The existing web app assumes 1 and checks only on sending.',
    gap: 1,
  },
  'limit.reply-by': {
    name: 'Reply-by',
    layer: 'limit',
    says: 'When a request must be answered and approved by. The system sets it when it processes the request, from the employer\'s configuration and in some places from regulation. Whoever asks never sets it, and it cannot be read before the request is sent. The app reads it from the request.',
    real: 'The real rules mark the field hidden. A request carries its reply-by as a date and time.',
    without: 'The existing web app shows a field for it and sends what is typed.',
    gap: 1,
  },
  'limit.note': {
    name: 'Note length',
    layer: 'limit',
    says: 'One note with a request, and how long it may be.',
    real: 'One note, 512 characters, optional.',
    without: 'The existing web app sets no limit and lets the server refuse.',
    gap: 1,
  },
  'limit.search.dates': {
    name: 'Dates to search',
    layer: 'limit',
    says: 'The range of dates a swap may be looked for in.',
    real: 'From about four hours ahead to 90 days ahead.',
    without: 'The existing web app assumes tomorrow to two weeks out.',
    gap: 2,
  },
  'limit.search.team': {
    name: 'Search another team',
    layer: 'limit',
    says: 'Whether another supervisor\'s team may be searched, and whose is the default.',
    real: 'Offered for swap and for cover, with the worker\'s own supervisor as default.',
    without: 'The worker\'s own team only.',
    gap: 2,
  },
  // ------------------------------------------------------------------ lane
  lane: {
    name: 'Generation of the service',
    layer: 'lane',
    says: 'Which of the two generations of the service a worker is on. It is decided by the operations the worker holds.',
    real: 'One worker on the new lane and one on the old were captured.',
    without: 'On the old lane a request carries its shifts\' times, and no new swap or cover can be sent (gap 4).',
    gap: 8,
  },
} as const satisfies Record<string, Rule>;

export type RuleId = keyof typeof rules;

/** What the server said when it was asked for its limits. */
export const REAL = {
  asked: { min: 1, max: 50 },
  note: 512,
  /** Days ahead a swap may be looked for. */
  searchDays: 90,
  /** A request this near its end is flagged to a manager. From the existing web app. */
  soonHours: 72,
} as const;

/**
 * The two families a gate belongs to. `role`: what the worker's role may do, which is
 * authorization. `config`: what the server offers on a record and the limits it sets, which is
 * the service's own setup and differs from one employer to the next.
 */
export type Family = 'role' | 'config';

export const familyOf = (rule: RuleId): Family => (rules[rule].layer === 'permission' ? 'role' : 'config');
