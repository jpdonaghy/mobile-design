import { asset } from './paths.ts';
import { printId } from './print-id.ts';
import { mountAfterlight } from './afterlight/backdrop.ts';
import { backdrop, randomSubject } from './afterlight/catalog.ts';
import { mountDraft } from './draft.ts';

const root = document.documentElement;
const picker = document.getElementById('presentation-picker')!;
const trigger = document.querySelector<HTMLButtonElement>('[data-presentation-trigger]')!;
const buttons = [...picker.querySelectorAll<HTMLButtonElement>('[data-presentation-choice]')];
let removeDraft: (() => void) | undefined;
let prints: IntersectionObserver | undefined;

// A keyboard selection can beat the observer to a newly matched tile.
export function loadPrint(host: HTMLElement) {
  const existing = host.querySelector('img');
  if (existing) return existing;
  const url = host.closest('a')?.getAttribute('href');
  const style = host.dataset.printStyle;
  if (!url || !style) return;
  prints?.unobserve(host);
  const img = new Image(300, 180);
  img.alt = '';
  img.decoding = 'async';
  img.src = asset('art/' + style + '-' + printId(url) + '.webp');
  host.replaceChildren(img);
  return img;
}

// Keep the full search index. Only request prints close to the visible part of the track.
function showPrints(style: string) {
  prints?.disconnect();
  const dialog = document.querySelector('[data-search-field]');
  if (!dialog) return;
  prints = new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || prints !== observer) continue;
        loadPrint(entry.target as HTMLElement);
      }
    },
    { root: dialog.querySelector('[data-field-view]'), rootMargin: '0px 200px' },
  );
  for (const host of dialog.querySelectorAll<HTMLElement>('[data-tile-host]')) {
    // A study can supply its own drawings in place of the gallery's.
    if (host.firstElementChild && !host.dataset.printStyle) continue;
    if (host.dataset.printStyle !== style) host.replaceChildren();
    host.dataset.printStyle = style;
    if (!host.firstElementChild) prints.observe(host);
  }
}

// Resolve the static marker once on each incoming page. Theme changes, redraws
// and device switches keep the same subject and the same light on the glass.
let lastSubject: string | undefined;
function chooseBackdrop(page: Document, url: URL) {
  const main = page.querySelector<HTMLElement>('[data-demo-backdrop="random"]');
  if (!main) return;
  const override = backdrop(url.searchParams.get('backdrop') ?? '');
  if (!lastSubject) {
    try {
      lastSubject = sessionStorage.getItem('aura.lastSubject') ?? undefined;
    } catch { /* Private storage can be disabled. */ }
  }
  const name = override ?? randomSubject(lastSubject);
  main.dataset.demoBackdrop = name;
  page.documentElement.dataset.prismScene = name;
  if (name === 'signature') return;
  lastSubject = name;
  try {
    sessionStorage.setItem('aura.lastSubject', name);
  } catch { /* The in-memory choice still covers client navigation. */ }
}

document.addEventListener('field:cards', () => showPrints(root.dataset.presentation === 'draft' ? 'draft' : 'afterlight'));

function show() {
  chooseBackdrop(document, new URL(location.href));
  const style = root.dataset.presentation === 'draft' ? 'draft' : 'afterlight';
  for (const button of buttons) {
    const chosen = button.dataset.presentationChoice === style;
    button.autofocus = chosen;
    button.setAttribute('aria-pressed', String(chosen));
    if (chosen) trigger.setAttribute('aria-label', 'Presentation theme, ' + button.textContent!.trim());
  }
  removeDraft?.();
  removeDraft = undefined;
  mountAfterlight(style === 'afterlight');
  const paper = document.querySelector<HTMLElement>('[data-draft]');
  if (paper && style === 'draft') removeDraft = mountDraft(paper);
  showPrints(style);
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    const style = button.dataset.presentationChoice!;
    picker.hidePopover();
    trigger.focus({ preventScroll: true });
    try {
      localStorage.setItem('aura.presentation', style);
    } catch {
      /* Keep an in-memory preference. */
    }
    const url = new URL(location.href);
    if (url.searchParams.has('presentation')) {
      url.searchParams.delete('presentation');
      history.replaceState(history.state, '', url);
    }
    if (root.dataset.presentation === style) return;
    root.dataset.presentation = style;
    show();
  });
}
// Both native popovers live in the persistent masthead. Leave Tab, Escape,
// outside clicks and returning focus to the browser.
const menus = document.querySelectorAll<HTMLElement>('.gc-masthead .masthead-picker');
for (const menu of menus) {
  const choices = [...menu.querySelectorAll<HTMLElement>('button, a')];
  menu.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const index = choices.findIndex(item => item === document.activeElement);
    const next = {
      ArrowUp: index - 1, ArrowLeft: index - 1,
      ArrowDown: index + 1, ArrowRight: index + 1,
      Home: 0, End: choices.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    choices.at(next % choices.length)?.focus();
  });
}
document.addEventListener('astro:before-swap', (event) => {
  const { newDocument, to } = event as Event & { newDocument: Document; to: URL };
  chooseBackdrop(newDocument, to);
  const request = to.searchParams.get('presentation');
  newDocument.documentElement.dataset.presentation =
    request === 'draft' || request === 'afterlight' ? request : root.dataset.presentation;
  for (const menu of menus) if (menu.matches(':popover-open')) menu.hidePopover();
  prints?.disconnect();
  removeDraft?.();
  removeDraft = undefined;
});
document.addEventListener('astro:page-load', show);
