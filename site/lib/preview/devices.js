import { profiles, fitDevice } from './profiles.js';
const examples = import.meta.glob('../../../features/*/preview.js');

let detach;
function mount() {
  const root = document.querySelector('.devices');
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

// Freeze only the visible face. A Flutter screen contributes its already
// drawn pixels, never a second engine view or an offscreen running scene.
function surface(shell, canvas) {
  const {width, height} = shell.getBoundingClientRect();
  const screen = shell.querySelector('.device-screen');
  const sample = screen.querySelector('.device-example');
  const skin = shell.cloneNode(false);
  skin.append(shell.querySelector('.phone-shell').cloneNode(true));
  const glass = screen.cloneNode(false);
  skin.append(glass);
  if (!sample.hidden) {
    glass.append(sample.cloneNode(true));
  } else {
    const source = screen.querySelector('flt-glass-pane')?.shadowRoot?.querySelector('canvas');
    if (source?.width && source.height) {
      const copy = document.createElement('canvas');
      copy.className = 'fold-print';
      copy.width = source.width;
      copy.height = source.height;
      copy.getContext('2d').drawImage(source, 0, 0);
      glass.append(copy);
    }
  }
  return { skin, width, height, stage:canvas.getBoundingClientRect().height };
}

// Sample the rigid transforms once, then let the browser run them together.
function poses(fn) {
  return Array.from({length:33}, (_, i) => {
    const t = i/32;
    return {transform:fn(t, Math.sin(t * Math.PI))};
  });
}

function turn(canvas, shell, views, backward, done) {
  const motion = document.createElement('div');
  motion.className = 'device-motion ' + (views.duo ? 'duo-motion' : 'tablet-motion');
  motion.inert = true;
  motion.setAttribute('aria-hidden','true');
  shell.inert = true;
  canvas.append(motion);

  const animations = [];
  const timing = {duration: views.duo ? 960 : 820, fill:'both', direction:backward ? 'reverse' : 'normal',
    easing:'cubic-bezier(.38,.03,.24,1)'};
  function play(element, frames) { animations.push(element.animate(frames, timing)); }
  if (views.duo) foldDuo(motion, views, play);
  else rotatePad(motion, views, play);
  const a = views.duo ?? views.ipad;
  const b = views.cover ?? views.portrait;
  if (a.stage !== b.stage) play(canvas, [{height:a.stage+'px'}, {height:b.stage+'px'}]);
  animations[0].onfinish = () => {
    if (animations[0].playState === 'finished') done();
  };
  return {
    // Follow the hinge in both directions, including its asymmetric easing.
    crossfade(before, after) {
      const [open, closed] = backward ? [after, before] : [before, after];
      play(open, [{opacity:1},{opacity:1,offset:.18},{opacity:0,offset:.56},{opacity:0}]);
      play(closed, [{opacity:0},{opacity:0,offset:.44},{opacity:1,offset:.82},{opacity:1}]);
    },
    reverse() { for (const animation of animations) animation.reverse(); },
    remove() {
      animations[0].onfinish = null;
      for (const animation of animations) animation.cancel();
      motion.remove();
      shell.inert = false;
    },
  };
}

// Both poses describe the very same frame. Keep its longest edge and lens
// aligned as the interface turns upright inside the rotating glass.
function rotatePad(motion, {ipad, portrait}, play) {
  const width = motion.clientWidth;
  const ratio = ipad.height / ipad.width;
  motion.append(ipad.skin, portrait.skin);
  for (const view of [ipad, portrait]) {
    const landscape = view === ipad;
    play(view.skin, poses((t,lift) => {
      const radians = t * Math.PI / 2;
      const x = Math.cos(radians), y = Math.sin(radians);
      const available = ipad.stage + (portrait.stage - ipad.stage) * t;
      const edge = Math.min(width / (x + ratio*y), available / (y + ratio*x),
        ipad.width + (portrait.height - ipad.width) * t);
      const scale = edge * (1 - .025 * lift) / (landscape ? ipad.width : portrait.height);
      return `translate(-50%,-50%) rotate(${90*t - (landscape ? 0 : 90)}deg) scale(${scale})`;
    }));
  }
  // The device stays opaque while the two layouts exchange places.
  play(portrait.skin, [{opacity:0,offset:0},{opacity:0,offset:.41},{opacity:1,offset:.59},{opacity:1,offset:1}]);
  play(ipad.skin, [{opacity:1,offset:0},{opacity:1,offset:.59},{opacity:0,offset:.7},{opacity:0,offset:1}]);
}

// The inside is one continuous screen, cut into two temporary views at the
// crease. The reverse of the moving leaf carries the outside display.
function foldDuo(motion, {duo, cover}, play) {
  motion.innerHTML = `<div class="duo-hinge">
    <div class="duo-leaf duo-base"><div class="duo-face"></div></div>
    <div class="duo-leaf duo-lid">
      <div class="duo-face duo-inside"></div><div class="duo-face duo-outside"></div>
      <i class="duo-edge"></i>
    </div>
  </div>`;
  const get = selector => motion.querySelector(selector);
  const right = get('.duo-base .duo-face');
  const left = get('.duo-inside');
  const back = get('.duo-outside');
  const otherHalf = duo.skin.cloneNode(true);
  const pixels = duo.skin.querySelector('.fold-print');
  if (pixels) otherHalf.querySelector('.fold-print').getContext('2d').drawImage(pixels,0,0);
  left.append(duo.skin);
  right.append(otherHalf);
  back.append(cover.skin);
  const w = duo.width / 2, h = duo.height;
  const depth = Math.max(3, h * .009);
  const sx = cover.width / w, sy = cover.height / h;
  motion.style.setProperty('--leaf-w', w + 'px');
  motion.style.setProperty('--leaf-h', h + 'px');
  motion.style.setProperty('--depth', depth + 'px');
  motion.style.perspective = h * 4.4 + 'px';
  cover.skin.style.transform = 'scale(' + 1/sx + ',' + 1/sy + ')';

  // A shared camera follows the hinge. Both leaves meet at the same axis.
  play(get('.duo-hinge'), poses((t, lift) => {
    const track = 1 - (1-t*t) ** 3.5;
    const zoom = 1 - .195 * lift;
    return `rotateX(${-4 * lift}deg) scale3d(${zoom * (1+(sx-1)*t)},${zoom * (1+(sy-1)*t)},1) ` +
      `translate3d(${-w * track / 2}px,0,${-depth*t}px)`;
  }));
  play(get('.duo-base'), poses((_, lift) => `rotateY(${-14 * lift}deg)`));
  play(get('.duo-lid'), poses((t, lift) => `rotateY(${180*t - 14*lift}deg)`));
  function light(face, kind, values) {
    const layer = document.createElement('i');
    layer.className = kind;
    face.append(layer);
    play(layer, values.map(([offset, opacity]) => ({offset, opacity})));
  }
  light(right, 'duo-shade', [[0,0],[.32,.16],[.64,.49],[1,.88]]);
  light(left, 'duo-shade', [[0,0],[.24,.08],[.56,.55],[1,1]]);
  light(back, 'duo-shade', [[0,1],[.57,.85],[.77,.32],[1,0]]);
  light(left, 'duo-glint', [[0,0],[.35,.42],[.55,0],[1,0]]);
  light(back, 'duo-glint', [[0,0],[.56,0],[.76,.55],[1,0]]);
  play(right, [{opacity:1,offset:0},{opacity:1,offset:.83},{opacity:0,offset:.975},{opacity:0,offset:1}]);
}
