import {surface, turn} from './device-motion.js';
import { profiles, fitDevice } from './profiles.js';
const examples = import.meta.glob('../../../features/*/preview.js');

let detach;
function mount() {
  const root = document.querySelector('.devices[data-feature]');
  if (!root || root.dataset.bound) return;
  root.dataset.bound = 'true';
  const find = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const picker = all('[data-device]');
  const choices = all('[data-view]');
  const pose = find('.device-pose');
  const canvas = find('.device-canvas');
  const shell = find('.device-body');
  const host = find('[data-aura-view]');
  const sample = find('.device-example');
  const loadExample = examples['../../../features/' + root.dataset.feature + '/preview.js'];
  let example;
  if (loadExample) loadExample().then(module => {
    if (!root.isConnected) return;
    sample.preview = example = module.createPreview(sample);
    if (profile !== 'iphone' && !sceneFor(current)) show(false);
  });
  const query = new URLSearchParams(location.search);
  let profile = Object.hasOwn(profiles, query.get('device')) ? query.get('device') : 'iphone';
  let current = choices.find(b => b.dataset.view === query.get('scene')) || choices[0];
  const family = () => ({cover:'duo', portrait:'ipad'}[profile] || profile);
  const layouts = JSON.parse(root.dataset.layouts);
  const sceneFor = button => layouts[button.dataset.view]?.[profile];
  let display, motion;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => reduced.matches || document.documentElement.dataset.motion === 'reduced';

  // Size a single screen to the available stage. Flutter handles its own
  // scale. Only the illustrated example uses a fixed logical coordinate space.
  function fit() {
    const { width, height } = profiles[profile];
    const scale = fitDevice(canvas, shell, profile);
    sample.style.width = width + 'px';
    sample.style.height = height + 'px';
    sample.style.transform = 'scale(' + scale + ')';
  }

  function show(save = true, turning = false) {
    const spec = profiles[profile];
    const real = sceneFor(current);
    const demo = !!example && profile !== 'iphone' && !real;
    const fallback = !demo && profile !== 'iphone' && !real;
    const changed = display !== profile;
    display = profile;
    root.dataset.profile = profile;
    shell.dataset.geometry = profile;
    root.dataset.family = family();
    root.toggleAttribute('data-fallback', fallback);
    for (const button of picker) button.setAttribute('aria-pressed', button.dataset.device === family());
    pose.hidden = !spec.action;
    pose.querySelector('span').textContent = spec.action || '';
    pose.dataset.hint = spec.action ? spec.action + (family() === 'ipad' ? ' iPad' : ' iPhone Duo') : '';
    find('.phone-width').textContent = spec.width;
    find('.phone-height').textContent = spec.height;
    fit();
    host.hidden = demo;
    sample.hidden = !demo;
    delete host.dataset.slot;
    let label = '';
    if (demo) {
      label = example.show(profile);
      if (sample.restoreState) {
        example.restore?.(sample.restoreState);
        delete sample.restoreState;
      }
    } else {
      const size = real ? spec : profiles.iphone;
      host.dataset.screen = size.width + 'x' + size.height + ' full';
      host.dataset.scene = real || current.dataset.view;
      // Bring a linked part into view even if it starts below the fold.
      if (!save && query.has('part') && query.get('inspect') !== 'off') {
        const slots = JSON.parse(root.dataset.scenes)[host.dataset.scene].slots;
        const part = slots.find(s => s.component === query.get('part'));
        if (part) {
          host.dataset.slot = part.id;
          host.dataset.wash = '0';
        }
      }
    }
    const unique = new Set();
    for (const button of choices) {
      const id = sceneFor(button) || (example && profile !== 'iphone' ? 'example' : button.dataset.view);
      button.hidden = unique.has(id);
      unique.add(id);
      button.setAttribute('aria-pressed', real ? sceneFor(button) === real : button === current);
    }
    find('.device-views').hidden = unique.size === 1;
    find('.device-note').textContent = fallback ? 'Showing the iPhone layout' : label;
    if (changed && save && !turning && !calm()) {
      shell.animate([{ opacity:.55, transform:'translateY(5px) scale(.988)' },{ opacity:1, transform:'none' }],
        { duration:300, easing:'cubic-bezier(.2,.75,.2,1)' });
    }
    if (!save) return;
    const url = new URL(location.href);
    url.searchParams.delete('part');
    url.searchParams.set('device', profile);
    if (current === choices[0]) url.searchParams.delete('scene');
    else url.searchParams.set('scene', current.dataset.view);
    history.replaceState(history.state, '', url);
  }

  function settle() {
    if (!motion) return;
    motion.remove();
    motion = null;
    fit();
    root.dispatchEvent(new Event('device-settled'));
  }
  function changePose() {
    const from = profile;
    const to = profiles[from].alternate;
    if (calm()) {
      settle();
      profile = to;
      show();
      root.dispatchEvent(new Event('device-settled'));
      return;
    }
    // Repeating the gesture resumes from the current angle in reverse.
    if (motion) {
      profile = to;
      if (to === motion.from && motion.state) sample.restoreState = motion.state;
      show(true, true);
      motion.reverse();
      return;
    }
    for (const animation of shell.getAnimations()) animation.cancel();
    const state = !sample.hidden && example?.save?.();
    const before = surface(shell, canvas);
    profile = to;
    show(true, true);
    const after = surface(shell, canvas);
    motion = turn(canvas, shell, { [from]: before, [to]: after }, to === 'duo' || to === 'ipad', settle);
    motion.from = from;
    motion.state = state;
    root.dispatchEvent(new CustomEvent('device-turn', {detail:motion.crossfade}));
  }
  for (const button of picker) button.onclick = () => {
    if (button.dataset.device === family()) return;
    settle();
    profile = button.dataset.device;
    show();
  };
  pose.onclick = changePose;
  for (const button of choices) button.onclick = () => { settle(); current = button; show(); };
  const observer = new ResizeObserver(() => { if (!motion) fit(); });
  window.addEventListener('resize', settle);
  reduced.addEventListener('change', settle);
  observer.observe(canvas);
  detach = () => {
    detach = null;
    observer.disconnect();
    window.removeEventListener('resize', settle);
    reduced.removeEventListener('change', settle);
    settle();
  };
  show(false);
}
document.addEventListener('astro:before-swap', () => detach?.());
document.addEventListener('astro:after-swap', () => {
  if (document.documentElement.hasAttribute('data-wild-trip')) mount();
});
document.addEventListener('astro:page-load', mount);
mount();
