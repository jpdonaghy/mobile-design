import { milliseconds, still } from '../choreography.ts';

// Short moves follow the actual scroll track. For a distant chapter, move
// only the visible endpoints and cross the intervening lazy views in one step.
// The fixed dock, the masthead and the artwork never leave the canvas.
export function sectionTravel(nav, signal, go) {
  const panels = [...document.querySelectorAll('main :is(.room-stage, .reel__stage, [data-xv-pin], .wild, .cp-foot)')];
  const root = document.documentElement;
  const style = getComputedStyle(root);
  const curve = name => style.getPropertyValue('--aura-' + name).trim();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let pending, running = [], warmup = 0, preparing;

  // Both keyboard and pointer navigation identify the exact destination.
  // Clear the previous queue even when the replacement has no live views.
  function prepare(target) {
    if (preparing === target) return;
    preparing = target;
    (target ?? document).dispatchEvent(new Event('aura:prepare', {bubbles:true}));
  }

  function clear() {
    prepare();
    stopAnimations();
  }

  function stopAnimations() {
    cancelAnimationFrame(warmup);
    warmup = 0;
    if (!nav.hasAttribute('data-travel')) return;
    for (const animation of running) animation.cancel();
    running = [];
    pending = undefined;
    delete nav.dataset.travel;
  }

  function land(target, instant) {
    // Back and Escape still lead straight to search or the parent feature.
    history.replaceState(history.state, '', '#' + target.id);
    go(target, instant);
  }

  function move(enter, direction, done) {
    nav.dataset.travel = enter ? 'in' : 'out';
    const visible = panels.filter(panel => {
      const box = panel.getBoundingClientRect();
      return box.top < innerHeight && box.bottom > 0;
    });
    const duration = milliseconds(enter ? 'dur-slow' : 'dur-reveal');
    const easing = curve(enter ? 'decelerate' : 'accelerate');
    const distance = direction * (enter ? 1 : -.65);
    // If a second click interrupts arrival, leave from the actual painted
    // position. Read before cancelling so there is no flash of the rest pose.
    const from = new Map(running.map(animation => {
      const panel = animation.effect.target;
      const { opacity, translate } = getComputedStyle(panel);
      animation.cancel();
      return [panel, {opacity, translate}];
    }));
    const batch = visible.map(panel => {
      // The exploded view measures its sticky top and has its own 3D entrance.
      const rest = { opacity: 1 };
      const away = { opacity: 0 };
      if (!panel.hasAttribute('data-xv-pin')) {
        rest.translate = '0 0';
        away.translate = '0 calc(' + distance + ' * var(--aura-route-travel))';
      }
      return panel.animate(enter ? [away, rest] : [from.get(panel) ?? rest, away], {duration, easing, fill:'both'});
    });
    running = batch;
    Promise.all(batch.map(a => a.finished)).then(() => {
      if (running === batch) done();
    }, () => {}); // A new input or a navigation superseded this move.
  }

  function finish() {
    const target = pending ?? preparing;
    clear();
    if (target) land(target, true);
  }

  // Direct input takes precedence. A pending jump must never pull the reader
  // back after scrolling, switching pages or changing their motion setting.
  signal.addEventListener('abort', clear);
  const passive = {signal, passive:true};
  window.addEventListener('wheel', clear, passive);
  window.addEventListener('scrollend', () => {
    if (!warmup && !nav.hasAttribute('data-travel')) prepare();
  }, passive);
  // Scroll events can still arrive from a previous native smooth scroll.
  // Listen for the user's input itself so the latest nav click always wins.
  window.addEventListener('touchmove', clear, passive);
  window.addEventListener('resize', finish, passive);
  document.addEventListener('visibilitychange', finish, {signal});
  document.addEventListener('pointerdown', e => {
    if (!nav.contains(e.target)) clear();
  }, {signal});
  document.addEventListener('keydown', e => {
    if (['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','PageDown','PageUp','Home','End',' ','Escape','Tab'].includes(e.key)) clear();
  }, {signal});
  reduced.addEventListener('change', finish, {signal});
  const preference = new MutationObserver(() => { if (still()) finish(); });
  preference.observe(root, {attributes:true, attributeFilter:['data-motion']});
  signal.addEventListener('abort', () => preference.disconnect());

  return target => {
    const reel = target.closest('[data-reel]');
    const track = reel?.getBoundingClientRect();
    const sameReel = track && track.top <= 1 && track.bottom >= innerHeight - 1;
    const delta = target.getBoundingClientRect().top;
    if (still() || sameReel || Math.abs(delta) <= innerHeight * 1.25) {
      stopAnimations();
      prepare(Math.abs(delta) < 1 ? undefined : target);
      // A cold row needs a frame to attach its first neighbour, then one
      // to paint it. Bound the head start even if the engine isn't ready.
      // The next click or manual scroll cancels either frame.
      const centre = reel?.querySelector('[data-reel-item][data-centre]');
      const cold = () => [centre, centre?.previousElementSibling, centre?.nextElementSibling]
        .some(item => item?.querySelector('[data-aura-view]:not([data-aura-ready])'));
      const arrive = () => {
        warmup = 0;
        land(target, still());
      };
      if (!still() && !sameReel && cold()) {
        warmup = requestAnimationFrame(() => {
          if (cold()) warmup = requestAnimationFrame(arrive);
          else arrive();
        });
      } else arrive();
      return;
    }
    // Retarget an exit without making the outgoing page flash back to full ink.
    if (pending) {
      pending = target;
      if (preparing) prepare(target);
      return;
    }
    cancelAnimationFrame(warmup);
    prepare();
    scrollTo({top:scrollY, behavior:'instant'});
    pending = target;
    move(false, Math.sign(delta), () => {
      const next = pending;
      // Keep the destination active across the jump until arrival finishes.
      stopAnimations();
      prepare(next);
      const direction = Math.sign(next.getBoundingClientRect().top);
      land(next, true);
      if (!still()) move(true, direction, clear);
    });
    // Coalesce successive requests before starting the first phone. This
    // leaves the full exit animation available for rendering its neighbours.
    queueMicrotask(() => {
      if (pending) prepare(pending);
    });
  };
}
