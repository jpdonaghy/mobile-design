import { asset } from './paths.ts';
import { backdrop, rotation, type Backdrop } from './afterlight/catalog.ts';
import { signatureHold, sceneHold, startIndex, travel } from './afterlight/cycle.ts';
import { lightPrism, revealPrism } from './prism.ts';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const duration = signatureHold + travel * 2 + sceneHold;
const landscape = new Set(['shorebreak', 'willow', 'passage', 'northern-lights']);
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** A pair of static images. The compositor fades them and sleeps through the holds. */
export function mountDraft(paper: HTMLElement) {
  const main = document.querySelector<HTMLElement>('[data-demo-backdrop]')!;
  const root = document.documentElement;
  const search = document.querySelector<HTMLDialogElement>('[data-search-field]');
  const home = !!main.querySelector('[data-demo-cycle]');
  const query = new URLSearchParams(location.search);
  const override = backdrop(query.get('backdrop') ?? '');
  const name = override ?? backdrop(main.dataset.demoBackdrop) ?? 'signature';
  const field = main.dataset.demoWord === 'field';
  const hero = name === 'signature' ? null : main.querySelector<HTMLElement>('[data-demo-hero]');
  const strength = home ? 0.65 : 0.5;
  const wordStrength = main.dataset.demoWord === 'full' ? 0.95 : 0.105;
  const fixed = root.dataset.fxRelease === 'off' && !field;
  const controller = new AbortController();
  const { signal } = controller;
  const word = new Image();
  const subject = new Image();
  let animations: Animation[] = [];
  let index = startIndex(query.get('startScene'));
  let generation = 0;
  let scrolling = false;
  let simple = false;
  const load = (image: HTMLImageElement, scene: Backdrop) => {
    if (image.dataset.scene === scene) return;
    image.alt = '';
    image.dataset.scene = scene;
    image.toggleAttribute('data-landscape', landscape.has(scene));
    image.src = asset('art/scene-' + scene + '.svg');
  };
  const pause = () => {
    for (const animation of animations) {
      // The completed Signature is holding for the next SVG. Resuming a
      // finished animation here would restart it before the image is ready.
      if (animation.playState === 'finished') continue;
      if (document.hidden || search?.open) animation.pause();
      else if (animation.playState === 'paused') animation.play();
    }
  };
  const stop = () => {
    generation++;
    animations.forEach((animation) => animation.cancel());
    animations = [];
  };
  const searchState = new MutationObserver(pause);
  if (search) searchState.observe(search, { attributes: true, attributeFilter: ['open'] });
  document.addEventListener('visibilitychange', pause, { signal });

  function rotate(attempt = 0) {
    const token = ++generation;
    load(subject, rotation[index]!);
    // Keep the final frame, including the glass, while the invisible subject
    // changes size and decodes. Never drop through to the underlying styles.
    void Promise.all([word.decode(), subject.decode()])
      .then(() => {
        if (signal.aborted || token !== generation) return;
        lightPrism(rotation[index]!, 0);
        if (animations.length) {
          for (const animation of animations) {
            animation.currentTime = 0;
            animation.play();
          }
          pause();
          return;
        }
        function fade(element: HTMLElement, from: number, to: number, pseudoElement?: string) {
          return element.animate(
            [
              { opacity: from, offset: 0 },
              { opacity: from, offset: signatureHold / duration, easing: 'ease-in-out' },
              { opacity: to, offset: (signatureHold + travel) / duration },
              { opacity: to, offset: (signatureHold + travel + sceneHold) / duration, easing: 'ease-in-out' },
              { opacity: from, offset: 1 },
            ],
            { duration, pseudoElement, fill: 'both' },
          );
        }
        animations = [fade(word, wordStrength, 0), fade(subject, 0, strength)];
        // The highlights share the two prints' clock, pause and teardown.
        // Older engines must never fade a control's ink along with the rim.
        if (
          'pseudoElement' in KeyframeEffect.prototype &&
          root.dataset.glass !== 'solid' &&
          !matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)')
            .matches
        ) {
          for (const control of document.querySelectorAll<HTMLElement>(
            '.gc-masthead .glass--capsule:not([hidden], .gc-search-trigger), .gc-search-trigger--lg',
          )) {
            animations.push(fade(control, 0.23, 0.91, '::before'));
          }
        }
        animations[1]!.onfinish = (event) => {
          if (signal.aborted || event.target !== animations[1]) return;
          index = (index + 1) % rotation.length;
          rotate();
        };
        pause();
      }, () => {
        // A missing drawing should not freeze the whole gallery. Bound the
        // retries to a single pass if the connection has gone away.
        if (signal.aborted || token !== generation || attempt + 1 >= rotation.length) return;
        index = (index + 1) % rotation.length;
        rotate(attempt + 1);
      });
  }

  function scroll() {
    if (!scrolling || !hero) return;
    const box = hero.getBoundingClientRect();
    const span = Math.min(box.height, innerHeight);
    const gone = span > 0 ? clamp(1 - box.bottom / span) : 0;
    const progress = field ? clamp((gone - 0.12) / 0.58) : clamp((gone - 0.04) / 0.76);
    const mix = simple ? Number(progress >= 0.48) : progress * progress * (3 - 2 * progress);
    revealPrism(mix);
    word.style.opacity = String((1 - mix) * wordStrength);
    subject.style.opacity = String(mix * strength);
  }

  function show() {
    stop();
    simple = reduced.matches || root.dataset.motion === 'reduced' || !!main.querySelector('[data-still-backdrop]');
    const cycle = home && !override && !simple && !fixed && !root.hasAttribute('data-demo-time');
    const onlyWord = name === 'signature' || (hero && fixed);
    scrolling = !!hero && !onlyWord;
    if (!cycle) lightPrism(onlyWord ? 'signature' : name, scrolling ? 0 : undefined);
    paper.replaceChildren();
    if (onlyWord || (scrolling && !field)) {
      load(word, 'signature');
      word.style.opacity = String(wordStrength);
      paper.append(word);
    }
    if (cycle || !onlyWord) {
      subject.style.opacity = String(cycle || scrolling ? 0 : strength);
      paper.append(subject);
      if (cycle) rotate();
      else load(subject, name);
    }
    scroll();
  }
  const motion = new MutationObserver(show);
  motion.observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-demo-time'] });
  reduced.addEventListener('change', show, { signal });
  if (hero) {
    window.addEventListener('scroll', scroll, { signal, passive: true });
    window.addEventListener('resize', scroll, { signal });
  }
  show();
  return () => {
    controller.abort();
    motion.disconnect();
    searchState.disconnect();
    stop();
    paper.replaceChildren();
  };
}
