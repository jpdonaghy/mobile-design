/**
 * The Decide card that composes the dots' colours (components/DotColoursCard.astro).
 *
 * Five places, from the letters out. A colour goes to the place that is waiting: the one the
 * owner chose by pressing it, or else the first empty one. Into a chosen place a colour that
 * already has a place trades with what is there, so the order can be changed without starting
 * again. A colour pressed while nothing is chosen comes out, and its place stays empty: no
 * other colour moves.
 *
 * Light and dark each have a five, and the card shows the one for the page as it is. A
 * brightness with none of its own shows the other's, and takes a copy the first time it is
 * changed.
 *
 * The two tiles are drawn by the word's own renderer in the colours as they stand; an empty
 * place keeps the colour its ring has today. "Use these five" writes the pick through the
 * page's endpoint: option `palette`, with the names as its note (`a b c d e`, and
 * ` | f g h i j` for dark where it differs). The dev server then reloads the page with the
 * record as it is.
 *
 * Bound on astro:page-load, let go on astro:before-swap.
 */
import { dotsReady, drawDots } from './dots.ts';
import { lendColours, ringColours } from './particles.ts';

const COUNT = 5;
/** A five half made is kept here, so a reload of the page does not lose it. */
const KEPT = 'aura:decide:dots:2';

type Places = (string | null)[];
type Theme = 'light' | 'dark';
type Fives = Record<Theme, Places>;

const THEMES: Theme[] = ['light', 'dark'];

let stop: (() => void) | null = null;

