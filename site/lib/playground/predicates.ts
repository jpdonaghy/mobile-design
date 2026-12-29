import { operators } from './catalog.ts';
import { cellIssue, type Field } from './model.ts';
export { operators };

const text = (value: unknown) => String(value ?? '').trim();
export const alternatives = (value: unknown) => text(value).split('|').map(s => s.trim());
export const predicates = [['where', 'operator', 'matches'], ['andWhere', 'andOperator', 'andMatches']] as const;
export function comparisons(field?: Field): Record<string,string> {
  return field && !field.timeRange && ['number', 'date', 'time'].includes(field.type)
    ? operators : { is: 'Is', not: 'Is not' };
}
export const opposite = (operator: unknown) =>
  ({ is: 'not', not: 'is', gt: 'lte', lte: 'gt', lt: 'gte', gte: 'lt' } as Record<string,string>)[String(operator ?? 'is')] ?? '';
export function conditionLabel(operator: unknown, value: unknown) {
  const label = operators[String(operator ?? 'is')]?.toLowerCase() ?? 'unknown comparison';
  return label + ' ' + alternatives(value).map(v => v || 'empty').join(' or ');
}

// An empty value can be matched explicitly by an equality filter. Never
// silently coerce missing input to zero or send it down a negative branch.
const decimal = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
export function conditionError(field: Field, operator: unknown, value: unknown) {
  const op = String(operator ?? 'is');
  if (!Object.hasOwn(comparisons(field), op)) return 'Choose a comparison available for ' + field.name + '.';
  const choices = alternatives(value);
  if (!['is', 'not'].includes(op) && (choices.length !== 1 || !choices[0]))
    return 'Compare ' + field.name + ' with one value.';
  for (const v of choices) {
    if (field.type === 'number' && v && !decimal.test(v))
      return 'Enter a number for ' + field.name + '. Choose the comparison separately.';
    const invalid = cellIssue(field, v);
    if (invalid) return 'Use ' + invalid + ' for ' + field.name + '.';
  }
}

// Stored dates and times are fixed-width local values. Compare them without
// time zones. Keep legacy exact matches (including text with leading zeros).
function compare(a: string, b: string): number {
  if (decimal.test(a) && decimal.test(b) && Number.isFinite(+a) && Number.isFinite(+b)) return +a - +b;
  for (const type of ['date', 'time'] as const) {
    const field = { type, id: '', name: '' };
    if (a && b && !cellIssue(field, a) && !cellIssue(field, b)) return a < b ? -1 : a > b ? 1 : 0;
  }
  return NaN;
}
export function testCondition(raw: unknown, operator: unknown, value: unknown): boolean {
  const actual = text(raw);
  if (!operator || operator === 'is') return alternatives(value).includes(actual);
  if (!actual) return false;
  if (operator === 'not') return !alternatives(value).includes(actual);
  const diff = compare(actual, text(value));
  switch (operator) {
    case 'gt': return diff > 0;
    case 'gte': return diff >= 0;
    case 'lt': return diff < 0;
    case 'lte': return diff <= 0;
    default: return false;
  }
}

// An exact set can be tested directly. For two ordered bounds, intersect
// the lower and upper limits and preserve strict endpoints.
export function disjoint(opA: unknown, a: unknown, opB: unknown, b: unknown): boolean {
  if (!opA || opA === 'is') return !alternatives(a).some(v => testCondition(v, opB, b));
  if (!opB || opB === 'is') return !alternatives(b).some(v => testCondition(v, opA, a));
  if (opA === 'not' || opB === 'not') return false;
  if (String(opA).startsWith('l') && String(opB).startsWith('g')) return disjoint(opB, b, opA, a);
  if (!String(opA).startsWith('g') || !String(opB).startsWith('l')) return false;
  const diff = compare(text(a), text(b));
  return diff > 0 || (diff === 0 && (opA === 'gt' || opB === 'lt'));
}
