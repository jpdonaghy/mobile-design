/**
 * The header's capsule: the mark, the page's name, and after the name the part of the page
 * that is in view. The labels that stood over each part of a page
 * ("Variants", "Parts", "When to use") looked plain and hung loose, so the header takes the
 * page title area for the title and section. A part's label is not shown on the page (it is
 * still there to be read out), and the header says it.
 *
 * A part of a page says what it is called with data-head-part. The page says what it is
 * called with data-head-name on its main.
 *
 * The header is kept across navigation (chrome/scripts/masthead.ts): the one from the first
 * page stays in the document. So each page gives it its name and its parts on the way in.
 *
 * ?logo=a to ?logo=f, or a fan's name, draws another of the logo page's fans in the header
 * for the visit, to compare them; any other word puts the one in use back.
 */
import { fan, FANS, LOGO, type Fan } from './logo-fan.ts';

const KEY = 'aura-logo-try';

/** The fan to draw: the one in use, or one asked for by its letter on the logo page or its name. */
function chosen(): Fan {
  let value = '';
  try {
    const query = new URLSearchParams(location.search).get('logo');
    if (query !== null) sessionStorage.setItem(KEY, query);
    value = (sessionStorage.getItem(KEY) ?? '').toLowerCase();
  } catch {
    // No storage here: the one in use.
  }
  return FANS.find((name) => name === value) ?? (value.length === 1 ? FANS['abcdef'.indexOf(value)] : undefined) ?? LOGO;
}

let leave: AbortController | undefined;

function setup(): void {
  leave?.abort();
  const pill = document.querySelector<HTMLElement>('.gc-masthead .gc-wordmark');
  const mark = pill?.querySelector<HTMLElement>('[data-head-fan]');
  const title = pill?.querySelector<HTMLElement>('.gc-wordmark__title');
  if (!pill || !mark || !title) return;

  const main = document.querySelector<HTMLElement>('main[data-head-name]');
  const name = main?.dataset.headName ?? document.title;
  title.textContent = name;
  // On the page the header leads to, the name beside the mark is the mark's own name: said once.
  const kind = chosen();
  const named = name === 'Aura' ? 'home' : 'page';
  if (mark.dataset.headFan !== kind || mark.dataset.headOn !== named) {
    mark.innerHTML = fan(kind, 24, { detail: 'small' }, named === 'home' ? undefined : 'Aura');
    mark.dataset.headFan = kind;
    mark.dataset.headOn = named;
  }

  let words = pill.querySelector<HTMLElement>('[data-head-section]');
  if (!words) {
    words = document.createElement('span');
    words.dataset.headSection = '';
    words.className = 'head-section';
    pill.append(words);
  }
  const section = words;
  section.textContent = '';
  section.hidden = true;

  // The component navigator already tracks the section in this header.
  if (main?.querySelector('[data-room] .room-stage')) return;
  const parts = [...document.querySelectorAll<HTMLElement>('main [data-head-part]')];
  if (parts.length === 0) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let shown = '';
  let moving: Animation | undefined;
  const say = (part: string): void => {
    if (part === shown) return;
    const first = shown === '';
    shown = part;
    moving?.cancel();
    if (calm.matches || first) {
      section.textContent = part;
      section.hidden = !part;
      // Coming where there was nothing, it comes up; there is nothing to go first.
      if (!calm.matches && part) moving = section.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease-out' });
      return;
    }
    // The old words go and the new come, in the same place.
    moving = section.animate({ opacity: [1, 0] }, { duration: 120, easing: 'ease-in' });
    moving.onfinish = () => {
      section.textContent = part;
      section.hidden = !part;
      if (part) moving = section.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease-out' });
    };
  };
  const read = (): void => {
    // The last part to have come up past the middle of the window, while any of it is in view.
    const line = innerHeight / 2;
    let part = '';
    for (const place of parts) {
      const box = place.getBoundingClientRect();
      if (box.top <= line && box.bottom > 0) part = place.dataset.headPart ?? '';
    }
    say(part);
  };
  read();

  leave = new AbortController();
  const { signal } = leave;
  let waiting = 0;
  const soon = (): void => {
    if (waiting) return;
    waiting = requestAnimationFrame(() => {
      waiting = 0;
      read();
    });
  };
  addEventListener('scroll', soon, { passive: true, signal });
  addEventListener('resize', soon, { signal });
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(waiting);
    moving?.cancel();
  });
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => leave?.abort());
