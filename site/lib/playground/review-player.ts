// Compiled into the workspace's retained local player. No keys, URL data or workspace API.
import '../../styles/playground-decisions.css';
import { borrowViews } from '../aura-views.ts';
import { node, type Pair } from './review-builder.ts';
import { preview } from './review-preview.ts';

async function mountPair(pair: Pair, resize: (height: number) => void) {
  const controller = new AbortController();
  const grid = node('div', '', 'dr-pair');
  grid.dataset.layout = pair.layout;
  document.body.className = 'pg dr-player';
  document.body.append(node('div', '', 'pg-decisions'));
  document.body.lastElementChild!.append(grid);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.dataset.motion = 'reduced';
  const observer = new ResizeObserver(() => resize(Math.ceil(grid.getBoundingClientRect().height)));
  observer.observe(grid);
  window.addEventListener('pagehide', () => {
    controller.abort();
    observer.disconnect();
  }, { once: true });
  const views = await Promise.all(pair.sides.map((_, i) => preview(pair, i, controller.signal)));
  grid.append(...views.map(v => v.column));
  await borrowViews(views.map(v => v.host), controller.signal);
  const available = await Promise.all(views.map(v => v.offered));
  if (available.some(value => !value)) {
    const side = available[0] ? 'B' : 'A';
    throw Error('The reviewed action on ' + side + ' is unavailable in Preview. Check the starting view and participant.');
  }
  return views;
}

declare global {
  interface Window { mountPair?: typeof mountPair }
}
window.mountPair = mountPair;
