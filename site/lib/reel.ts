/**
 * A row of phones (styles/reel.css): a component's variants (components/Room.astro), or the
 * cases it fits and does not (components/UseReel.astro), each on a phone, one in the middle of
 * the window and one each side. The page's own scroll carries the row along. The section is a
 * track, a step tall for every phone after the first, and its stage keeps to the window while
 * the page passes down it; where the page is on the track says which phone is in the middle,
 * and how far between two. So a wheel, a finger, the keys and the scrollbar all move it, and
 * the page goes on down once the last phone has had its turn. A page may have several rows.
 *
 * What it writes:
 *   translate on the row          the row's place
 *   --away on each phone          how far it is from the middle: 0 there, 1 a place away or more
 *   data-centre on one phone      the one in the middle, which alone is live
 *
 * A press on a phone at the side brings it to the middle, and so does coming to its name with
 * the keys. The arrow keys go from one to the next. Where the page comes to rest is the
 * wheel's work (lib/wheel.ts, from data-scroll-steps on the track) or, without its glide, the
 * browser's (the stops in styles/room.css).
 *
 * Bound on astro:page-load, let go on astro:before-swap.
 */

const html = document.documentElement;

let controller: AbortController | null = null;

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches || html.dataset.motion === 'reduced';
const clamp = (value: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, value));

function bind(reel: HTMLElement, signal: AbortSignal): void {
  const row = reel.querySelector<HTMLElement>('[data-reel-row]');
  const stage = row?.parentElement;
  if (!row || !stage) return;
  const items = [...row.querySelectorAll<HTMLElement>('[data-reel-item]')];
  const last = items.length - 1;
  if (last < 1) return;

  /** Where the track starts, how far the page goes for one phone, and how far the row does. */
  let from = 0;
  let step = 1;
  let pitch = 0;
  let request = 0;
  let shown = -1;
  let centre = 0;

  function measure(): void {
    from = reel.getBoundingClientRect().top + scrollY;
    step = Math.max(1, (reel.getBoundingClientRect().height - stage!.getBoundingClientRect().height) / last);
    // offsetLeft rounds both ends independently. Preserve fractional phone
    // widths, or a long reel drifts several pixels away from the centre.
    const style = getComputedStyle(row!);
    const distance = parseFloat(getComputedStyle(items[0]!).width) + parseFloat(style.columnGap);
    pitch = style.direction === 'rtl' ? -distance : distance;
    shown = -1;
  }

  function draw(): void {
    request = 0;
    place(clamp((scrollY - from) / step, 0, last));
  }

  function place(position: number): void {
    const stop = Math.round(position);
    const at = Math.abs(position - stop) * step < 1 ? stop : position;
    if (at === shown) return;
    shown = at;
    row!.style.translate = `${(-at * pitch).toFixed(2)}px 0`;
    for (const [i, item] of items.entries()) item.style.setProperty('--away', Math.min(1, Math.abs(i - at)).toFixed(3));
    const now = Math.round(at);
    if (now === centre && items[now]!.hasAttribute('data-centre')) return;
    centre = now;
    for (const [i, item] of items.entries()) item.toggleAttribute('data-centre', i === now);
  }

  // A long jump can return to the opposite end of a row. Put its
  // requested card in place offscreen before the arrival is painted.
  reel.addEventListener('aura:prepare', event => {
    if (!(event.target instanceof Element) || !document.querySelector('.phone-view[data-travel="out"]')) return;
    const box = stage.getBoundingClientRect();
    if (box.bottom > 0 && box.top < innerHeight) return;
    place(Math.max(0, [...reel.querySelectorAll('.reel__stop')].indexOf(event.target)));
  }, { signal });

  const look = (): void => {
    request ||= requestAnimationFrame(draw);
  };

  /** Bring a phone to the middle. */
  function go(index: number): void {
    scrollTo({ top: from + clamp(index, 0, last) * step, behavior: calm() ? 'instant' : 'smooth' });
  }

  const itemOf = (target: EventTarget | null): number => items.indexOf((target instanceof Element ? target.closest<HTMLElement>('[data-reel-item]') : null)!);

  // A press on a phone at the side is for bringing it to the middle, and for nothing else.
  reel.addEventListener(
    'click',
    (event) => {
      const index = itemOf(event.target);
      if (index < 0 || index === centre) return;
      event.preventDefault();
      event.stopPropagation();
      go(index);
    },
    { capture: true, signal },
  );

  // The keys: a name or a link that takes the focus comes to the middle, and the arrows go along the row.
  reel.addEventListener(
    'focusin',
    (event) => {
      // Those only: a live view may take the focus for itself, and that is no one asking.
      if (!(event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement) || !event.target.matches(':focus-visible')) return;
      const index = itemOf(event.target);
      if (index >= 0 && index !== centre) go(index);
    },
    { signal },
  );
  reel.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const index = itemOf(event.target);
      if (index < 0 || !(event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement)) return;
      const forward = (event.key === 'ArrowRight') === (getComputedStyle(row!).direction !== 'rtl');
      const next = clamp(index + (forward ? 1 : -1), 0, last);
      if (next === index) return;
      event.preventDefault();
      items[next]!.querySelector<HTMLElement>('button, a[href]')?.focus({ preventScroll: true });
      go(next);
    },
    { signal },
  );

  const again = (): void => {
    measure();
    look();
  };
  addEventListener('scroll', look, { passive: true, signal });
  addEventListener('resize', again, { passive: true, signal });
  // What is over the track may change its height after the first look: a face that loads late.
  const watch = new ResizeObserver(again);
  watch.observe(document.body);
  signal.addEventListener('abort', () => {
    watch.disconnect();
    cancelAnimationFrame(request);
  });

  measure();
  draw();
}

function setup(): void {
  controller?.abort();
  controller = null;
  const reels = [...document.querySelectorAll<HTMLElement>('[data-reel]')];
  if (!reels.length) return;
  controller = new AbortController();
  for (const reel of reels) bind(reel, controller.signal);
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  controller?.abort();
  controller = null;
});

export {};
