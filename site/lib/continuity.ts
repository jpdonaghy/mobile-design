import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from 'astro:transitions/client';
import { fieldPosition, openField, placeField, type FieldPosition } from '../../chrome/scripts/field.ts';
import { journey, prepareInk } from './flight.js';
import { loadPrint } from './presentation.ts';

type Visit = { from: string; parent: number; position: FieldPosition };
type Crossing = { visit: Visit; returning: boolean; motion: boolean; signal: AbortSignal };

const root = document.documentElement;
const field = document.querySelector<HTMLElement>('[data-gallery-field]')!;
const back = document.querySelector<HTMLButtonElement>('[data-search-return]')!;
const dialog = field.querySelector<HTMLDialogElement>('dialog')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => reduced.matches || root.dataset.motion === 'reduced' || document.hidden;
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
    if (ticket !== generation || signal.aborted || calm() || !card.isConnected || !image?.naturalWidth || scrollY > 8) return;
    root.dataset.fieldTransit = returning ? 'return' : 'open';
    const trip = journey({
      card, mark, main, host, title, phone: visible ? phone : null,
      sky: field.querySelector('[data-field-veil]'),
      layer: field.querySelector('[data-field-flight]'),
      trigger: document.querySelector('.gc-masthead [data-search-trigger]'),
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
  generation++;
  pending = undefined;
  // A new push replaces the forward branch, even if its URL matches an old visit.
  if (navigationType === 'push') {
    for (const key of visits.keys()) if (key > index()) visits.delete(key);
  }
  const returning = navigationType === 'traverse' && here && here.parent === index() && here.from === to.pathname;
  if (returning && here) {
    const visit = here;
    const motion = !calm() && !dialog.open && scrollY <= 8;
    pending = { visit, returning: true, motion, signal };
    if (motion) {
      const load = event.loader;
      event.loader = async () => { await Promise.all([load(), reverse(visit, signal)]); };
    } else release();
  } else {
    release();
    if (to.pathname === from.pathname || !dialog.open) return;
    const position = fieldPosition(to.pathname);
    if (!position) return;
    const card = cardFor(position.href);
    const motion = !calm() && !!card;
    if (motion) {
      card.dataset.fieldLift = '';
      const image = printFor(card);
      if (image?.naturalWidth) prepareInk(image);
    }
    const previous = navigationType === 'traverse' ? visits.get(index()) : undefined;
    const visit = previous ?? { from: from.pathname, parent: index(), position };
    pending = { visit, returning: false, motion, signal };
  }
  signal.addEventListener('abort', () => {
    if (pending?.signal === signal) {
      generation++;
      release();
      pending = undefined;
    }
  }, { once: true });
}

function swap(event: TransitionBeforeSwapEvent) {
  if (!pending || pending.signal !== event.signal) return;
  event.viewTransition.ready.catch(() => {});
  event.viewTransition.skipTransition();
  if (pending.returning || !pending.motion) return;
  event.newDocument.documentElement.dataset.fieldTransit = 'prepare';
  field.inert = true;
  // Reuse the existing lazy-view observer. Only the live stage needs to
  // render during the trip; its variants can borrow views after it lands.
  for (const el of event.newDocument.querySelectorAll('[data-room-view="tile"]')) el.setAttribute('data-aura-lazy', '');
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
  if (here?.position.href !== location.pathname) here = undefined;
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
  if (motion && !calm() && scrollY <= 8) await play(visit, false, signal);
  else release();
  if (ticket === generation && document.activeElement === document.body) back.focus({ preventScroll: true });
}

function returnToSearch() {
  if (here && !pending && !dialog.open) history.back();
}

// The standalone comparison has its own field and replay controls.
if (!root.hasAttribute('data-continuity')) {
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) active?.finish(); });
  reduced.addEventListener('change', () => { if (calm()) active?.finish(); });
}
