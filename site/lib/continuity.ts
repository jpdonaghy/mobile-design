import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from 'astro:transitions/client';
import { fieldPosition, openField, placeField, type FieldPosition } from '../../chrome/scripts/field.ts';
import { journey, prepareInk } from './flight.js';
import { loadPrint } from './presentation.ts';
import { milliseconds, onMotionStop, still } from './choreography.ts';

type Visit = { from: string; parent: number; position: FieldPosition };
type Crossing = { visit: Visit; returning: boolean; motion: boolean; signal: AbortSignal };

const root = document.documentElement;
const field = document.querySelector<HTMLElement>('[data-gallery-field]')!;
const back = document.querySelector<HTMLButtonElement>('[data-search-return]')!;
const dialog = field.querySelector<HTMLDialogElement>('dialog')!;
const cardFor = (href: string) => [...dialog.querySelectorAll<HTMLAnchorElement>('a[data-tile]')].find(a => a.getAttribute('href') === href);
function printFor(card: HTMLElement) {
  const host = card.querySelector<HTMLElement>('[data-tile-host]');
  return host && loadPrint(host);
}
const stage = () => document.querySelector<HTMLElement>('[data-room-view="stage"], .ft-phone__view');
const index = (): number => history.state?.index ?? 0;

// Astro owns the history entries. Associate a small, in-memory search position
// with each destination. Never write the query to a URL or retain a page host.
const visits = new Map<number, Visit>();
let here: Visit | undefined;
let pending: Crossing | undefined;
let active: ReturnType<typeof journey> | undefined;
let generation = 0;

function release() {
  active?.finish();
  active = undefined;
  field.inert = false;
  delete root.dataset.fieldTransit;
  field.querySelector('[data-field-lift]')?.removeAttribute('data-field-lift');
}

function stageField(phase: string) {
  field.inert = true;
  root.dataset.fieldTransit = phase;
}

// The view tells us where to put the drawing before its first full paint.
// A missing engine or an undecoded print must never block navigation.
function waitForSlot(host: HTMLElement, signal: AbortSignal) {
  if (host.dataset.lit || host.hasAttribute('data-aura-ready') || signal.aborted) return;
  return new Promise<void>(resolve => {
    const timer = window.setTimeout(done, 600);
    const observer = new MutationObserver(done);
    function done() {
      clearTimeout(timer);
      observer.disconnect();
      signal.removeEventListener('abort', done);
      resolve();
    }
    observer.observe(host, { attributes: true, attributeFilter: ['data-aura-ready', 'data-lit'] });
    signal.addEventListener('abort', done, { once: true });
  });
}

async function play(visit: Visit, returning: boolean, signal: AbortSignal) {
  const ticket = generation;
  stageField(returning ? 'return' : 'prepare');
  try {
    const card = placeField(visit.position);
    const mark = card?.querySelector<HTMLElement>('[data-tile-label]');
    const main = document.querySelector<HTMLElement>('.demo-main')!;
    const title = main.querySelector<HTMLElement>('h1:not(.demo-unseen)');
    if (!card || !mark || !title || !title.offsetHeight) return;
    const host = stage();
    const phone = host?.closest<HTMLElement>('.room-phone__card, .ft-phone');
    const visible = phone && phone.getBoundingClientRect().top < innerHeight * .72;
    const image = printFor(card);
    const slot = !returning && visible && host ? waitForSlot(host, signal) : undefined;
    if (image && !image.complete) {
      await Promise.race([image.decode().catch(() => {}), new Promise(resolve => setTimeout(resolve, 100))]);
    }
    await slot;
    if (ticket !== generation || signal.aborted || still() || !card.isConnected || !image?.naturalWidth || scrollY > 8) return;
    // On a phone the surrounding controls settle one beat after the artwork.
    const enter = milliseconds('route-enter') + (visible ? milliseconds('stagger') : 0);
    const exit = milliseconds(visible ? 'route-enter' : 'route-exit');
    if (!(enter > 0 && exit > 0 && Number.isFinite(enter + exit))) return;
    root.dataset.fieldTransit = returning ? 'return' : 'open';
    const trip = journey({
      card, mark, main, host, title, phone: visible ? phone : null, timing: { enter, exit },
      sky: field.querySelector('[data-field-veil]'),
      layer: field.querySelector('[data-field-flight]'),
      controls: document.querySelectorAll('.gc-masthead > :not([hidden], [popover])'),
      bars: dialog.querySelectorAll('[data-field-bar], [data-field-groups]'),
      info: main.querySelectorAll('.room-words > :not(h1), .room-phone__side, .room-phone__aura, .dock, .ft__head > :not(h1), .ft__screens > li:not(:first-child)'),
    }, returning);
    active = trip;
    card.removeAttribute('data-field-lift');
    await trip.done;
  } catch (error) {
    console.warn('Skipping the search animation', error);
  } finally {
    if (ticket === generation) {
      if (returning) stageField('covered');
      else release();
    }
  }
}

