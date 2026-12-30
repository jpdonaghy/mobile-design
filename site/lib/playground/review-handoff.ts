// Interpret the reviewed rule inside the retained player. The host presents
// these descriptions without loading the latest design or provider.
import { conditionLabel, testCondition } from './predicates.ts';
import { effectiveTables } from './calculations.ts';
import { dataRules } from './data-rules.ts';
import { conditionValues } from './checks.ts';
import type { decision } from './decision.ts';
import type { Design } from './model.ts';
import type { Domain } from './provenance.ts';
import type { CapturedVisit } from './record-review.ts';
import type { FixedReview } from './review-contract.ts';

type Choice = ReturnType<typeof decision>;
export type RuleGuide = {
  when: string[];
  effect: string;
  exercise: string;
  questions: string[];
  conditions: Record<string, string>;
};

export function ruleGuide({ action, result, point }: Choice, design: Design, domain?: Domain): RuleGuide {
  const when: string[] = [];
  const conditions: Record<string, string> = {};
  if (action.operation) {
    const op = domain?.operations[String(action.operation)];
    const questions = ['Confirm how the service authorises “' + result + '” and reports a refusal.'];
    if (!op || op.revision !== action.reviewed) questions.push('Review the operation binding and its version.');
    if (op) {
      when.push(...op.rules);
      for (const fact of op.facts) {
        const source = domain?.sources[fact];
        if (!source || !Object.keys(source.seen).length)
          questions.push('Verify availability of ' + (source?.meaning || fact) + '.');
      }
    }
    for (const option of domain?.options ?? []) {
      const key = point.conditions?.[option.key] ?? option.legacyDefault;
      if (key) conditions[option.label] = option.values[key] ?? key;
    }
    return {
      when, effect: result + ' · ' + String(action.operation), conditions, questions,
      exercise: 'Run “' + action.label + '” and complete any confirmation. Check the simulated response and the next available actions.',
    };
  }

  const table = design.tables.find(t => t.id === action.source);
  const field = (id: unknown) => table?.fields.find(f => f.id === id)?.name ?? String(id);
  const actor = design.roles?.find(r => r.id === action.availableTo);
  if (actor) when.push('Only ' + actor.name);
  const choices = (v: unknown) => conditionValues(v).map(choice => choice || 'Empty').join(' or ');
  if (action.where) when.push(field(action.where) + ' ' + conditionLabel(action.operator, action.matches));
  if (action.andWhere) when.push(field(action.andWhere) + ' ' + conditionLabel(action.andOperator, action.andMatches));
  when.push(...dataRules(effectiveTables(design), action));
  if (action.limitField) when.push(field(action.limitField) + ' at most ' + action.ceiling);
  if (action.checkOverlap) when.push('No overlap with ' + choices(action.reserved) +
    ' on ' + field(action.dayField) + ' from ' + field(action.startField) + ' to ' + field(action.endField) +
    (action.overlapGroup ? ' for the same ' + field(action.overlapGroup) : ''));
  if (action.confirm) when.push('Confirm “' + action.confirm + '”');
  if (action.reasonLabel) when.push('Require “' + action.reasonLabel + '”');
  if (action.historyTable) when.push('Add a decision to ' + design.tables.find(t => t.id === action.historyTable)?.name);
  if (action.historyActor) when.push('Record the reviewer role');
  if (action.reviewQueue) when.push('Send to the next approval queue');
  conditions['Response'] = ({ instant: 'Immediate', slow: 'Delay', fail: 'Fail once', offline: 'Offline once' } as Record<string,string>)[String(action.response)] ?? 'Immediate';
  conditions['Undo'] = action.undoable ? 'Available' : 'Unavailable';
  conditions['After success'] = action.closeAfter ? 'Return to caller' : 'Stay here';
  const change = field(action.property) + ' → ' + result;
  // Only a condition on the field written can exclude the same row by
  // changing it. Other conditions were already true at the reviewed start.
  const excludes = (action.where === action.property && !testCondition(result, action.operator, action.matches)) ||
    (action.andWhere === action.property && !testCondition(result, action.andOperator, action.andMatches));
  const retry = ['offline', 'fail'].includes(String(action.response));
  const exercise = [
    'Run “' + action.label + '”.',
    action.reasonLabel && 'A blank answer must keep the record unchanged. Enter a reason to proceed.',
    action.historyTable && 'Verify that the decision adds one entry for this record only.',
    retry && 'If the update fails, verify the record stayed unchanged and retry.',
    'Check ' + change + '.',
    excludes && 'Check that the same record cannot run “' + action.label + '” again in this state.',
  ].filter(Boolean).join(' ');
  return {
    when, effect: change, exercise, conditions,
    questions: [
      'Who can change ' + (table?.name ?? 'these records') + ' and which service enforces ' + change + '?',
      'What happens if someone changes this record before “' + action.label + '” reaches the service?',
    ],
  };
}

// Record the current overlay and offered callbacks only. A closed form,
// a different person or a stale notification cannot prove a repeat was blocked.
export function observeRecord(visit: CapturedVisit, choice: Choice, row: string, offered: boolean) {
  const { action, point } = choice;
  if (visit.error || visit.actor !== (point.start.person ?? '') || visit.page !== point.start.page ||
      (point.start.record && point.start.record.row !== visit.row)) return '';
  const value = visit.changes.find(c => c.row === row && c.table === action.source)?.cells?.[String(action.property)];
  if (visit.attempts.some(a => a.action === action.id && a.row === row && a.retry))
    return 'Update failed. Retry is available.';
  if (value !== choice.result) return '';
  return 'Record now shows ' + value + '. “' + action.label + '” ' +
    (offered ? 'is still available for this record.' : 'is unavailable for this record.');
}

export function disposition(review: Pick<FixedReview, 'feedback'>) {
  const approved = review.feedback.filter(f => f.kind === 'approve');
  if (approved.length === 1) return { decision: approved[0]!, label: 'Approved action' };
  return { label: approved.length ? 'Both actions approved separately. No single revision chosen.' :
    'No action approved for this comparison.' };
}

// A policy can change even when both revisions write the same result.
// Keep starting conditions separate from the rule the designer authored.
export function differences(a: RuleGuide, b: RuleGuide) {
  const rows: [string, string, string][] = [];
  if (a.effect !== b.effect) rows.push(['Result', a.effect, b.effect]);
  const unique = (first: RuleGuide, second: RuleGuide) => first.when.filter(text => !second.when.includes(text));
  const left = unique(a, b), right = unique(b, a);
  if (left.length || right.length) rows.push(['Different requirements',
    left.join(' · ') || 'No extra requirement', right.join(' · ') || 'No extra requirement']);
  for (const key of new Set([...Object.keys(a.conditions), ...Object.keys(b.conditions)])) {
    if (a.conditions[key] !== b.conditions[key])
      rows.push([key, a.conditions[key] ?? 'No setting', b.conditions[key] ?? 'No setting']);
  }
  return rows;
}
