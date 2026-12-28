import { components, type Property } from './catalog.ts';
import type { Design, Entry } from './model.ts';

// The catalog remains authoritative. An unfamiliar layer is still searchable
// and a new property stays in the inspector without a second registration.
function category(type: string) {
  switch (type) {
    case 'card':
    case 'layout':
    case 'section-header':
    case 'section-container':
    case 'instance':
    case 'argument':
    case 'panel':
    case 'panel-title':
      return 'Structure';
    case 'collection':
    case 'filters':
    case 'rollup':
    case 'record-action':
    case 'activity-list':
    case 'activity-row':
    case 'timeline':
    case 'timeline-entry':
    case 'event-list':
    case 'event-step':
    case 'week-strip':
    case 'milestones':
    case 'milestone':
    case 'list-row':
    case 'date-list':
    case 'range-nav':
      return 'Lists & data';
    case 'action-row':
    case 'button':
    case 'fab':
    case 'action-stack':
    case 'action-state':
    case 'transition':
    case 'slide-confirm':
    case 'close-action':
    case 'sheet-actions':
    case 'top-nav':
    case 'nav-pill':
    case 'quick-links':
    case 'quick-link':
    case 'pane-nav':
      return 'Actions & navigation';
    case 'question':
    case 'field':
    case 'switch':
    case 'segments':
    case 'binary-choice':
    case 'range-picker':
    case 'sequence-rail':
    case 'step':
      return 'Forms & controls';
    default:
      return 'Content';
  }
}

export function libraryGroups() {
  const groups = ['Structure', 'Content', 'Actions & navigation', 'Forms & controls', 'Lists & data'];
  const parts = Object.entries(components)
    .filter(([type, def]) => !def.fixed && type !== 'field-shell')
    .sort(([, a], [, b]) => a.name.localeCompare(b.name, 'en'));
  return groups.map((name) => ({ name, parts: parts.filter(([type]) => category(type) === name) }));
}

function section(p: Property) {
  const k = p.key;
  if (['port', 'reusable'].includes(k)) return 'Reuse';
  if (['showIf', 'equals', 'showWith', 'whenChosen', 'whenListsEmpty', 'operationError', 'multipleFrom'].includes(k))
    return 'Visibility';
  if (
    [
      'limitField',
      'ceiling',
      'countTable',
      'minRows',
      'checkOverlap',
      'overlapGroup',
      'overlapLabel',
      'dayField',
      'startField',
      'endField',
      'statusField',
      'reserved',
      'pair',
      'pairField',
      'pairValue',
      'pairName',
      'pairWrite',
      'pairSet',
      'blocked',
      'minimum',
      'maximum',
      'required',
      'error',
    ].includes(k)
  )
    return 'Validation';
  if (
    [
      'confirm',
      'toast',
      'response',
      'undoable',
      'closeAfter',
      'settledField',
      'settled',
      'doneTitle',
      'doneSub',
      'undoLabel',
    ].includes(k)
  )
    return 'Feedback';
  if (
    [
      'action',
      'navigation',
      'guard',
      'effect',
      'property',
      'setValue',
      'otherValue',
      'interaction',
      'beside',
      'messageField',
      'nextState',
      'timing',
      'delay',
      'moment',
    ].includes(k) ||
    p.binding === 'destination'
  )
    return 'Behavior';
  if (
    [
      'gap',
      'direction',
      'inset',
      'elevation',
      'trim',
      'wrapValue',
      'size',
      'tone',
      'style',
      'variant',
      'icon',
      'muted',
      'hug',
      'dot',
      'full',
      'underStatus',
      'presentation',
      'alignTop',
      'ruleAbove',
      'state',
      'scenario',
      'weight',
      'art',
    ].includes(k)
  )
    return 'Appearance';
  if (
    [
      'where',
      'matches',
      'andMatches',
      'scope',
      'descending',
      'singleMatch',
      'unitCost',
      'amountField',
      'relation',
      'parentValue',
      'sortBy',
      'groupBy',
      'repeat',
      'statusLabel',
    ].includes(k) ||
    k.startsWith('write') ||
    (p.binding && !['template', 'input', 'answer'].includes(p.binding))
  )
    return 'Data';
  return 'Content';
}

export function propertyGroups(props: Property[]) {
  const groups = new Map<string, Property[]>();
  for (const p of props) {
    const name = props.length <= 5 ? 'Properties' : section(p);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(p);
  }
  // Keep optional instance settings and conditions out of the editing path.
  for (const name of ['Visibility', 'Reuse']) {
    const group = groups.get(name);
    if (group) {
      groups.delete(name);
      groups.set(name, group);
    }
  }
  return [...groups];
}

// Recommendations operate on the inspector's already scoped, typed choices.
// Never infer a reference from a raw field ID or take over a configured value.
export function recommend(
  entry: Entry,
  key: string,
  choices: { id: string; name: string }[],
  design: Design,
) {
  const n = entry.item;
  if (n[key] || !choices.length) return;
  const prop = components[n.type]!.props.find((p) => p.key === key);
  if (!prop?.binding) return;
  const normalized = (s: string) =>
    s
      .trim()
      .replace(/[\s_-]+/g, ' ')
      .toLowerCase();
  let candidates = choices;
  let names: string[] = [];
  if (prop.binding === 'destination') {
    if (entry.parents[0]?.type === 'screen') return;
    if (n.type === 'collection')
      candidates = choices.filter((c) => {
        const page = design.layers.find((p) => p.id === c.id);
        return page && (!page.source || page.source === n.source);
      });
    names =
      key === 'target'
        ? [n.label, String(n.cta || '')]
        : [key === 'toolTarget' ? String(n.tool || '') : prop.name];
  } else if (key === 'column' || key === 'writeField' || key === 'date') {
    if (key === 'column' && (n.answer || n.bind === 'answer')) return;
    names = key === 'date' ? ['Date'] : [n.label, String(n.port || '')];
  } else return;
  const terms = new Set(names.filter(Boolean).map(normalized));
  const hits = candidates.filter((c) => terms.has(normalized(c.name)));
  if (hits.length === 1) return hits[0];
  if (
    candidates.length === 1 &&
    (key === 'date' ||
      (key === 'target' &&
        (n.type === 'collection' ||
          n.type === 'action-row' ||
          (n.type === 'button' && n.navigation === 'open'))))
  )
    return candidates[0];
}
