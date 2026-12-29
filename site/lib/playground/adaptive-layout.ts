// A responsive journey is one list opening one detail screen. Keep the
// layout on the list so shared detail screens can use different layouts
// depending on where the designer entered the journey.
import type { Layer } from './catalog.ts';
import { entries, type Design } from './model.ts';
import { changeProperty } from './operations.ts';

// The same collection opens a full page on a phone and a detail pane on
// a tablet. A form reached from the detail inherits this choice.
export function adaptiveDetail(design: Design, board: Layer, list: Layer) {
  if (board.type !== 'board' || list.type !== 'collection' ||
      list.interaction !== 'open' || list.presentation === 'names') return;
  return design.layers.find(p => p.id === list.target && p.type === 'full-page');
}

export function wideJourneys(design: Design, screen: string) {
  const current = design.layers.find(p => p.id === screen);
  const journeys: { board: Layer; list: Layer; detail: Layer }[] = [];
  if (!current || !['board', 'full-page', 'modal'].includes(current.type)) return journeys;
  for (const board of design.layers) {
    if (board.type !== 'board' || (current.type === 'board' && board !== current)) continue;
    for (const { item: list } of entries(board.children ?? [])) {
      const detail = adaptiveDetail(design, board, list);
      if (!detail) continue;
      if (current !== board && current !== detail && !(current.type === 'modal' &&
          entries([detail]).some(({ item }) => item.type === 'button' &&
            item.navigation === 'open' && item.target === screen))) continue;
      journeys.push({ board, list, detail });
    }
  }
  return journeys;
}

export function setWideLayout(design: Design, id: string, beside: boolean) {
  if (!wideJourneys(design, design.selected).some(j => j.list.id === id))
    throw Error('Choose a linked list from this screen.');
  return { ...changeProperty(design, id, 'beside', beside), selected: design.selected };
}

export function wideControls(root: HTMLElement) {
  let previous = '';
  return (design: Design, visible: boolean) => {
    const links = visible ? wideJourneys(design, design.selected) : [];
    if (root.hidden !== !links.length) root.hidden = !links.length;
    if (root.hidden) return;
    const key = JSON.stringify(links.map(({ board, list, detail }) =>
      [board.id, board.label, list.id, list.label, detail.label]));
    if (previous !== key) {
      previous = key;
      root.replaceChildren();
      for (const { board, list, detail } of links) {
        const group = document.createElement('div');
        const label = document.createElement('label');
        label.className = 'pg-compare';
        label.append('Wide screens');
        const select = document.createElement('select');
        const name = [board.label, list.label, detail.label].join(' → ');
        select.dataset.wideLayout = list.id;
        select.setAttribute('aria-description', name);
        select.append(new Option('One at a time', 'single'), new Option('Side by side', 'beside'));
        label.append(select);
        const route = document.createElement('small');
        route.textContent = name;
        const launch = document.createElement('button');
        launch.type = 'button';
        launch.className = 'pg-quiet';
        launch.dataset.tryLayout = board.id;
        launch.textContent = 'Preview list on iPad';
        launch.setAttribute('aria-description', name);
        group.append(label, route, launch);
        root.append(group);
      }
    }
    root.querySelectorAll('select').forEach((select, i) => {
      select.value = links[i]!.list.beside ? 'beside' : 'single';
    });
  };
}
