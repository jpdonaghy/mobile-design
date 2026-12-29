// Compiled into the workspace's retained local player. No keys, URL data or workspace API.
import '../../../chrome/tokens/chrome.placeholder.css';
import '../../styles/aura-tokens.css';
import '../../styles/chrome-tokens.css';
import '../../styles/gallery-controls.css';
import '../../styles/gallery-messages.css';
import '../../styles/gallery-select.css';
import '../../styles/playground-decisions.css';
import { borrowViews } from '../aura-views.ts';
import { node, type Pair } from './review-builder.ts';
import type { JourneyRun, Checkpoint, JourneyView } from './journey-contract.ts';
import { deserialize } from './document.ts';
import { preview, playback } from './review-preview.ts';

// This document runs independently of the Gallery layout.
document.documentElement.dataset.chromeTheme = 'dark';
document.documentElement.dataset.density = 'compact';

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

// A single retained surface uses the same role switcher, record overlay,
// controls and Flutter callbacks as the two-sided decision player.
async function mountJourney(run: JourneyRun, resize: (height: number) => void,
    trace: (step: Checkpoint | null) => void, observeView?: (view: JourneyView) => void) {
  const controller = new AbortController();
  const { signal } = controller;
  document.body.className = 'pg dr-player';
  const grid = node('div', '', 'pg-decisions dr-single');
  grid.dataset.layout = run.layout;
  document.body.append(grid);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.dataset.motion = 'reduced';
  const observer = new ResizeObserver(() => resize(Math.ceil(grid.getBoundingClientRect().height)));
  observer.observe(grid);
  window.addEventListener('pagehide', () => {
    controller.abort();
    observer.disconnect();
  }, { once: true });
  const view = await playback({ signal, design: deserialize(run.document).design, name: 'journey',
    title: run.document.name, layout: run.layout, scale: run.scale, trace, view: observeView });
  grid.append(view.column);
  // Keep the device and participant picker together. Keyboard alternatives
  // follow the device so a long list of actions cannot push it offscreen.
  const frame = grid.querySelector('.dr-frame')!;
  grid.querySelector('.dr-sim')!.after(frame);
  await borrowViews([view.host], signal);
  await view.offered;
}

declare global {
  interface Window { mountPair?: typeof mountPair; mountJourney?: typeof mountJourney }
}
window.mountPair = mountPair;
window.mountJourney = mountJourney;
