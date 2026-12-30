// Selection belongs to the page. Follow its committed state, including a new
// section reached by scrolling, a native radio change, or a restored URL.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const selected = '[aria-pressed=true], [aria-current]:not([aria-current=false]), label:has(input:checked)';

const choices = ':scope > button:not([hidden], :disabled)';

// Buttons share a tab stop. Links and radio inputs keep native navigation.
export function choiceKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
      !(event.target instanceof HTMLButtonElement)) return;
  const group = event.currentTarget;
  if (!(group instanceof HTMLElement)) return;
  const buttons = [...group.querySelectorAll<HTMLButtonElement>(choices)];
  const at = buttons.indexOf(event.target);
  if (at < 0) return;
  const rtl = getComputedStyle(group).direction === 'rtl';
  let next: number;
  if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = buttons.length - 1;
  else if (event.key === 'ArrowDown' || event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) next = (at + 1) % buttons.length;
  else if (event.key === 'ArrowUp' || event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) next = (at - 1 + buttons.length) % buttons.length;
  else return;
  event.preventDefault();
  const target = buttons[next]!;
  target.focus();
  if (!target.matches(selected)) target.click();
}

class AuraSegments extends HTMLElement {
  private thumb = document.createElement('i');
  private active?: HTMLElement;
  private box = '';
  private slide?: Animation;
  private resize = new ResizeObserver(() => this.sync());
  private changes = new MutationObserver(records => {
    if (records.every(record => record.target === this.thumb)) return;
    if (records.some(record => record.type === 'childList')) this.observeItems();
    this.sync();
  });

  connectedCallback() {
    // The selected label paints the fallback until the real thumb takes
    // over. Measure its resting state before enabling label transitions.
    this.removeAttribute('data-segment-ready');
    this.thumb.setAttribute('aria-hidden', 'true');
    this.thumb.dataset.segmentThumb = '';
    // A restored or cloned track may already contain its decorative layer.
    this.querySelector(':scope > [data-segment-thumb]')?.remove();
    this.changes.observe(this, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['aria-pressed', 'aria-current', 'hidden', 'disabled', 'checked', 'dir'],
    });
    this.changes.observe(document.documentElement, { attributes: true, attributeFilter: ['dir', 'data-motion'] });
    this.addEventListener('change', this.sync);
    this.addEventListener('keydown', choiceKeydown);
    reduced.addEventListener('change', this.sync);
    this.observeItems();
    this.sync();
  }

  disconnectedCallback() {
    this.changes.disconnect();
    this.resize.disconnect();
    this.removeEventListener('change', this.sync);
    this.removeEventListener('keydown', choiceKeydown);
    reduced.removeEventListener('change', this.sync);
    this.slide?.cancel();
    this.active = undefined;
  }

  private observeItems() {
    if (this.thumb.parentElement !== this) this.append(this.thumb);
    this.resize.disconnect();
    this.resize.observe(this);
    for (const child of this.children) if (child !== this.thumb) this.resize.observe(child);
  }

  private buttons() {
    return [...this.querySelectorAll<HTMLButtonElement>(choices)];
  }

  private sync = () => {
    const buttons = this.buttons();
    const target = [...this.children].find((item): item is HTMLElement =>
      item instanceof HTMLElement && !item.hidden && item.matches(selected));
    const stop = buttons.find(button => button === target) ?? buttons[0];
    for (const button of buttons) {
      const index = button === stop ? 0 : -1;
      if (button.tabIndex !== index) button.tabIndex = index;
    }
    const calm = reduced.matches || document.documentElement.dataset.motion === 'reduced';
    if (calm) this.slide?.cancel();
    if (!target || !target.offsetWidth || !target.offsetHeight) {
      this.slide?.cancel();
      this.active = undefined;
      if (!this.thumb.hidden) this.thumb.hidden = true;
      return;
    }

    // Set the new resting box once. When interrupted, start from the actual
    // on-screen rectangle of the moving thumb, never the last destination.
    const next = target.getBoundingClientRect();
    const track = this.getBoundingClientRect();
    const x = next.left - track.left - this.clientLeft + this.scrollLeft;
    const y = next.top - track.top - this.clientTop + this.scrollTop;
    const box = `left:${x}px;top:${y}px;width:${next.width}px;height:${next.height}px`;
    if (target === this.active && this.box === box) return;
    const from = this.active && this.active !== target && !calm && this.thumb.getBoundingClientRect();
    this.slide?.cancel();
    this.active = target;
    this.thumb.hidden = false;
    this.box = box;
    this.thumb.style.cssText = box;
    // A hidden track may only get its first selection after navigation.
    if (!this.hasAttribute('data-segment-ready')) this.dataset.segmentReady = '';
    if (!from || !from.width || !from.height) return;
    const style = getComputedStyle(this);
    const duration = parseFloat(style.getPropertyValue('--aura-segmented-control-thumb'));
    if (!duration) return;
    const dx = from.left - next.left, dy = from.top - next.top;
    this.slide = this.thumb.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${from.width/next.width},${from.height/next.height})` },
      { transform: 'none' },
    ], {
      duration, easing: style.getPropertyValue('--aura-decelerate').trim() || 'ease-out',
    });
  };
}

if (!customElements.get('aura-segments')) customElements.define('aura-segments', AuraSegments);
