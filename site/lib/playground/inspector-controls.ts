// The inspector and operation engine expose the same settings and options.
// Bindings, ranges and choice values are checked by changeProperty on Apply.
import { comparisons as comparisonsFor } from './predicates.ts';
import { fixedRailFields } from './catalog.ts';
import { adaptiveDetail } from './adaptive-layout.ts';
import { bindingOptions, bindingTable, entries, isSlot, isSplit, linkable, sourceOf, type Design, type Entry } from './model.ts';

// Native inputs and external edits must accept exactly the same values.
export const textLimit = (type: string) => type === 'segments' ? 24 : 100;
export const sliderStep = (type: string) => type === 'range-picker' ? 3 : 1;

export function inspectorControls(design: Design, entry: Entry, study: string, samplePage?: string) {
  const { item, parents, index } = entry;
  const parent = parents.at(-1);
  const page = parents[0] ?? item;
  const split = isSplit(design);
  const table = design.tables.find(t => t.id === item.sumSource) ?? sourceOf(entry, design.tables);
  const inherited = parents.some(n => n.repeat);
  const rowData = inherited || !!table;
  const inForm = page.type === 'modal';
  const writes = item.type === 'button' && item.action === 'submit' && page.adapter === 'absence';
  const canWeight = item.repeat && item.direction === 'row' &&
    (!item.children?.length || (item.children.length === 1 && item.children[0]!.type === 'shape'));
  const pinDisabled = !item.pin && !!parent?.children?.some(n => n !== item && n.type === item.type && n.pin);

  function comparisons(key: string) {
    if (key !== 'operator' && key !== 'andOperator') return;
    const property = key === 'operator' ? 'where' : 'andWhere';
    const source = ['modal', 'button'].includes(item.type)
      ? bindingTable(entry, 'current-field', design, property) : table;
    return comparisonsFor(source?.fields.find(f => f.id === item[property]));
  }

  function hidden(key: string) {
    return (
      (key === 'availableTo' && (!design.roles?.length || (item.type === 'button' && inForm))) ||
      (['button', 'modal'].includes(item.type) && ['where', 'andWhere'].includes(key) &&
        !item[key] && (!bindingTable(entry, 'current-field', design, key) ||
          (key === 'andWhere' && !item.where))) ||
      (key === 'record' && samplePage === item.id) ||
      (key === 'underStatus' && item.children?.some((n) => n.type === 'top-nav') === true) ||
      (key === 'reusable' && !linkable(item)) ||
      (item.type === 'argument' && !!item.column && ['answer', 'value'].includes(key)) ||
      (key === 'filterTarget' && !item.filter) ||
      (key === 'toolTarget' && !item.tool) ||
      (['operator', 'matches'].includes(key) && !item.where) ||
      (['andOperator', 'andMatches'].includes(key) && !item.andWhere) ||
      (key === 'whenListsEmpty' &&
        !item.whenListsEmpty && !parent?.children?.some((n) => n.type === 'collection')) ||
      (key === 'descending' && !item.sortBy) ||
      (item.type === 'modal' && key === 'source' && !!item.adapter) ||
      (key === 'writeMode' && (!item.source || !!item.adapter)) ||
      (item.type === 'modal' && (
        (key === 'parentSource' && !item.parentSource && (!item.source || !!item.adapter || item.writeMode !== 'create')) ||
        (['relation', 'parentKey', 'parentProperty'].includes(key) && !item.parentSource) ||
        (key === 'parentValue' && !item.parentProperty))) ||
      (item.type === 'modal' && ['titleColumn', 'subtitleColumn'].includes(key) &&
        (!item.source || !!item.adapter || (item.writeMode === 'create' && !item.parentSource))) ||
      (item.type === 'question' && key === 'writeField' && !page.source) ||
      (item.type === 'collection' &&
        ((key === 'choiceCount' && item.interaction !== 'selected') ||
          (key === 'listHeading' && item.presentation === 'names') ||
          (key === 'target' && item.interaction !== 'open') ||
          (key === 'beside' && !adaptiveDetail(design, page, item)) ||
          (['limitFrom', 'instructions', 'singleHint', 'countLabel', 'hiddenLabel', 'limitLabel'].includes(
            key,
          ) &&
            item.interaction !== 'multiple') ||
          (['failure', 'limitFrom', 'emptyDetail', 'otherDetail'].includes(key) && !page.source) ||
          (['singleHint', 'limitLabel'].includes(key) && !item.limitFrom) ||
          (key === 'relation' && !page.source) ||
          (['parentKey', 'singleMatch'].includes(key) && !item.relation))) ||
      (item.type === 'filters' &&
        ((key === 'allLabel' && (!item.facet || !!item.segmented)) ||
          (key === 'segmented' && !item.facet) ||
          ([
            'calendarAnchor',
            'calendarTitle',
            'calendarWork',
            'markedLabel',
            'anchorLabel',
            'availableLabel',
          ].includes(key) &&
            !item.calendarDate) ||
          (['refineBy', 'firstGroup'].includes(key) && (!item.segmented || !item.facet)) ||
          (key === 'refineLabel' && (!item.segmented || !item.refineBy)) ||
          (['label', 'searchField'].includes(key) && !item.searchable))) ||
      (item.type === 'rollup' && key === 'relation' && !item.relation &&
        !bindingOptions(entry, 'related-link', design, key).length) ||
      (item.type === 'rollup' && key === 'unitCost' && !item.factorTable) ||
      (item.type === 'record-action' &&
        ((['setValue', 'property'].includes(key) && !['set', 'exclusive'].includes(String(item.effect))) ||
          (key === 'otherValue' && item.effect !== 'exclusive') ||
          (key === 'messageField' && item.effect !== 'notice') ||
          (key === 'reviewQueue' && !item.reviewQueue && (item.effect !== 'set' || item.scope !== 'row' ||
            !bindingOptions(entry, 'queue', design).length)) ||
          (key === 'approvalAction' && !item.approvalAction && (!item.reviewQueue || (!item.checkOverlap && !item.reasonAction))) ||
          (['reasonAction', 'routeAction'].includes(key) && !item.reviewQueue) ||
          (key === 'historyTable' && !item.historyTable &&
            (item.effect !== 'set' || item.scope !== 'row' || item.pair !== 'none' || !!item.reviewQueue ||
              !design.tables.some(t => t.id !== item.source))) ||
          (['historyParent', 'historyResult', 'historyReason', 'historyActor', 'reasonLabel'].includes(key) && !item.historyTable) ||
          (key === 'undoable' && (item.effect === 'notice' || !!item.historyTable)) ||
          (key === 'countRelation' && !item.countRelation &&
            (item.scope !== 'row' || !bindingOptions(entry, 'count-link', design, key).length)) ||
          (['minRows', 'countRelation'].includes(key) && !item.countTable) ||
          (key === 'ceiling' && !item.limitField) ||
          (key === 'blocked' &&
            !item.limitField &&
            !item.countTable &&
            !item.checkOverlap &&
            item.pair === 'none') ||
          (['dayField', 'startField', 'endField', 'statusField', 'reserved', 'overlapGroup', 'overlapLabel'].includes(key) &&
            !item.checkOverlap) ||
          (key.startsWith('pair') &&
            (item.effect !== 'set' ||
              item.scope !== 'row' ||
              (key !== 'pair' && item.pair === 'none'))))) ||
      (key === 'port' && !parents.some((p) => p.type === 'card' || p.type === 'layout')) ||
      (key === 'elevation' &&
        item.type === 'instance' &&
        entries(design.layers).find(e => e.item.id === item.template)?.item.type !== 'card') ||
      (key === 'equals' && !item.showIf) ||
      (key === 'showIf' &&
        item.type === 'step' &&
        (index === 0 || index === parent!.children!.length - 1)) ||
      (key === 'bind' && study !== 'time-off') ||
      (item.type === 'definition-row' && key === 'answer' && (!!item.column || item.bind !== 'literal')) ||
      (item.type === 'question' &&
        ((['multiline', 'maxChars'].includes(key) && item.kind !== 'text') ||
          (['minimum', 'maximum', 'format'].includes(key) && item.kind !== 'number') ||
          (['source', 'option'].includes(key) && item.kind !== 'select') ||
          (key === 'options' && !['choices', 'attachment'].includes(String(item.kind))) ||
          (key === 'prompt' && (item.kind === 'choices' || item.kind === 'time')))) ||
      (item.type === 'transition' &&
        ((key === 'delay' && item.timing !== 'after') ||
          (key === 'moment' && item.timing !== 'planned'))) ||
      (item.type === 'badge' &&
        ['positiveMatch', 'negativeMatch'].includes(key) &&
        (!item.column || !!item.follow)) ||
      (item.type === 'milestones' && key === 'stopColumn' && item.layout !== 'segments') ||
      (item.type === 'milestones' && key === 'upcoming' && (item.layout === 'segments' || !!item.stepColumn)) ||
      (item.type === 'milestones' &&
        key === 'completed' &&
        (!!item.stepColumn || (item.layout !== 'segments' && !!item.upcoming))) ||
      (item.type === 'week-strip' &&
        ((key === 'markLabel' && !item.markedDate) ||
          (['optionDate', 'optionsLabel'].includes(key) && !item.optionTable) ||
          (key === 'otherLabel' && !item.optionTable && !item.otherDate) ||
          (key === 'changeLabel' && item.highlight === 'none'))) ||
      (item.type === 'badge' && item.follow && ['tone', 'label', 'column'].includes(key)) ||
      (item.type === 'big-value' &&
        ((['fromHour', 'toHour', 'subtract'].includes(key) && item.metric !== 'difference') ||
          (key === 'seconds' && item.metric !== 'elapsed'))) ||
      (item.type === 'milestone' && ['offset', 'duration'].includes(key) && !item.clock) ||
      (item.type === 'quick-link' &&
        ((key === 'count' && !!item.column) ||
          (!item.source && ['where', 'matches', 'countRows', 'manyTarget'].includes(key)) ||
          (!!item.source && ['count', 'column'].includes(key)))) ||
      (['sheet-header', 'full-page'].includes(item.type) && key === 'sub' && !!item.subtitleColumn) ||
      (key === 'appendLength' && (!item.clock || !item.duration)) ||
      (key === 'threshold' && !['duration', 'end'].includes(String(item.when))) ||
      (split && key === 'hideFlagged') ||
      (item.type === 'banner' &&
        ((key === 'operationError' && parent?.type !== 'full-page' && !item.operationError) ||
          (item.operationError && ['titleColumn', 'message', 'column', 'toneColumn', 'showWith'].includes(key)) ||
          (!item.operationError && ((key === 'message' && !!item.column) || (key === 'label' && !!item.titleColumn))))) ||
      (item.type === 'event-step' && key === 'status' && !!item.column) ||
      (item.type === 'fact' && key === 'value' && !!item.column) ||
      (['sumDate', 'sumStart', 'sumEnd', 'portion'].includes(key) && !item.sumSource) ||
      (key === 'amount' && !!item.sumSource) ||
      (key === 'railStatus' && !item.rail) ||
      (['dateFrom', 'dateTo', 'record', 'caption', 'badgeColumn'].includes(key) &&
        !item.source &&
        item.type !== 'sheet-header') ||
      (key === 'height' && item.type !== 'sheet') ||
      (item.type === 'sequence-rail' &&
        ((fixedRailFields.includes(key) && !!item.source) ||
          (key === 'pin' && !item.pin && parent?.type !== 'board'))) ||
      (item.type === 'timeline' &&
        ((['filterMode', 'alternate'].includes(key) && !item.segments) ||
          (key === 'flagValue' && !item.flag))) ||
      (item.type === 'entry-value' && ['until', 'otherwise'].includes(key) && item.format !== 'duration') ||
      (item.type === 'text' &&
        ((key === 'format' && !item.column && item.format === 'plain') ||
          (key === 'quote' && (!item.column || item.format !== 'plain')) ||
          (key === 'prefix' && (!item.column || !['plain', 'usd', 'clock'].includes(String(item.format)))) ||
          (key === 'until' && (!item.column || !['span', 'duration'].includes(String(item.format)))) ||
          (['fallback', 'mutedFallback'].includes(key) && !item.column))) ||
      (item.type === 'sheet-actions' &&
        ((key === 'counter' && item.behavior !== 'confirm') ||
          (key === 'clearField' && item.behavior !== 'save') ||
          (['copyFrom', 'copyTo', 'clock', 'toast'].includes(key) && !item.secondary))) ||
      (item.type === 'action-row' &&
        ((key === 'settled' && !!item.settledField) ||
          (key === 'settledField' && !rowData) ||
          (['settledField', 'settled', 'doneTitle', 'doneSub', 'undoLabel'].includes(key) &&
            item.action !== 'confirm') ||
          (key === 'suffix' && !item.sumSource) ||
          (key === 'target' && (item.action === 'none' || study === 'time-off')))) ||
      (item.type === 'timeline-entry' &&
        ['target', 'alternateTarget', 'requires', 'hideUnavailable'].includes(key) &&
        !item.tappable) ||
      (key === 'hideUnavailable' && !item.requires) ||
      (key === 'weight' && !canWeight) ||
      (key === 'gap' && !!item.weight && !!canWeight) ||
      (key === 'hug' && parent?.direction !== 'row') ||
      (key === 'repeat' &&
        (parents.some((p) => p.type === 'collection') ||
          entries(item.children ?? []).some((e) => e.item.type === 'collection') ||
          inherited ||
          entries(item.children ?? []).some((e) => e.item.repeat || e.item.type === 'timeline'))) ||
      (key === 'alignTop' && item.direction !== 'row') ||
      (key === 'scope' && item.type === 'layout' && !item.repeat) ||
      (['termColumn', 'column'].includes(key) && !rowData && !isSlot(item)) ||
      (key === 'label' && !!item.termColumn) ||
      (['value', 'bind'].includes(key) && item.type === 'definition-row' && !!item.column) ||
      (key === 'label' &&
        !!item.column &&
        ['text', 'badge', 'section-header', 'alert'].includes(item.type)) ||
      (key === 'value' && !!item.column && item.type === 'progress-ring') ||
      (key === 'suffix' && item.type === 'text' && !item.column) ||
      (['suffix', 'detailLabel'].includes(key) && item.type === 'select-field' && !item.detail) ||
      (key === 'matchTone' && !item.match) ||
      (item.type === 'button' &&
        ((['supporting', 'leading'].includes(key) && item.variant !== 'row') ||
          (['icon', 'size', 'full'].includes(key) && item.variant === 'row') ||
          (['placement', 'whenChosen', 'manyLabel'].includes(key) && page.type !== 'full-page') ||
          (key === 'manyLabel' && item.whenChosen !== 'some') ||
          (!!item.operation && key === 'navigation') ||
          (key === 'action' && !inForm) ||
          (key === 'navigation' && (inForm || study === 'time-off')) ||
          (key === 'target' && !item.operation && !inForm && item.navigation !== 'open') ||
          (key === 'guard' && (!inForm || !['next', 'submit'].includes(String(item.action)))) ||
          (key === 'target' && (study === 'time-off' || (inForm && item.action !== 'submit'))) ||
          ((key === 'source' || key.startsWith('write') || key === 'statusLabel') && !writes) ||
          (key === 'statusLabel' && !item.writeStatus))) ||
      (key === 'value' && item.type === 'definition-row' && item.bind !== 'literal') ||
      (key === 'waiting' && !item.after)
    );
  }
  function unavailable(key: string, value: string) {
    const options = comparisons(key);
    if (options) return !Object.hasOwn(options, value);
    if (item.type === 'text' && key === 'format') {
      const field = table?.fields.find(f => f.id === item.column);
      return value !== 'plain' && !!field && field.type !== 'number';
    }
    if (item.type === 'button' && key === 'action') {
      if (value === 'skip') return page.adapter !== 'absence';
      if (value === 'remove') return !page.source;
    }
    return false;
  }

  return { table, rowData, writes, hidden, unavailable, comparisons, pinDisabled };
}
