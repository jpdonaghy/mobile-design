/**
 * The dock (components/Dock.astro). A dial is one icon, drawn at its value. It unfolds its
 * choices in place, and the bar grows round them: what leaves narrows to nothing as what comes
 * widens from nothing, on one clock, so the bar is one piece of glass changing shape. One thing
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
import { holdLens, releaseLens } from '../../chrome/scripts/lens.ts';
import { href } from './paths.ts';

const html = document.documentElement;
/** How long "Saved" stays before the bar folds back. */
const SAID_MS = 1600;
/** How long the pointer rests on something before the label first comes up. Once it is up it
    follows the pointer at once. */
const TIP_MS = 320;
/** The root attributes the dials show. */
const WATCHED = ['data-density', 'data-radius', 'data-card', 'data-material', 'data-text-scale', 'dir'];

let controller: AbortController | null = null;
let stop: (() => void) | null = null;

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches || html.dataset.motion === 'reduced';

/** The dock's clock: the kit's slow duration, half again and a little more, and its long curve. */
function clock(): KeyframeAnimationOptions {
  const style = getComputedStyle(html);
  const slow = parseFloat(style.getPropertyValue('--chrome-dur-slow')) || 320;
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

  /**
   * Everything in `out` narrows to nothing and fades, everything in `into` widens from nothing
   * and comes up, together. The bar's width is theirs, so it follows. Its lens is held while
   * its size is changing and fitted again after.
   */
  function morph(out: HTMLElement[], into: HTMLElement[], then?: () => void): void {
    settle();
    const leaving = out.filter((el) => !el.hidden && !into.includes(el));
    const from = leaving.map((el) => ({ el, box: measure(el) }));
    for (const el of into) el.hidden = false;
    const to = into.map((el) => ({ el, box: measure(el) }));
    const finish = (): void => {
      for (const el of leaving) el.hidden = true;
      releaseLens(dock!);
      refreshAdapt();
      then?.();
      retip();
    };
    untip();
    if (calm()) {
      finish();
      return;
    }
    holdLens(dock!);
    const timing = clock();
    const none = { width: '0px', marginInlineStart: '0px', marginInlineEnd: '0px', opacity: 0 };
    running = [
      ...from.map(({ el, box }) => el.animate([{ ...box, opacity: 1 }, none], timing)),
      ...to.map(({ el, box }) => el.animate([none, { ...box, opacity: 1 }], timing)),
    ];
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

  function measure(el: HTMLElement): { width: string; marginInlineStart: string; marginInlineEnd: string } {
    const style = getComputedStyle(el);
    return { width: `${el.getBoundingClientRect().width}px`, marginInlineStart: style.marginInlineStart, marginInlineEnd: style.marginInlineEnd };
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
    value.replaceChildren(...[...choice.children].map((child) => child.cloneNode(true)));
    face.setAttribute('aria-label', `${dial.dataset.dockName ?? ''}, ${choice.getAttribute('aria-label') ?? ''}`);
  }

  /** Each dial's value, the checked choice and the one the Tab key reaches, from the root. */
  function show(): void {
    for (const dial of dials) {
      const { radios } = parts(dial);
      const now = valueOf(dial);
      const checked = radios.find((r) => choiceValue(r) === now) ?? radios[0];
      for (const radio of radios) {
        radio.setAttribute('aria-checked', String(radio === checked));
        if (dial !== openDial) radio.tabIndex = radio === checked ? 0 : -1;
      }
      if (checked) wear(dial, checked);
    }
  }

  function unfold(dial: HTMLElement): void {
    const out: HTMLElement[] = [];
    const into: HTMLElement[] = [];
    if (openDial && openDial !== dial) {
      const was = parts(openDial);
      out.push(was.choices);
      into.push(was.value);
      openDial.removeAttribute('data-open');
      was.face.setAttribute('aria-expanded', 'false');
    }
    closeReview(out, into);
    const now = parts(dial);
    out.push(now.value);
    into.push(now.choices);
    dial.setAttribute('data-open', '');
    now.face.setAttribute('aria-expanded', 'true');
    openDial = dial;
    morph(out, into, () => keepInView(dial));
    keepInView(dial);
    (now.radios.find((r) => r.getAttribute('aria-checked') === 'true') ?? now.radios[0])?.focus({ preventScroll: true });
  }

  function fold(focusFace = false): void {
    const dial = openDial;
    if (!dial) return;
    const { face, value, choices } = parts(dial);
    openDial = null;
    dial.removeAttribute('data-open');
    face.setAttribute('aria-expanded', 'false');
    show();
    morph([choices], [value]);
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
    if (openDial) {
      const was = parts(openDial);
      out.push(was.choices);
      into.push(was.value);
      openDial.removeAttribute('data-open');
      was.face.setAttribute('aria-expanded', 'false');
      openDial = null;
      show();
    }
    const now = view(showing === 'saved' ? 'idle' : showing);
    if (now) out.push(now);
    if (said && !said.hidden) out.push(said);
    const coming = view(next);
    if (coming) into.push(coming);
    showing = next;
    morph(out, into, () => keepInView(review));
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
        chip.textContent = 'Certified';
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
        // The stub sets the value as the click goes on up; the dial shows it now, and folds.
        const dial = radio.closest<HTMLElement>('[data-dock-dial]');
        for (const r of dial ? parts(dial).radios : []) r.setAttribute('aria-checked', String(r === radio));
        if (dial) wear(dial, radio);
        fold(true);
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
      if (event.target instanceof Node && dock!.contains(event.target)) return;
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

  /* ------------------------------------------------------------------ label */

  // The bar's words. The label names what the pointer is on, or what the keyboard has reached,
  // and stands over the middle of it. It waits a moment before it first comes up, then follows.
  const tip = document.querySelector<HTMLElement>('[data-dock-tipper]');
  let tipTimer = 0;
  let at: { x: number; y: number } | null = null;
  const named = (from: EventTarget | Element | null): HTMLElement | null => {
    const el = from instanceof Element ? from.closest<HTMLElement>('[data-dock-tip]') : null;
    return el && dock!.contains(el) ? el : null;
  };

  function tipOn(el: HTMLElement): void {
    if (!tip) return;
    clearTimeout(tipTimer);
    const up = (): void => {
      const fresh = !tip.hasAttribute('data-on');
      tip.textContent = el.dataset.dockTip ?? '';
      const box = el.getBoundingClientRect();
      const wide = tip.offsetWidth;
      const x = Math.min(Math.max(box.left + box.width / 2 - wide / 2, 8), innerWidth - wide - 8);
      tip.toggleAttribute('data-fresh', fresh);
      tip.style.setProperty('--x', `${Math.round(x)}px`);
      if (fresh) void tip.offsetWidth;
      tip.removeAttribute('data-fresh');
      tip.setAttribute('data-on', '');
    };
    if (tip.hasAttribute('data-on')) up();
    else tipTimer = window.setTimeout(up, TIP_MS);
  }

  function untip(): void {
    clearTimeout(tipTimer);
    tip?.removeAttribute('data-on');
  }

  /** After the bar has changed shape: what is under the pointer now, or what has the keyboard. */
  function retip(): void {
    const under = at ? named(document.elementFromPoint(at.x, at.y)) : null;
    const focused = document.activeElement instanceof HTMLElement && document.activeElement.matches(':focus-visible') ? named(document.activeElement) : null;
    const el = under ?? focused;
    if (el) tipOn(el);
    else untip();
  }

  dock.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      at = { x: event.clientX, y: event.clientY };
    },
    { passive: true, signal },
  );
  dock.addEventListener(
    'pointerover',
    (event) => {
      if (event.pointerType === 'touch' || running.length) return;
      at = { x: event.clientX, y: event.clientY };
      const el = named(event.target);
      if (el) tipOn(el);
      else untip();
    },
    { signal },
  );
  dock.addEventListener(
    'pointerleave',
    () => {
      at = null;
      untip();
    },
    { signal },
  );
  dock.addEventListener(
    'focusin',
    (event) => {
      const el = named(event.target);
      if (el && !running.length && el.matches(':focus-visible')) tipOn(el);
    },
    { signal },
  );
  dock.addEventListener(
    'focusout',
    () => {
      if (!at) untip();
    },
    { signal },
  );
  addEventListener('scroll', untip, { passive: true, signal });

  // The values, from wherever they are set: the dock, the sandbox, a navigation.
  const watch = new MutationObserver(show);
  watch.observe(html, { attributes: true, attributeFilter: WATCHED });
  show();

  stop = () => {
    clearTimeout(tipTimer);
    untip();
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
