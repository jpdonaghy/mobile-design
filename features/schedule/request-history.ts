// The service owns receipts. A design can show the reader's history only
// when the service supplies it, including after the request leaves the inbox.
import { revision, type Context, type Source } from '../../site/lib/playground/provenance.ts';
import { gaps, mapped } from './requests/catalog.ts';
import { rules } from './requests/rules.ts';
import {
  directionOf,
  moment,
  news,
  partyOf,
  people,
  seenBy,
  shiftById,
  shiftKnown,
  shiftLine,
  type Party,
  type PersonId,
  type Request,
  type World,
} from './requests/model.ts';

export function hasReceipt(world: World, request: Request) {
  const { env } = world;
  return (
    request.status !== 'pending' &&
    env.may.read &&
    env.may.seeHistory &&
    env.built[12] &&
    (request.ended !== 'unfilled' || env.server.receipt === 'tells')
  );
}

// Approval copy names both shifts. A receipt is not a substitute for
// permission to read those dates, on either the timeline or the detail.
export function receiptNews(world: World, request: Request, reader: PersonId) {
  const result = news(request, reader);
  if (request.status !== 'approved') return result;
  const exchange = request.parties.find((p) => p.reply === 'accepted')?.shift;
  return shiftKnown(world, request, request.shift, reader) &&
    (!exchange || shiftKnown(world, request, exchange, reader))
    ? result
    : { ...result, sub: 'Your schedule has changed.' };
}

export function requestHeading(request: Request, reader: PersonId) {
  const kind = request.kind === 'swap' ? 'Swap' : 'Cover';
  const winner = request.parties.find((p) => p.reply === 'accepted');
  const names =
    reader !== request.by
      ? people[request.by].name
      : winner
        ? people[winner.who].name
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
              ' more';
  return kind + ' · ' + names;
}

export function registerHistory(sources: Record<string, Source>) {
  const requirement = [gaps[12], rules['may.read'], rules['may.see.history'], mapped['request.id']];
  function field(id: string, meaning: string, inputs: string[], how: string, grain = 'label') {
    const source = {
      meaning,
      inputs,
      how,
      grain,
      collection: id.startsWith('history.') ? 'history.key' : 'event.key',
      seen: {},
      note: 'Simulated closed requests. History permission and a receipt are required (gap 12).',
    };
    sources[id] = {
      ...source,
      revision: revision([source, requirement, inputs.map((k) => sources[k]!.revision)]),
    };
  }
  field(
    'history.key',
    'Receipt identity.',
    ['request.status'],
    'Join by the original request ID, even when the same shift was offered again.',
    'id',
  );
  field(
    'history.order',
    'Order received.',
    ['history.key'],
    'Count receipts as they arrive. No closing time has been supplied.',
    'quantity',
  );
  field(
    'history.group',
    'Closed requests.',
    ['request.status'],
    'Include only readable receipts in the Closed group.',
  );
  field(
    'history.result',
    'Status of a past request for this reader.',
    ['request.direction', 'request.status', 'asked.reply'],
    'After a decline or withdrawal, show only the reader’s own result.',
  );
  field(
    'history.decision',
    'Manager’s decision note.',
    ['note.text', 'note.authorRole', 'request.direction'],
    'Show only to the requester.',
  );
  field(
    'event.key',
    'Identity of one response.',
    ['history.key'],
    'Combine the request and coworker identities.',
    'id',
  );
  field(
    'event.parent',
    'Request containing this response.',
    ['history.key'],
    'Join each response to its own receipt.',
    'id',
  );
  field(
    'event.label',
    'Response at the time the request closed.',
    ['asked.reply', 'request.direction'],
    'Show all replies to the requester and only the reader’s own reply to a coworker.',
  );
  field(
    'event.when',
    'Date and time of the response.',
    ['asked.repliedAt'],
    'Format a recorded response time in local time. Leave it blank if unknown.',
  );
}

function response(party: Party, request: Request, reader: PersonId) {
  if (party.ceased)
    return reader !== request.by || request.parties.some((p) => p.reply === 'accepted')
      ? 'Not needed'
      : 'No longer eligible';
  if (party.reply === 'accepted') return 'Accepted';
  if (party.reply === 'declined') return 'Declined';
  return 'No reply yet';
}

// Keep undated invitations after the timed replies. A withdrawn invitation
// is a status supplied by the service, not a response with an inferred time.
function replyTime({ at }: Party) {
  return at ? (at.day * 24 + at.hour) * 60 + at.minute : Number.MAX_SAFE_INTEGER;
}

export function historyRows(world: World, reader: PersonId): Record<string, Context[]> {
  const history: Context[] = [];
  const events: Context[] = [];
  // Append only. A second closure must not replace a row under an open sheet.
  // The list can sort newest first independently of the stable row order.
  for (const request of [...world.closed].reverse()) {
    const direction = directionOf(request, reader);
    if (!direction || !hasReceipt(world, request)) continue;
    const asker = direction === 'outgoing';
    const party = partyOf(request, reader);
    const kind = request.kind === 'swap' ? 'Swap' : 'Cover';
    const shift = shiftById(request.shift);
    const known = shift && shiftKnown(world, request, request.shift, reader);
    const ownReply = party?.ceased || party?.reply === 'declined';
    const result = ownReply
      ? { title: party.ceased ? 'No longer needed' : 'You declined', sub: 'Nothing changes for you.' }
      : receiptNews(world, request, reader);
    const status = ownReply
      ? response(party, request, reader)
      : request.ended === 'lapsed'
        ? 'Ran out of time'
        : request.status[0]!.toUpperCase() + request.status.slice(1);
    const approved = !ownReply && request.status === 'approved';
    history.push({
      'history.key': request.id,
      'history.order': String(history.length + 1),
      'history.group': 'Closed',
      'history.result': status,
      'history.decision': asker ? (request.decided ?? '') : '',
      'request.direction': direction,
      'request.heading': requestHeading(request, reader),
      'request.title': kind + ' request',
      'request.caption': known ? shiftLine(shift) : '',
      'request.shiftDate': known ? new Date(Date.UTC(2026, 11, shift.day)).toISOString().slice(0, 10) : '',
      'request.feedbackTitle': result.title,
      'request.feedbackTone': approved ? 'success' : 'neutral',
      'request.message': result.sub,
      'request.askerName': people[request.by].name,
      'request.invitation':
        request.kind === 'swap' ? 'asks to swap shifts with you' : 'asks you to cover a shift',
      'request.askerNote': request.note ?? '',
    });
    const replies = [...seenBy(request, reader)].sort((a, b) => replyTime(a) - replyTime(b));
    for (const reply of replies) {
      const back = reply.shift && shiftById(reply.shift);
      events.push({
        'event.key': request.id + '-' + reply.who,
        'event.parent': request.id,
        'event.label': response(reply, request, reader),
        'event.when': reply.at ? moment(reply.at) : '',
        'asked.name': people[reply.who].name,
        'asked.replyNote': reply.note ?? '',
        'request.repliesFor': back
          ? shiftKnown(world, request, back.id, reader)
            ? shiftLine(back)
            : 'Their shift cannot be shown yet'
          : '',
      });
    }
  }
  return { 'history.key': history, 'event.key': events };
}
