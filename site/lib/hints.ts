import { reveal, still } from './choreography.ts';

// These controls already have accessible names. Their single visual label
// travels between nearby controls and starts afresh on a different surface.
const selector = [
  '[data-dock-tip]', '[data-hint]', '[data-glyph]', '[data-step]', '[data-look]',
  '.phone-nav', '.gc-masthead [data-toggle]', '.gc-masthead [data-search-trigger]',
].join(',');
const owner = (target: EventTarget | null) => target instanceof Element ? target.closest<HTMLElement>(selector) : null;
let current: HTMLElement | null = null;
let timer = 0;
let tip: HTMLElement | undefined;

function label(control: HTMLElement) {
  if (control.matches('[disabled], [aria-disabled=true], [data-dock-moving] *, [hidden], [hidden] *')) return;
  // Only the compact forms of the section navigation and search need labels.
  if (control.matches('[data-look], [data-search-trigger]') && control.querySelector<HTMLElement>('span')?.offsetWidth) return;
  return control.dataset.dockTip || control.dataset.hint || control.dataset.glyph ||
    control.querySelector('.gc-search-trigger__label')?.textContent ||
    control.getAttribute('aria-label') || control.textContent?.trim();
}

export function hideHint() {
  clearTimeout(timer);
  current = null;
  tip?.removeAttribute('data-on');
}

function present(control: HTMLElement, text: string) {
  if (!control.isConnected || !control.offsetWidth || control.matches(':disabled, [aria-disabled=true]') || control.closest('[data-dock-moving]') ||
      document.querySelector('dialog[open], .presentation-picker:popover-open')) return hideHint();
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'gallery-hint';
    tip.setAttribute('aria-hidden', 'true');
    tip.append(document.createElement('span'));
    document.body.append(tip);
  }
  const word = tip.firstElementChild as HTMLElement;
  const box = control.getBoundingClientRect();
  const group = control.closest('[data-dock], .ex-icon-grid, .gc-masthead, .gc-pager, [data-map]') ?? control;
  const anchor = control.closest('[data-dock]')?.getBoundingClientRect() ?? box;
  const follow = tip.hasAttribute('data-on') && current && group.contains(current);
  word.textContent = text;
  const width = word.offsetWidth;
  const x = Math.max(8, Math.min(innerWidth - width - 8, box.left + (box.width - width) / 2));
  const above = anchor.top > tip.offsetHeight + 18 && !control.closest('.gc-masthead');
  const y = above ? anchor.top - tip.offsetHeight - 9 : anchor.bottom + 9;
  if (!follow) tip.setAttribute('data-place', '');
  tip.style.width = width + 'px';
  tip.style.setProperty('--hint-x', Math.round(x) + 'px');
  tip.style.setProperty('--hint-y', Math.round(y) + 'px');
  tip.style.setProperty('--hint-direction', above ? '1' : '-1');
  if (!follow) {
    tip.removeAttribute('data-on');
    if (!still()) void tip.offsetWidth;
    tip.removeAttribute('data-place');
  }
  tip.setAttribute('data-on', '');
  if (follow) reveal(word, 'label');
  current = control;
}

function request(control: HTMLElement | null, keyboard = false) {
  clearTimeout(timer);
  const text = control && label(control);
  if (!control || !text) {
    // Bridge the gap between neighbouring icons without flashing the label.
    if (current) timer = window.setTimeout(hideHint, 70);
    return;
  }
  if (current === control && tip?.textContent === text) return;
  if (keyboard || current || control.closest('[data-map]')) present(control, text);
  else timer = window.setTimeout(() => present(control, text), 320);
}

export function resumeHints(dock: HTMLElement) {
  if (!dock.isConnected) return;
  const key = dock.querySelector<HTMLElement>('[data-dock-tip]:focus-visible');
  request(key ?? dock.querySelector<HTMLElement>('[data-dock-tip]:hover'), !!key);
}

document.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch') return;
  const next = owner(event.target);
  if (next && next !== owner(event.relatedTarget)) request(next);
});
document.addEventListener('pointerout', event => {
  if (owner(event.target) && !owner(event.relatedTarget)) request(null);
});
document.addEventListener('focusin', event => {
  if (event.target instanceof Element && event.target.matches(':focus-visible')) request(owner(event.target), true);
});
document.addEventListener('focusout', event => {
  if (current === event.target && !owner(event.relatedTarget)) hideHint();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') hideHint(); });
document.addEventListener('pointerdown', hideHint, true);
document.addEventListener('click', hideHint, true);
document.addEventListener('scroll', hideHint, {capture:true, passive:true});
window.addEventListener('resize', hideHint);
window.addEventListener('blur', hideHint);
document.addEventListener('astro:before-swap', () => {
  hideHint();
  tip?.remove();
  tip = undefined;
});
