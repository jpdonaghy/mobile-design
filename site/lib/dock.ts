/**
 * The dock (components/Dock.astro). A dial is one icon, drawn at its value. It unfolds its
 * choices in place, carrying the selected glyph from the face to its key while the other keys
 * spread out and the bar grows round them on the same clock. One thing
 * is open at a time; a choice, Escape or a press outside folds it. The choices are the stub's
 * buttons (data-demo-set), so the state is the page's; to assistive technology each dial is a
 * radio group, walked with the arrow keys. The bar has no words of its own: a small label comes
 * up over whatever the pointer or the keyboard is on, and says its name.
 *
 * In development, Note and Certify post the owner's review to …/__aura/review.
 *
 * Bound on astro:page-load, let go on astro:before-swap.
 */
import { refreshAdapt } from '../../chrome/scripts/adapt.ts';
import { href } from './paths.ts';
import { hideHint, resumeHints } from './hints.ts';
import { milliseconds, onMotionStop, still as calm } from './choreography.ts';
import { statusLabels } from './status.ts';

const html = document.documentElement;
/** How long "Saved" stays before the bar folds back. */
const SAID_MS = 1600;
/** The root attributes the dials show. */
const WATCHED = ['data-density', 'data-radius', 'data-card', 'data-material', 'data-text-scale', 'dir'];

let controller: AbortController | null = null;
let stop: (() => void) | null = null;

/** The dock's clock: the kit's slow duration, half again and a little more, and its long curve. */
function clock(): KeyframeAnimationOptions {
  const style = getComputedStyle(html);
  const slow = milliseconds('dur-slow', 'chrome') || 320;
  const easing = style.getPropertyValue('--chrome-ease-emph').trim() || 'ease-out';
  return { duration: slow * 1.6, easing };
}

/** What a dial's key holds on the root now; an absent attribute is its first value. */
function valueOf(dial: HTMLElement): string {
  const key = dial.dataset.dockDial ?? '';
  if (key === 'dir') return html.dir === 'rtl' ? 'rtl' : 'ltr';
  return html.dataset[key] ?? dial.dataset.dockFallback ?? '';
}

function choiceValue(choice: Element): string {
  return (choice.getAttribute('data-demo-set') ?? '').split(':')[1] ?? '';
}

