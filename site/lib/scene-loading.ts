/**
 * A component page has one live Stage, then rows of real Flutter phones.
 * Watch each phone, since a sticky row can span many screens in either axis.
 * Mount at most one new phone per frame. Retain visited views for their local
 * state, but stop their tickers and defer appearance changes while away.
 */
export function watchScenes(hosts: HTMLElement[], signal: AbortSignal, attach: (batch: HTMLElement[]) => void) {
  const eager = hosts.filter(host => !host.hasAttribute('data-aura-lazy'));
  attach(eager);
  const stage = hosts.find(host => host.dataset.roomView === 'stage');
  if (!stage) {
    // Feature pages have no reel or navigation intent.
    const observer = new IntersectionObserver(entries => {
      if (signal.aborted) return;
      const batch = entries.filter(entry => entry.isIntersecting).map(entry => entry.target as HTMLElement);
      for (const host of batch) observer.unobserve(host);
      if (batch.length) attach(batch);
    }, { rootMargin: '300px 0px' });
    for (const host of hosts) if (host.hasAttribute('data-aura-lazy')) observer.observe(host);
    signal.addEventListener('abort', () => observer.disconnect());
    return;
  }

  const visible = new Set<HTMLElement>();
  const near = new Set<HTMLElement>();
  let destination: HTMLElement[] = [];
  let frame = 0;
  let approaching = false;
  let lastY = scrollY;
  window.addEventListener('scroll', () => {
    // Follow continuous scrolling, never the intervening rows on a jump.
    const moving = scrollY > 0 && Math.abs(scrollY - lastY) < innerHeight / 2;
    lastY = scrollY;
    if (moving !== approaching) {
      approaching = moving;
      schedule();
    }
  }, { signal, passive: true });

  window.addEventListener('scrollend', () => {
    approaching = false;
    schedule();
  }, { signal });

  function schedule() {
    frame ||= requestAnimationFrame(update);
  }

  function update() {
    frame = 0;
    const wanted = new Set([...destination, ...visible]);
    if (approaching && !destination.length) {
      for (const host of near) wanted.add(host);
    }
    for (const host of hosts) {
      // Never pause a new surface before Flutter announces its first frame.
      if (host.hasAttribute('data-aura-ready')) host.toggleAttribute('data-aura-paused', !wanted.has(host));
    }
    for (const host of wanted) {
      if (host.querySelector('[data-aura-surface]')) continue;
      attach([host]);
      schedule();
      break;
    }
  }

  function watch(set: Set<HTMLElement>, margin: number) {
    const observer = new IntersectionObserver(entries => {
      if (signal.aborted) return;
      for (const entry of entries) {
        const host = entry.target as HTMLElement;
        if (entry.isIntersecting && entry.intersectionRatio > 0) set.add(host);
        else set.delete(host);
      }
      schedule();
    }, { rootMargin: margin + 'px 0px', threshold: 0.001 });
    for (const host of hosts) observer.observe(host);
    signal.addEventListener('abort', () => observer.disconnect());
  }
  watch(visible, 0);
  watch(near, 300);

  // For a direct jump, the track is still at its old position. Use the
  // requested stop, including the first Avoid card halfway through a row.
  document.addEventListener('aura:prepare', event => {
    const target = event.target;
    destination = [];
    if (target instanceof Element) {
      const reel = target.closest('[data-reel]');
      if (reel) {
        const centre = Math.max(0, [...reel.querySelectorAll('.reel__stop')].indexOf(target));
        const items = reel.querySelectorAll('[data-reel-item]');
        for (const offset of [0, 1, -1, 2, -2]) {
          const host = items[centre + offset]?.querySelector<HTMLElement>('[data-aura-view]');
          if (host) destination.push(host);
        }
      } else {
        const host = target.querySelector<HTMLElement>('[data-aura-view]');
        if (host) destination.push(host);
      }
    }
    if (!destination.length) {
      schedule();
      return;
    }
    // Start the centre before native scrolling consumes its first frame.
    cancelAnimationFrame(frame);
    update();
  }, { signal });
  document.addEventListener('aura:ready', schedule, { signal });

  // After a quiet spell on Stage, prepare just the next phone. It will
  // pause on readiness and keep the first input and appearance changes cheap.
  const next = hosts.find(host => host.dataset.roomView === 'tile');
  let timer = 0;
  const pressed = new Set<number>();
  function idle() {
    clearTimeout(timer);
    // Reading scrollY during pointer release can force a layout before
    // the click handler. The timer checks the live position before mounting.
    if (pressed.size || !next || !stage?.hasAttribute('data-aura-ready') || next.querySelector('[data-aura-surface]') ||
        lastY || destination.length) return;
    timer = window.setTimeout(() => {
      if (!scrollY && !document.hidden && !destination.length && !signal.aborted &&
          !document.querySelector('.is-theming, [data-dock-moving], [data-travel]')) attach([next]);
    }, 1000);
  }
  document.addEventListener('aura:ready', event => {
    if (event.target === stage) idle();
  }, { signal });
  // A held switch or a long drag is still an interaction. Start the quiet
  // interval after release, even when Flutter consumes the pointer event.
  const input = { signal, passive: true, capture: true };
  document.addEventListener('pointerdown', event => {
    pressed.add(event.pointerId);
    clearTimeout(timer);
  }, input);
  function release(event: PointerEvent) {
    pressed.delete(event.pointerId);
    idle();
  }
  document.addEventListener('pointerup', release, input);
  document.addEventListener('pointercancel', release, input);
  window.addEventListener('blur', () => {
    pressed.clear();
    clearTimeout(timer);
  }, { signal });
  window.addEventListener('focus', idle, { signal });
  document.addEventListener('keydown', idle, input);
  document.addEventListener('wheel', idle, input);
  signal.addEventListener('abort', () => clearTimeout(timer));
  signal.addEventListener('abort', () => cancelAnimationFrame(frame));
}