async function reverse(visit: Visit, signal: AbortSignal) {
  const ticket = generation;
  if (active) {
    const trip = active;
    stageField('return');
    trip.reverse();
    await trip.done;
    if (ticket === generation) stageField('covered');
  } else if (root.dataset.fieldTransit !== 'prepare') await play(visit, true, signal);
}

function prepare(event: TransitionBeforePreparationEvent) {
  const { from, to, signal, navigationType } = event;
  if (event.defaultPrevented) return;
  generation++;
  pending = undefined;
  const returning = navigationType === 'traverse' && here && here.parent === index() && here.from === to.pathname;
  if (returning && here) {
    const visit = here;
    const motion = !still() && !dialog.open && scrollY <= 8;
    pending = { visit, returning: true, motion, signal };
    if (motion) {
      const load = event.loader;
      event.loader = async () => { await Promise.all([load(), reverse(visit, signal)]); };
    } else release();
  } else {
    release();
    if (!dialog.open || to.href === from.href) return;
    // Saved designs share one editor path. Prefer the exact tile before
    // trying a page whose own controls may have updated its query string.
    const previous = navigationType === 'traverse' ? visits.get(index()) : undefined;
    const position = previous?.position ?? fieldPosition(to.pathname + to.search) ??
      (to.search ? fieldPosition(to.pathname) : undefined);
    if (!position) return;
    const card = cardFor(position.href);
    const motion = !still() && !!card;
    if (motion) {
      card.dataset.fieldLift = '';
      const image = printFor(card);
      if (image?.naturalWidth) prepareInk(image);
    }
    const visit = previous ?? { from: from.pathname, parent: index(), position };
    pending = { visit, returning: false, motion, signal };
  }
  const cancel = () => {
    if (pending?.signal === signal) {
      generation++;
      release();
      pending = undefined;
    }
  };
  signal.addEventListener('abort', cancel, { once: true });
  // The editor can veto navigation later in this same event dispatch.
  queueMicrotask(() => { if (event.defaultPrevented) cancel(); });
}

function swap(event: TransitionBeforeSwapEvent) {
  // Only a committed push replaces the forward branch. The editor can
  // cancel a request while the user decides whether to keep a draft.
  if (event.navigationType === 'push') {
    for (const key of visits.keys()) if (key > index()) visits.delete(key);
  }
  if (!pending || pending.signal !== event.signal) return;
  event.viewTransition.ready.catch(() => {});
  event.viewTransition.skipTransition();
  if (pending.returning || !pending.motion) return;
  event.newDocument.documentElement.dataset.fieldTransit = 'prepare';
  field.inert = true;
}

async function arrive() {
  const ticket = generation;
  const crossing = pending;
  pending = undefined;
  // The field, pager and artwork each have their own page-load listeners.
  await Promise.resolve();
  if (ticket !== generation) return;
  if (crossing && !crossing.returning) {
    visits.set(index(), crossing.visit);
    if (visits.size > 32) visits.delete(visits.keys().next().value!);
  }
  here = visits.get(index());
  if (here?.position.href.split('?')[0] !== location.pathname) here = undefined;
  back.hidden = !here;
  if (!crossing) return;
  const { visit, returning, motion, signal } = crossing;
  if (returning) {
    release();
    openField(undefined, visit.position);
    return;
  }
  // The illustrations show On and Rated, the second variants in these rooms.
  const specimen = stage()?.dataset.specimen;
  if (specimen === 'switch' || specimen === 'rating') {
    document.dispatchEvent(new CustomEvent('room:go', { detail: { id: specimen === 'switch' ? 'on' : 'rated' } }));
  }
  if (motion && !still() && scrollY <= 8) await play(visit, false, signal);
  else release();
  if (ticket === generation && document.activeElement === document.body) back.focus({ preventScroll: true });
}

function returnToSearch() {
  if (here && !pending && !dialog.open) history.back();
}

function interruptEntry() {
  if (pending || !field.inert) return;
  generation++;
  release();
}

// The standalone comparison has its own field and replay controls.
if (!root.hasAttribute('data-continuity')) {
  // Reopening search can interrupt both the live animation and a pending
  // wait for the first frame. Restore the field before showModal takes focus.
  dialog.addEventListener('field:opening', interruptEntry);
  back.addEventListener('click', returnToSearch);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.repeat || event.isComposing || !here ||
        document.querySelector('dialog[open], :popover-open') ||
        (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]'))) return;
    returnToSearch();
  });
  document.addEventListener('astro:before-preparation', event => prepare(event as TransitionBeforePreparationEvent));
  document.addEventListener('astro:before-swap', event => swap(event as TransitionBeforeSwapEvent));
  document.addEventListener('astro:page-load', arrive);
  addEventListener('resize', () => active?.finish(), { passive: true });
  onMotionStop(() => {
    if (active) active.finish();
    else if (still() && root.dataset.fieldTransit === 'prepare') {
      interruptEntry();
      if (here && document.activeElement === document.body) back.focus({ preventScroll: true });
    }
  });
}