function setup(): void {
  controller?.abort();
  stop?.();
  stop = null;
  const dock = document.querySelector<HTMLElement>('[data-dock]');
  const track = dock?.querySelector<HTMLElement>('[data-dock-track]');
  if (!dock || !track) return;
  controller = new AbortController();
  const { signal } = controller;
  const dials = [...dock.querySelectorAll<HTMLElement>('[data-dock-dial]')];
  const parts = (dial: HTMLElement) => ({
    face: dial.querySelector<HTMLButtonElement>('[data-dock-face]')!,
    value: dial.querySelector<HTMLElement>('[data-dock-value]')!,
    choices: dial.querySelector<HTMLElement>('[data-dock-choices]')!,
    radios: [...dial.querySelectorAll<HTMLButtonElement>('[role="radio"]')],
  });

  /* --------------------------------------------------------------- the morph */

  let running: Animation[] = [];
  let finishing: (() => void) | null = null;

  /** End the morph under way at once, where it was going. */
  function settle(): void {
    const finish = finishing;
    finishing = null;
    const was = running;
    running = [];
    for (const animation of was) animation.cancel();
    finish?.();
  }

  onMotionStop(settle, signal);
  window.addEventListener('resize', settle, { signal });

  // Read the current pose before changing the checked key or the face glyph.
  // Those writes can then share the destination's layout pass.
  function pose() {
    const cells = [...track!.children];
    const before = calm() ? null : dock!.getBoundingClientRect();
    const boxes = before ? cells.map((cell) => cell.getBoundingClientRect()) : [];
    return { cells, before, boxes };
  }

  /**
   * Lay out the destination once. The lens fits that real size once, too. Start the glass
   * and each cell at their displayed positions, even when reversing a move halfway through.
   * Only the glass stretches. Counter its scale on the track and on the ends of the capsule,
   * so the ends stay round and a glyph, a focus ring or a line of type stays its real size.
   */
  function morph(out: HTMLElement[], into: HTMLElement[], reveal?: HTMLElement, start = pose()): void {
    const { cells, before, boxes } = start;
    settle();
    const leaving = out.filter((el) => !el.hidden && !into.includes(el));
    hideHint();
    dock!.dataset.dockMoving = '';
    for (const el of leaving) {
      el.inert = true;
      el.dataset.dockLeaving = '';
    }
    for (const el of into) el.hidden = false;
    const finish = (): void => {
      for (const el of leaving) {
        el.hidden = true;
        el.inert = false;
        delete el.dataset.dockLeaving;
      }
      delete dock!.dataset.dockMoving;
      delete track!.dataset.dockFree;
      if (signal.aborted) return;
      refreshAdapt();
      resumeHints(dock!);
    };
    if (!before?.width) {
      finish();
      if (reveal) keepInView(reveal);
      return;
    }
    const after = dock!.getBoundingClientRect();
    const targets = cells.map((cell) => cell.getBoundingClientRect());
    const timing = clock();
    const frame = track!.getBoundingClientRect();
    if (targets.every((rect) => rect.left >= frame.left && rect.right <= frame.right)) track!.dataset.dockFree = '';
    else if (reveal) keepInView(reveal);
    if (after.width && before.width !== after.width) {
      // Interpolate the reciprocal in short segments on the same eased timeline. No
      // frame callbacks, no animated layout properties and no persistent layers.
      const ratio = before.width / after.width;
      const radius = after.height / 2;
      const inverse = Array.from({ length: 33 }, (_, i) => 1 / (ratio + (1 - ratio) * i / 32));
      running.push(
        dock!.animate({ scale: [`${ratio} 1`, '1 1'] }, timing),
        dock!.animate({ borderRadius: inverse.map((s) => `${radius * s}px / ${radius}px`) }, timing),
        track!.animate({ scale: inverse.map((s) => `${s} 1`) }, timing),
      );
    }
    cells.forEach((cell, i) => {
      const from = boxes[i]!;
      const to = targets[i]!;
      const dx = from.left - to.left + (from.width - to.width) / 2;
      if (dx) running.push(cell.animate({ translate: [`${dx}px`, '0px'] }, timing));
      if (to.width > from.width) {
        const r = cell.classList.contains('dock__dial') ? to.height / 2 : 0;
        const inset = (x: number) => `inset(0px ${x}px round ${r}px)`;
        running.push(cell.animate({ clipPath: [inset((to.width - from.width) / 2), inset(0)] }, timing));
      }
    });
    // Carry the selected glyph from the face to its key. Only draw it once.
    // Neighbours appear as the keys separate, so letters never crossfade over letters.
    for (const el of [...leaving, ...into]) {
      const frames = <T>(values: T[]) => leaving.includes(el) ? values.reverse() : values;
      if (el.hasAttribute('data-dock-value')) {
        running.push(el.animate({ opacity: [0, 0] }, timing));
      } else if (el.hasAttribute('data-dock-choices')) {
        const radios = [...el.children];
        const step = html.dir === 'rtl' ? -1 : 1;
        radios.forEach((radio, i) => {
          const n = step * ((radios.length - 1) / 2 - i);
          const travel = `calc(${n} * (var(--dock-key) + var(--dock-gap)))`;
          const selected = radio.ariaChecked === 'true';
          const opacity = selected ? [1, 1] : [0, 0, 1];
          running.push(radio.animate({ translate: frames([travel, '0px']), opacity: frames(opacity) }, timing));
          if (el.inert && selected) {
            const face = parts(el.parentElement!).face;
            running.push(face.animate({ translate: [`calc(-1 * ${travel})`, '0px'] }, timing));
          }
        });
      } else {
        running.push(el.animate({ opacity: frames([0, 0, 1]) }, timing));
      }
    }
    finishing = finish;
    const mine = running;
    void Promise.all(mine.map((a) => a.finished)).then(
      () => {
        if (running !== mine) return;
        running = [];
        const done = finishing;
        finishing = null;
        done?.();
      },
      () => {},
    );
  }

  /** On a narrow window the bar scrolls: bring what just opened into it. */
  function keepInView(el: HTMLElement): void {
    const t = track!.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const behavior = calm() ? 'instant' : 'smooth';
    if (b.left < t.left) track!.scrollBy({ left: b.left - t.left, behavior });
    else if (b.right > t.right) track!.scrollBy({ left: b.right - t.right, behavior });
  }

  /* ------------------------------------------------------------------ dials */

  let openDial: HTMLElement | null = null;

  /** A dial wears its choice: the choice's icon, and its name after the dial's own. */
  function wear(dial: HTMLElement, choice: HTMLElement): void {
    const { face, value } = parts(dial);
    const label = `${dial.dataset.dockName ?? ''}, ${choice.getAttribute('aria-label') ?? ''}`;
    if (face.getAttribute('aria-label') === label) return;
    value.replaceChildren(...[...choice.children].map((child) => child.cloneNode(true)));
    face.setAttribute('aria-label', label);
  }

  /** Each dial's value, the checked choice and the one the Tab key reaches, from the root. */
  function show(): void {
    for (const dial of dials) {
      const { radios } = parts(dial);
      const now = valueOf(dial);
      const checked = radios.find((r) => choiceValue(r) === now) ?? radios[0];
      for (const radio of radios) {
        const selected = radio === checked;
        if (radio.ariaChecked !== String(selected)) radio.ariaChecked = String(selected);
        const tab = selected ? 0 : -1;
        if (dial !== openDial && radio.tabIndex !== tab) radio.tabIndex = tab;
      }
      if (checked) wear(dial, checked);
    }
  }

  /** Return the tab stop to the closed face. Arrow focus may have left the checked key. */
  function closeDial(out: HTMLElement[], into: HTMLElement[]): void {
    if (!openDial) return;
    const { face, choices, value, radios } = parts(openDial);
    out.push(choices);
    into.push(value);
    openDial.removeAttribute('data-open');
    openDial = null;
    face.setAttribute('aria-expanded', 'false');
    face.removeAttribute('tabindex');
    for (const radio of radios) {
      const tab = radio.ariaChecked === 'true' ? 0 : -1;
      if (radio.tabIndex !== tab) radio.tabIndex = tab;
    }
  }

  function unfold(dial: HTMLElement): void {
    const start = pose();
    const out: HTMLElement[] = [];
    const into: HTMLElement[] = [];
    closeDial(out, into);
    closeReview(out, into);
    const now = parts(dial);
    out.push(now.value);
    into.push(now.choices);
    dial.setAttribute('data-open', '');
    now.face.setAttribute('aria-expanded', 'true');
    now.face.tabIndex = -1;
    openDial = dial;
    morph(out, into, dial, start);
    (now.radios.find((r) => r.getAttribute('aria-checked') === 'true') ?? now.radios[0])?.focus({ preventScroll: true });
  }

  function fold(focusFace = false, choice?: HTMLButtonElement): void {
    const dial = openDial;
    if (!dial) return;
    const start = pose();
    const { face, radios } = parts(dial);
    if (choice && radios.includes(choice)) {
      // The stub sets the value as the click bubbles up. Carry the chosen glyph now.
      for (const radio of radios) {
        const checked = String(radio === choice);
        if (radio.ariaChecked !== checked) radio.ariaChecked = checked;
      }
      wear(dial, choice);
    }
    const out: HTMLElement[] = [];
    const into: HTMLElement[] = [];
    closeDial(out, into);
    morph(out, into, undefined, start);
    if (focusFace) face.focus({ preventScroll: true });
  }

  /* ----------------------------------------------------------------- review */

  const review = dock.querySelector<HTMLElement>('[data-dock-review]');
  const view = (name: string) => review?.querySelector<HTMLElement>(`[data-dock-view="${name}"]`) ?? null;
  const said = review?.querySelector<HTMLElement>('[data-dock-said]') ?? null;
  const field = review?.querySelector<HTMLInputElement>('[data-dock-field]') ?? null;
  const id = dock.dataset.dockId ?? '';
  let showing: 'idle' | 'note' | 'ask' | 'saved' = 'idle';
  let busy = false;
  let saidTimer = 0;

  /** Back to Note and Certify: what goes and what comes, for the morph the caller runs. */
  function closeReview(out: HTMLElement[], into: HTMLElement[]): void {
    if (!review || showing === 'idle' || showing === 'saved') return;
    const now = view(showing);
    if (now) out.push(now);
    if (said && !said.hidden) out.push(said);
    const idle = view('idle');
    if (idle) into.push(idle);
    showing = 'idle';
  }

  function to(next: 'idle' | 'note' | 'ask', focus?: () => void): void {
    if (!review) return;
    const out: HTMLElement[] = [];
    const into: HTMLElement[] = [];
    closeDial(out, into);
    const now = view(showing === 'saved' ? 'idle' : showing);
    if (now) out.push(now);
    if (said && !said.hidden) out.push(said);
    const coming = view(next);
    if (coming) into.push(coming);
    showing = next;
    morph(out, into, review);
    focus?.();
  }

  function say(words: string, alone: boolean): void {
    if (!said) return;
    clearTimeout(saidTimer);
    said.textContent = words;
    if (alone) {
      const now = view(showing);
      showing = 'saved';
      morph(now ? [now] : [], [said]);
      saidTimer = window.setTimeout(() => {
        if (showing !== 'saved') return;
        showing = 'idle';
        const idle = view('idle');
        morph([said], idle ? [idle] : []);
      }, SAID_MS);
    } else if (said.hidden) morph([], [said]);
  }

  function quiet(): void {
    if (said && !said.hidden && showing !== 'saved') morph([said], []);
  }

  async function send(body: Record<string, string>): Promise<boolean> {
    try {
      const response = await fetch(href('__aura/review'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const answer = (await response.json().catch(() => null)) as { ok?: boolean } | null;
      return response.ok && answer?.ok === true;
    } catch {
      return false;
    }
  }

  async function saveNote(): Promise<void> {
    const words = field?.value.trim() ?? '';
    if (!field || !words || busy) return;
    busy = true;
    field.setAttribute('aria-busy', 'true');
    const ok = await send({ id, verdict: 'note', text: words });
    busy = false;
    field.removeAttribute('aria-busy');
    if (signal.aborted) return;
    if (ok) {
      field.value = '';
      say('Saved', true);
      dock!.querySelector<HTMLElement>('[data-dock-note]')?.focus({ preventScroll: true });
    } else say('Not saved. Try again.', false);
  }

  async function certify(): Promise<void> {
    if (busy) return;
    busy = true;
    const ok = await send({ id, verdict: 'certified' });
    busy = false;
    if (signal.aborted) return;
    if (ok) {
      dock!.dataset.dockStatus = 'certified';
      dock!.querySelector('[data-dock-certify]')?.remove();
      for (const chip of document.querySelectorAll<HTMLElement>('[data-room-status]')) {
        chip.dataset.status = 'certified';
        chip.textContent = statusLabels.certified;
      }
      say('Saved', true);
      dock!.querySelector<HTMLElement>('[data-dock-note]')?.focus({ preventScroll: true });
    } else say('Not saved. Try again.', false);
  }

  /* ----------------------------------------------------------------- wiring */

  dock.addEventListener(
    'click',
    (event) => {
      const on = event.target instanceof Element ? event.target : null;
      if (!on) return;
      const radio = on.closest<HTMLButtonElement>('[role="radio"]');
      if (radio) {
        fold(true, radio);
        return;
      }
      const face = on.closest<HTMLElement>('[data-dock-face]');
      if (face) {
        const dial = face.closest<HTMLElement>('[data-dock-dial]');
        if (!dial) return;
        if (dial === openDial) fold(true);
        else unfold(dial);
        return;
      }
      if (on.closest('[data-dock-note]')) to('note', () => field?.focus({ preventScroll: true }));
      else if (on.closest('[data-dock-certify]')) to('ask', () => view('ask')?.querySelector<HTMLElement>('[data-dock-no]')?.focus({ preventScroll: true }));
      else if (on.closest('[data-dock-no]')) to('idle', () => dock!.querySelector<HTMLElement>('[data-dock-certify]')?.focus({ preventScroll: true }));
      else if (on.closest('[data-dock-yes]')) void certify();
    },
    { signal },
  );

  // Inside an open dial the arrow keys walk its choices, and are not the carousel's.
  dock.addEventListener(
    'keydown',
    (event) => {
      const radio = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[role="radio"]') : null;
      const dial = radio?.closest<HTMLElement>('[data-dock-dial]');
      if (!radio || !dial) return;
      const { radios } = parts(dial);
      const at = radios.indexOf(radio);
      const rtl = getComputedStyle(dial).direction === 'rtl';
      let next = -1;
      if (event.key === 'ArrowDown' || event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) next = (at + 1) % radios.length;
      else if (event.key === 'ArrowUp' || event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) next = (at - 1 + radios.length) % radios.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = radios.length - 1;
      if (next < 0) return;
      event.preventDefault();
      for (const [n, r] of radios.entries()) r.tabIndex = n === next ? 0 : -1;
      radios[next]?.focus({ preventScroll: true });
    },
    { signal },
  );

  field?.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        void saveNote();
      }
    },
    { signal },
  );
  field?.addEventListener('input', quiet, { signal });

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (openDial) {
        event.preventDefault();
        fold(dock!.contains(document.activeElement));
      } else if (showing === 'note' || showing === 'ask') {
        event.preventDefault();
        const back = showing === 'note' ? '[data-dock-note]' : '[data-dock-certify]';
        to('idle', () => dock!.querySelector<HTMLElement>(back)?.focus({ preventScroll: true }));
      }
    },
    { signal },
  );

  document.addEventListener(
    'pointerdown',
    (event) => {
      const hit = event.target === html ? document.elementFromPoint(event.clientX, event.clientY) : event.target;
      if (hit instanceof Node && dock!.contains(hit)) return;
      if (openDial) fold();
      else if (showing === 'note' || showing === 'ask') to('idle');
    },
    { signal, capture: true },
  );

  // The stub marks every one of its buttons pressed or not. A radio says checked instead.
  const unpress = new MutationObserver((records) => {
    for (const record of records) {
      const el = record.target as Element;
      if (el.getAttribute('role') === 'radio' && el.hasAttribute('aria-pressed')) el.removeAttribute('aria-pressed');
    }
  });
  unpress.observe(dock, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  for (const radio of dock.querySelectorAll('[role="radio"][aria-pressed]')) radio.removeAttribute('aria-pressed');

  // The values, from wherever they are set: the dock, the sandbox, a navigation.
  const watch = new MutationObserver(show);
  watch.observe(html, { attributes: true, attributeFilter: WATCHED });
  show();

  stop = () => {
    hideHint();
    clearTimeout(saidTimer);
    settle();
    unpress.disconnect();
    watch.disconnect();
  };
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  controller?.abort();
  controller = null;
  stop?.();
  stop = null;
});
