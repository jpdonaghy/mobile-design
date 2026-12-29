import { components, type Layer } from './catalog.ts';
import { inspectorControls, textLimit } from './inspector-controls.ts';
import { entries, isSplit, layouts, orient, type Design } from './model.ts';
import { renameInDraft } from './operations.ts';

// Only display strings. A text input can also be a condition, a state to
// write, a saved answer, a composition input name or a filter value.
const wordingKeys = new Set([
  'label', 'empty', 'listHeading', 'noMatch', 'failureTitle', 'instructions', 'singleHint', 'countLabel',
  'hiddenLabel', 'limitLabel', 'allLabel', 'refineLabel', 'markedLabel', 'anchorLabel', 'availableLabel',
  'blocked', 'confirm', 'toast', 'back', 'home', 'emptySub', 'note', 'message', 'notice', 'prefix', 'unit',
  'records', 'cancel', 'spoken', 'title', 'sub', 'markLabel', 'changeLabel', 'otherLabel', 'optionsLabel',
  'error', 'counter', 'secondary', 'tool', 'prompt', 'cta', 'suffix', 'doneTitle', 'doneSub', 'undoLabel',
  'alternate', 'fallback', 'ask', 'help', 'waiting', 'detailLabel', 'placeholder', 'detail', 'manyLabel',
  'supporting', 'reasonLabel',
]);

function displayText(item: Layer, key: string) {
  if (item.type === 'segments' && ['first', 'second', 'third'].includes(key)) return true;
  if (key === 'title' && item.titleColumn) return false;
  if (key === 'label' && item.type === 'sheet-header' && (item.titleColumn || item.column)) return false;
  if (key === 'label' && (item.type === 'argument' || item.type === 'action-state')) return false;
  return wordingKeys.has(key);
}

export type WordingQuery = { find: string; replace: string; matchCase: boolean; wholeWord: boolean };

function pattern(query: WordingQuery) {
  const literal = query.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const word = '[\\p{L}\\p{M}\\p{N}_]';
  return new RegExp(query.wholeWord ? '(?<!' + word + ')' + literal + '(?!' + word + ')' : literal,
    query.matchCase ? 'gu' : 'giu');
}

// Take a snapshot of visible Inspector text once, keeping folded screens
// and both authored layouts. Responsive panes share their phone layers.
export function wordingIndex(design: Design, study: string) {
  return layouts(design).flatMap(layout => {
    const split = isSplit(layout);
    const view = orient(design, split);
    // Number repeated layer types in tree order, including folded groups.
    // Two identical buttons on one screen can have different exceptions.
    const tree = entries(layout.layers);
    const ordinal = new Map<string, number>();
    const group = ({ parents, item }: typeof tree[number]) => JSON.stringify([(parents[0] ?? item).id, item.type]);
    const position = tree.map(entry => {
      const key = group(entry);
      const next = (ordinal.get(key) ?? 0) + 1;
      ordinal.set(key, next);
      return next;
    });
    return tree.flatMap((entry, i) => {
      const { item, parents } = entry;
      const component = components[item.type]!;
      const suffix = ordinal.get(group(entry))! > 1 ? ' ' + position[i] : '';
      const inspector = inspectorControls(view, entry, study);
      const screen = parents[0] ?? item;
      const page = (split ? 'Duo' : 'Phone') + ' · ' + (layout.layers.indexOf(screen) + 1) + ' · ' + screen.label;
      const paired = item.type === 'record-action' && item.confirm === item.label + '?';
      return component.props.flatMap(prop => {
        const { key, name, binding, choices } = prop;
        const value = item[key];
        if (binding || choices || !displayText(item, key) || typeof value !== 'string' ||
            !value.trim() || inspector.hidden(key)) return [];
        return [{
          id: JSON.stringify([split, item.id, key]), split, layer: item.id, key, page, name,
          component: component.name + suffix, before: value, limit: textLimit(item.type), paired,
        }];
      });
    });
  });
}

export function wordingPreview(index: ReturnType<typeof wordingIndex>, query: WordingQuery) {
  if (!query.find.trim()) return [];
  const re = pattern(query);
  return index.flatMap(field => {
    // The normal label operation maintains a generated confirmation. Show
    // that pair as one decision. Custom questions remain independent.
    if (field.key === 'confirm' && field.paired && field.before.slice(0, -1).match(re)) return [];
    if (!field.before.match(re)) return [];
    const after = field.before.replace(re, () => query.replace);
    const question = field.key === 'label' && field.paired;
    const limit = field.limit - Number(question);
    const problem = after.length > limit ? 'Use at most ' + limit + ' characters here.'
      : !after.trim() || /[\r\n\0]/.test(after) || !after.isWellFormed() ? 'Enter a single line of text.' : '';
    return [{ ...field, after, question, problem }];
  });
}

export function replaceWording(design: Design, study: string, query: WordingQuery, selected: Set<string>): Design {
  if (!selected.size || !query.replace.trim()) throw Error('Enter replacement text and choose at least one change.');
  const changes = wordingPreview(wordingIndex(design, study), query).filter(change => selected.has(change.id));
  if (changes.length !== selected.size || changes.some(change => change.problem || change.before === change.after))
    throw Error('Review the selected changes before applying them.');
  const draft = { ...design, layers: structuredClone(design.layers) };
  if (design.alternate) draft.alternate = structuredClone(design.alternate);
  for (const layout of layouts(draft)) {
    const layers = new Map(entries(layout.layers).map(({ item }) => [item.id, item]));
    for (const change of changes) {
      if (change.split !== isSplit(layout)) continue;
      const item = layers.get(change.layer)!;
      if (change.key === 'label') renameInDraft(item, change.after);
      else item[change.key] = change.after;
    }
  }
  return draft;
}
