/** Short responses to a change in the gallery. The application inside the phone
 * owns its own motion. Never snapshot its pixels or allocate a second view. */
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => reduced.matches || document.documentElement.dataset.motion === 'reduced' || document.hidden;

export function milliseconds(name: string, family: 'aura' | 'chrome' = 'aura'): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue('--' + family + '-' + name).trim();
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000);
}

// One interruptible reveal per element. A rapid second input starts at the
// current opacity, so skimming a list never sends the preview back to zero.
const active = new Map<Element, Animation>();
export function play(el: Element, frames: Keyframe[], timing: KeyframeAnimationOptions) {
  const previous = active.get(el);
  previous?.cancel();
  if (still() || !el.isConnected) return;
  const animation = el.animate(frames, timing);
  active.set(el, animation);
  const done = () => { if (active.get(el) === animation) active.delete(el); };
  animation.oncancel = animation.onfinish = done;
}

export function reveal(el: Element | null | undefined, kind: 'label' | 'content' | 'screen' = 'content') {
  if (!el) return;
  const previous = active.get(el);
  // A key event can arrive before the browser delivers the media change event.
  if (still() || !el.isConnected) {
    previous?.cancel();
    return;
  }
  const start = kind === 'screen' ? .66 : kind === 'label' ? .38 : .22;
  const from = previous ? Math.max(start, Number(getComputedStyle(el).opacity)) : start;
  const frames: Keyframe[] = [{opacity:from}, {opacity:1}];
  if (kind !== 'screen') {
    const travel = kind === 'label' ? 'var(--aura-action-menu-enter-rise)' : 'var(--aura-step-travel)';
    frames[0]!.translate = previous ? getComputedStyle(el).translate : '0 ' + travel;
    frames[1]!.translate = '0 0';
  }
  play(el, frames, {
    duration: milliseconds(kind === 'content' ? 'step-reveal' : 'dur-reveal'),
    easing: getComputedStyle(document.documentElement).getPropertyValue('--aura-settle').trim(),
  });
}

// The light sits in the list's scrolling coordinate space. Moving the mouse or
// the keyboard changes only its destination, never the links or their hit boxes.
export function followRow(list: HTMLElement, row: HTMLElement) {
  const y = row.offsetTop + 'px';
  const height = row.offsetHeight + 'px';
  if (list.style.getPropertyValue('--row-y') !== y) list.style.setProperty('--row-y', y);
  if (list.style.getPropertyValue('--row-h') !== height) list.style.setProperty('--row-h', height);
}

/** Longer interactions also need to settle when motion is turned off mid-flight. */
const interruptions = new EventTarget();
export function onMotionStop(stop: () => void, signal?: AbortSignal): void {
  interruptions.addEventListener('stop', stop, {signal});
}

function finish() {
  for (const animation of active.values()) animation.cancel();
  active.clear();
  interruptions.dispatchEvent(new Event('stop'));
}
reduced.addEventListener('change', finish);
document.addEventListener('visibilitychange', finish);
new MutationObserver(() => { if (still()) finish(); })
  .observe(document.documentElement, {attributes:true, attributeFilter:['data-motion']});

// A warm view goes straight to its first frame. A genuinely slow first paint
// gets a single, small status in the well, only while the well is on screen.
let dispose: (() => void) | undefined;
function watchPreviews() {
  dispose?.();
  const hosts = document.querySelectorAll<HTMLElement>(
    '[data-room-view=stage], .devices [data-inspectable], .wild-screen [data-inspectable]',
  );
  if (!hosts.length) return;
  const delay = milliseconds('wait-delay');
  const waiting = new Map<HTMLElement, number>();
  const controller = new AbortController();
  function clear(host: HTMLElement) {
    clearTimeout(waiting.get(host));
    waiting.delete(host);
    host.removeAttribute('aria-busy');
    host.querySelector('.preview-wait')?.remove();
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const host = entry.target as HTMLElement;
      if (!entry.isIntersecting || host.hasAttribute('data-aura-ready')) {
        clear(host);
        continue;
      }
      if (waiting.has(host)) continue;
      host.setAttribute('aria-busy', 'true');
      waiting.set(host, window.setTimeout(() => {
        if (host.hasAttribute('data-aura-ready') || !host.isConnected) return;
        const status = document.createElement('span');
        status.className = 'preview-wait';
        status.setAttribute('role', 'status');
        status.textContent = 'Loading preview';
        host.append(status);
      }, delay));
    }
  });
  for (const host of hosts) {
    if (host.hasAttribute('data-aura-ready')) continue;
    observer.observe(host);
    host.addEventListener('aura:ready', () => {
      const slow = host.querySelector('.preview-wait');
      observer.unobserve(host);
      clear(host);
      if (slow) reveal(host.querySelector('[data-aura-surface]'), 'screen');
    }, {once:true, signal:controller.signal});
  }
  dispose = () => {
    controller.abort();
    observer.disconnect();
    for (const host of waiting.keys()) clear(host);
    dispose = undefined;
  };
}

document.addEventListener('astro:before-swap', () => { finish(); dispose?.(); });
document.addEventListener('astro:page-load', watchPreviews);