function setup(): void {
  const found = document.querySelector<HTMLElement>('[data-dc]');
  if (!found) return;
  const card: HTMLElement = found;
  const root = document.documentElement;
  const endpoint = card.closest<HTMLElement>('[data-decide]')?.dataset.endpoint;
  const swatches = [...card.querySelectorAll<HTMLButtonElement>('[data-dc-swatch]')];
  const byName = new Map(swatches.map((swatch) => [swatch.dataset.dcSwatch ?? '', swatch]));
  const slots = [...card.querySelectorAll<HTMLButtonElement>('[data-dc-slot]')];
  const views = [...card.querySelectorAll<HTMLCanvasElement>('[data-dc-view]')];
  const tokens = card.querySelector<HTMLDetailsElement>('[data-dc-tokens]');
  const said = card.querySelector<HTMLElement>('[data-dc-theme]');
  const use = card.querySelector<HTMLButtonElement>('[data-dc-use]');
  const keep = card.querySelector<HTMLButtonElement>('[data-dc-keep]');
  const clear = card.querySelector<HTMLButtonElement>('[data-dc-clear]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const { signal } = controller;

  /** Five places from whatever was written down: unknown names and repeats left empty. */
  const five = (names: unknown): Places => {
    const list = Array.isArray(names) ? names : [];
    const seen = new Set<string>();
    return Array.from({ length: COUNT }, (_, i) => {
      const name: unknown = list[i];
      if (typeof name !== 'string' || !byName.has(name) || seen.has(name)) return null;
      seen.add(name);
      return name;
    });
  };
  const some = (list: Places): boolean => list.some(Boolean);
  const full = (list: Places): boolean => list.every(Boolean);
  const same = (a: Places, b: Places): boolean => a.every((name, i) => name === b[i]);
  // The dots are the page's own: they follow its ground, which a pinned chrome decides.
  const theme = (): Theme => ((root.dataset.chromeTheme ?? root.dataset.theme) === 'dark' ? 'dark' : 'light');
  const other = (t: Theme): Theme => (t === 'dark' ? 'light' : 'dark');
  /** What a brightness shows: its own five, or the other's while it has none. */
  const shown = (fives: Fives, t: Theme): Places => (some(fives[t]) ? fives[t] : fives[other(t)]);

  /** What the record holds, what is on the card now, and the place the owner chose, if any. */
  let saved: Fives = { light: five((card.dataset.dcLight ?? '').split(' ')), dark: five((card.dataset.dcDark ?? '').split(' ')) };
  let own: Fives = { light: [...saved.light], dark: [...saved.dark] };
  let at: number | null = null;
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null') as { light?: unknown; dark?: unknown } | null;
    if (kept && typeof kept === 'object') own = { light: five(kept.light), dark: five(kept.dark) };
  } catch {}

  /** The five to change: this brightness's own, copied from the other's the first time. */
  const mine = (): Places => {
    const t = theme();
    if (!some(own[t])) own[t] = [...own[other(t)]];
    return own[t];
  };
  /** Where the next colour goes: the chosen place, or the first empty one. -1 when there is none. */
  const waiting = (): number => at ?? shown(own, theme()).indexOf(null);

  const value = (prop: string): string => getComputedStyle(root).getPropertyValue(prop).trim();
  /** A colour as the page has it now: a ramp step's one value, or a token's in this theme. */
  const colourOf = (name: string | null): string => {
    const swatch = byName.get(name ?? '');
    return swatch?.dataset.hex ?? (swatch?.dataset.prop ? value(swatch.dataset.prop) : '');
  };

  /** The word takes the colours on the card. An empty place keeps its ring's own colour. */
  function lend(): void {
    lendColours(null);
    const places = shown(own, theme());
    if (!some(places)) return;
    const rings = ringColours(theme() === 'dark');
    lendColours(places.map((name, i) => colourOf(name) || (rings[i] ?? '')));
  }

  function draw(t: number): void {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const dark = theme() === 'dark';
    let drawn = false;
    for (const view of views) {
      if (!dotsReady(view)) continue;
      drawn = true;
      const free = view.dataset.dcView === 'field' ? 1 : 0;
      drawDots(view, view.clientWidth, view.clientHeight, ratio, t, dark, { strength: 1, quiet: 0, colour: 1, free, fall: 0 }, still.matches);
    }
    // Where the dots cannot be drawn the tiles would be empty: the card goes without them.
    card.toggleAttribute('data-dc-flat', !drawn);
  }

  // The tiles move only while the card is in the window, and hold still for less motion.
  let seen = false;
  let frame = 0;
  const tick = (now: number): void => {
    frame = 0;
    draw(now / 1000);
    if (seen && !still.matches) frame = requestAnimationFrame(tick);
  };
  const wake = (): void => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

  function show(): void {
    const places = shown(own, theme());
    const next = waiting();
    for (const swatch of swatches) {
      const place = places.indexOf(swatch.dataset.dcSwatch ?? '');
      swatch.setAttribute('aria-pressed', String(place >= 0));
      const label = swatch.dataset.full ?? '';
      swatch.setAttribute('aria-label', place >= 0 ? `${label}, place ${place + 1}` : label);
      swatch.toggleAttribute('data-spare', next < 0 && place < 0);
      const n = swatch.querySelector('.dc-swatch__n');
      if (n) n.textContent = place >= 0 ? String(place + 1) : '';
    }
    slots.forEach((slot, i) => {
      const swatch = byName.get(places[i] ?? '');
      slot.style.setProperty('--dc-colour', swatch?.style.getPropertyValue('--dc-colour') ?? '');
      slot.toggleAttribute('data-filled', Boolean(swatch));
      slot.toggleAttribute('data-next', i === next);
      slot.setAttribute('aria-pressed', String(i === at));
      slot.setAttribute('aria-label', `Place ${i + 1}: ${swatch?.dataset.full ?? 'empty'}`);
      slot.title = swatch?.title ?? '';
      const name = slot.parentElement?.querySelector('[data-dc-slot-name]');
      if (name) name.textContent = swatch?.dataset.short ?? '';
    });
    if (said) said.textContent = theme() === 'dark' ? 'Dark' : 'Light';
    // A colour that is a token is not left out of sight.
    if (tokens && places.some((name) => byName.get(name ?? '')?.dataset.prop)) tokens.open = true;
    const pick = card.dataset.pick ?? '';
    const whole = THEMES.every((t) => full(shown(own, t)));
    if (use) {
      use.disabled = !whole;
      use.setAttribute('aria-pressed', String(pick === 'palette' && whole && THEMES.every((t) => same(shown(own, t), shown(saved, t)))));
    }
    keep?.setAttribute('aria-pressed', String(pick === 'own'));
    if (clear) clear.disabled = !THEMES.some((t) => some(own[t]));
    try {
      sessionStorage.setItem(KEPT, JSON.stringify(own));
    } catch {}
    lend();
    wake();
  }

  /** A colour was pressed. */
  function colour(name: string): void {
    const from = shown(own, theme()).indexOf(name);
    if (at === null) {
      if (from < 0 && waiting() < 0) return;
      const places = mine();
      if (from >= 0) places[from] = null;
      else places[places.indexOf(null)] = name;
    } else {
      const places = mine();
      if (from === at) places[at] = null;
      else {
        if (from >= 0) places[from] = places[at] ?? null;
        places[at] = name;
      }
      at = null;
    }
    show();
  }

  /** Write a pick, or take it back with null. The page reloads when the file has changed. */
  async function save(pick: 'palette' | 'own' | null): Promise<void> {
    if (!endpoint) return;
    const before = { pick: card.dataset.pick ?? '', state: card.dataset.state ?? 'open', saved };
    const light = shown(own, 'light');
    const dark = shown(own, 'dark');
    card.dataset.pick = pick ?? '';
    card.dataset.state = pick ? 'decided' : 'open';
    if (pick === 'palette') saved = { light: [...light], dark: same(light, dark) ? five([]) : [...dark] };
    card.removeAttribute('data-error');
    show();
    const note = pick === 'palette' ? light.join(' ') + (same(light, dark) ? '' : ` | ${dark.join(' ')}`) : null;
    let error = '';
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: card.dataset.decision, pick, note }),
        signal,
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) error = body?.error ?? `The dev server answered ${response.status}.`;
    } catch (failure) {
      if (signal.aborted) return;
      error = failure instanceof Error ? failure.message : 'The dev server did not answer.';
    }
    if (!error) return;
    card.dataset.pick = before.pick;
    card.dataset.state = before.state;
    saved = before.saved;
    console.warn(`Decide: ${card.dataset.decision} not saved.`, error);
    const line = card.querySelector('[data-decide-error]');
    if (line) line.textContent = 'Not saved. Try again.';
    card.setAttribute('data-error', '');
    show();
  }

  card.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const swatch = target?.closest<HTMLButtonElement>('[data-dc-swatch]');
      const slot = target?.closest<HTMLButtonElement>('[data-dc-slot]');
      if (swatch) colour(swatch.dataset.dcSwatch ?? '');
      else if (slot) {
        const i = Number(slot.dataset.dcSlot);
        at = at === i ? null : i;
        show();
      } else if (target?.closest('[data-dc-clear]')) {
        own = { light: five([]), dark: five([]) };
        at = null;
        show();
      } else if (target?.closest('[data-dc-use]')) {
        void save(use?.getAttribute('aria-pressed') === 'true' ? null : 'palette');
      } else if (target?.closest('[data-dc-keep]')) {
        void save(keep?.getAttribute('aria-pressed') === 'true' ? null : 'own');
      }
    },
    { signal },
  );

  // On a place, Delete or Backspace empties it.
  card.addEventListener(
    'keydown',
    (event) => {
      const slot = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-dc-slot]') : null;
      if (!slot || (event.key !== 'Delete' && event.key !== 'Backspace')) return;
      event.preventDefault();
      mine()[Number(slot.dataset.dcSlot)] = null;
      show();
    },
    { signal },
  );

  const watching = new IntersectionObserver(([entry]) => {
    seen = entry?.isIntersecting ?? false;
    if (seen) wake();
  });
  watching.observe(card);
  // The other brightness has its own five, and a token its own value: show the card again.
  const settings = new MutationObserver(() => {
    at = null;
    show();
  });
  settings.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-palette'] });
  addEventListener('resize', wake, { signal });

  show();
  stop = () => {
    controller.abort();
    watching.disconnect();
    settings.disconnect();
    cancelAnimationFrame(frame);
    lendColours(null);
  };
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  stop?.();
  stop = null;
});
