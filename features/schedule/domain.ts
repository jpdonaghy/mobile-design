// Adapt the same sanitized evidence and simulation the design bench uses.
// No feature-specific drawing, widget, or example data is imported by the editor.
import { coverFlow } from './cover-flow.ts';
import { mapped, factsOf, transformations, type MappedId, type Fact } from './requests/catalog.ts';
import { rules, type Kind } from './requests/rules.ts';
import { decisions } from './requests/decisions.ts';
import {
  answer,
  ask,
  builtToday,
  DRAFTS,
  envAsDesigned,
  people,
  partyOf,
  replyBlock,
  shiftKnown,
  start,
  worldAt,
} from './requests/model.ts';
import { revision, type Domain, type Source } from '../../site/lib/playground/provenance.ts';

const deadline = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const sources: Record<string, Source> = {};
for (const id of Object.keys(mapped) as MappedId[]) {
  const fact: Fact = mapped[id];
  if (['id', 'bundle', 'flag'].includes(fact.grain)) continue;
  const ids = factsOf(id);
  const { meaning, grain, note, seen } = fact;
  sources[id] = {
    meaning,
    grain,
    note,
    seen,
    inputs: ids.slice(1),
    how: transformations[id]?.how,
    revision: revision(ids.map((k) => [k, mapped[k], transformations[k]])),
  };
}
// Synthetic shift records keep the local date and hour in separate columns.
sources['shift.dayShown'] = {
  meaning: 'The calendar date of the offered shift in local time.',
  grain: 'label',
  seen: {},
  inputs: ['shift.start'],
  how: 'Show the local date of the shift start.',
  revision: revision([mapped['shift.start'], 'local-date']),
};
const operations: Domain['operations'] = {};
for (const verb of ['Accept', 'Decline'] as const) {
  const flag = ('request.may' + verb) as 'request.mayAccept' | 'request.mayDecline';
  const evidence = mapped[flag];
  sources[flag] = { ...evidence, revision: revision(evidence) };
  const gates = [rules['may.answer'], rules['request.offers.answer']];
  const facts = verb === 'Accept' ? [flag, 'shift.start', 'shift.end'] : [flag];
  const decision = decisions.find((d) => d.id === 'D2')!;
  const timeRange = verb === 'Accept' ? { start: 'shift.start', end: 'shift.end' } : undefined;
  operations['request.' + verb.toLowerCase()] = {
    name: verb,
    facts: [...facts, 'asked.replyNote'],
    answers: ['asked.replyNote'],
    required: facts.slice(1),
    timeRange,
    rules: [
      'may.answer · ' + gates[0]!.says,
      'request.offers.answer · ' + gates[1]!.says,
      ...(verb === 'Accept'
        ? ['Design safeguard · The recipient must be able to read the shift times.']
        : []),
      'D2 · The first acceptance wins. A manager decides next.',
    ],
    revision: revision([
      [...facts, 'asked.replyNote'].map((id) => sources[id]!.revision),
      gates,
      decision,
      verb,
      ...(timeRange ? [timeRange] : []),
    ]),
  };
}
export const domain: Domain = {
  name: 'Schedule',
  journey: coverFlow(sources, operations),
  sources,
  operations,
  options: [
    { key: 'kind', label: 'Request', values: { cover: 'Cover', swap: 'Swap' } },
    { key: 'lane', label: 'Service', values: { new: 'New service', old: 'Old service' } },
    { key: 'reply', label: 'Permission', values: { on: 'Can reply', off: 'Read only' } },
    { key: 'offer', label: 'Invitation', values: { open: 'Open offer', taken: 'Already taken' } },
  ],
  participants: (['sam', 'priya'] as const).map((id) => ({ id, name: people[id].first })),
  prepare(context, subject) {
    const kind: Kind = context.kind === 'swap' ? 'swap' : 'cover';
    const env = envAsDesigned();
    if (context.mode === 'today') env.built = builtToday();
    env.lane = context.lane === 'old' ? 'old' : 'new';
    env.may.answer = context.reply !== 'off';
    const attempt = ask(start(env), DRAFTS[kind]);
    let world = worldAt(context.offer === 'taken' ? 'taken' : 'asked', kind, env);
    // Prepared invitations use the selected, durable record as their identity.
    // The bench supplies the starting offer and parties, never a write target.
    const initial = world.request!;
    if (subject.key)
      world = {
        ...world,
        assignment: { shift: subject.key + '/shift', owner: initial.by },
        request: {
          ...initial,
          id: subject.key,
          shift: subject.key + '/shift',
          note: subject.values['request.askerNote'] ?? null,
        },
      };
    return (participant) => {
      if (participant !== 'sam' && participant !== 'priya') throw Error('Unknown recipient.');
      const name = people[participant].first;
      const request = world.request!;
      const reply = partyOf(request, participant);
      const status =
        reply?.reply === 'accepted'
          ? 'Accepted · Waiting for manager approval'
          : reply?.reply === 'declined'
            ? 'Declined · Your schedule stays the same'
            : reply?.ceased
              ? 'This invitation is no longer open.'
              : '';
      const via = shiftKnown(world, request, request.shift, participant);
      const accept = replyBlock(world, participant, true),
        decline = replyBlock(world, participant, false);
      const missing: Record<string, string> = {};
      if (!via)
        for (const key of Object.keys(sources))
          if (key.startsWith('shift.')) missing[key] = 'Gap 9 · ' + name + ' cannot read the linked shift.';
      return {
        status,
        start: attempt.ok ? null : 'error' in attempt ? attempt.error : 'Could not send the request.',
        actor: name + ' · Incoming ' + kind,
        service: env.lane,
        path:
          via === 'carried'
            ? 'Times travel with the request.'
            : via
              ? name + ' follows the shift link.'
              : missing['shift.start']!,
        conflict:
          !via && accept && !decline
            ? 'FR-SWAP-40 pairs both replies. The current design still offers Decline alone. Owner decision pending.'
            : '',
        blocked: { 'request.accept': accept, 'request.decline': decline },
        missing,
        display(id, sample) {
          if (id === 'request.kind') return kind === 'swap' ? 'Shift swap' : 'Shift cover';
          if (id === 'request.replyByShown') {
            // This fictional column carries local wall time without an offset.
            // Keep the displayed clock independent of the reviewer's time zone.
            if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(sample)) return 'Deadline unavailable';
            const date = new Date(sample + ':00Z');
            if (!Number.isFinite(date.valueOf()) || !date.toISOString().startsWith(sample))
              return 'Deadline unavailable';
            return deadline.format(date);
          }
          return sample;
        },
        apply(id, { answers }) {
          if (!['request.accept', 'request.decline'].includes(id))
            return { ok: false, message: 'Unknown operation.' };
          if (world.request !== request)
            return { ok: false, message: 'The request changed. Review it again.' };
          const result = answer(
            world,
            participant,
            id === 'request.accept',
            answers['asked.replyNote'] ?? '',
            request.id,
          );
          if (!result.ok)
            return {
              ok: false,
              message: 'error' in result ? result.error : 'The request changed. Review it again.',
            };
          world = result.world;
          return {
            ok: true,
            message:
              world.request?.stage === 'onManager'
                ? 'Accepted · Waiting for manager approval'
                : 'Declined · Your schedule stays the same',
          };
        },
      };
    };
  },
};
