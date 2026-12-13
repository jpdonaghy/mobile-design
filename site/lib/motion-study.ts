/**
 * Demo only: the motion study's switches (lab/motion). The ways of moving it shows are the
 * gallery's own now, on every page: the word's dots on the graphics card and their release
 * (dots.ts, canvases.ts), cards that rise into view (styles/rise.css) and the wheel's weight
 * (wheel.ts). Each can be put back as it was with a mark on the root, and that is all a
 * switch here does:
 *
 *   gpu     data-fx-dots="canvas"    the word as a canvas draws it, at its old size
 *   scroll  data-fx-release="off"    the word keeps its dots
 *   reveal  data-fx-reveal="off"     cards stand where they are
 *   wheel   data-fx-wheel="off"      the page's own scrolling
 *
 * The marks are the ones `?dots=canvas`, `?release=off`, `?reveal=off` and `?wheel=off` set
 * on any page. They last until the page is left.
 *
 * The chooser beside them names the set the dots take their colours from (palette.ts):
 * data-dot-colours, which `?colours=<set>` sets on any page; none is the dots' own list.
 *
 * Bound on astro:page-load, let go on astro:before-swap.
 */
import { dotsTold } from './dots.ts';

/** A switch: the mark it writes on the root, and what the mark says when the switch is off. */
const SWITCHES = {
  gpu: ['fxDots', 'canvas'],
  scroll: ['fxRelease', 'off'],
  reveal: ['fxReveal', 'off'],
  wheel: ['fxWheel', 'off'],
} as const;
type Switch = keyof typeof SWITCHES;

let stop: (() => void) | null = null;

function setup(): void {
  const page = document.querySelector<HTMLElement>('[data-ms]');
  if (!page) return;
  const root = document.documentElement;
  const on = (name: Switch): boolean => root.dataset[SWITCHES[name][0]] !== SWITCHES[name][1];
  const write = (name: string, text: string): void => {
    for (const el of page.querySelectorAll<HTMLElement>(`[data-ms-read="${name}"]`)) {
      if (el.textContent !== text) el.textContent = text;
    }
  };
  const show = (): void => {
    for (const button of page.querySelectorAll<HTMLButtonElement>('[data-ms-switch]')) {
      const name = button.dataset.msSwitch as Switch;
      button.setAttribute('aria-pressed', String(on(name)));
      // The release is the graphics card's: without it there is nothing to switch.
      if (name === 'scroll') button.disabled = !on('gpu');
    }
    const set = root.dataset.dotColours ?? '';
    for (const button of page.querySelectorAll<HTMLButtonElement>('[data-ms-colours]')) {
      const chosen = button.dataset.msColours === set;
      button.setAttribute('aria-pressed', String(chosen));
      if (chosen) write('colours', button.title);
    }
  };
  const read = (): void => {
    const told = dotsTold();
    const card = on('gpu');
    const moving = root.dataset.demoTime === undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    write('dots', card && told.dots ? `${told.dots.toLocaleString('en')} dots` : '');
    // A page standing still draws when asked, so a frame's cost says nothing there.
    write('cost', card && moving ? `${told.cost.toFixed(1)} ms of script a frame` : '');
    write('free', card ? `${Math.round(told.free * 100)}% free` : '');
  };
  const controller = new AbortController();
  page.addEventListener(
    'click',
    (event) => {
      const set = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-ms-colours]') : null;
      if (set) {
        if (set.dataset.msColours) root.dataset.dotColours = set.dataset.msColours;
        else delete root.dataset.dotColours;
        show();
        document.dispatchEvent(new Event('backdrop:redraw'));
        return;
      }
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-ms-switch]') : null;
      const name = button?.dataset.msSwitch as Switch | undefined;
      if (!name || !(name in SWITCHES)) return;
      const [mark, off] = SWITCHES[name];
      if (on(name)) root.dataset[mark] = off;
      else delete root.dataset[mark];
      show();
      // A backdrop standing still draws again only when asked.
      document.dispatchEvent(new Event('backdrop:redraw'));
    },
    { signal: controller.signal },
  );
  const every = setInterval(read, 250);
  show();
  read();
  stop = () => {
    controller.abort();
    clearInterval(every);
  };
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  stop?.();
  stop = null;
});
