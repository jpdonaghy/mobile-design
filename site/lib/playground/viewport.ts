import { fitDevice, profiles } from '../preview/profiles.js';
import { surface, turn } from '../preview/device-motion.js';

export type Profile = keyof typeof profiles;
export function profileFromUrl(): Profile {
  const value = new URLSearchParams(location.search).get('device') ?? '';
  return Object.hasOwn(profiles, value) ? (value as Profile) : 'iphone';
}
export function family(p: Profile) {
  return p === 'cover' ? 'duo' : p === 'portrait' ? 'ipad' : p;
}

// Resize the existing Flutter surface in place. No second session, form
// copy, or duplicate view is needed when the device folds or rotates.
export function adaptiveStage(root: HTMLElement, signal: AbortSignal, change: (p: Profile) => void) {
  const frame = root.querySelector<HTMLElement>('[data-frame]')!;
  const outer = frame.querySelector<HTMLElement>('.pg-display')!;
  const shell = frame.querySelector<HTMLElement>('.pg-phone')!;
  const well = shell.querySelector<HTMLElement>('.gc-tile__stage')!;
  const host = well.querySelector<HTMLElement>('[data-playground]')!;
  const pose = root.querySelector<HTMLButtonElement>('[data-pose]')!;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let profile: Profile = 'iphone';
  let motion: ReturnType<typeof turn> | undefined;
  function fit() {
    if (profile !== 'iphone' && !frame.hidden && !motion) fitDevice(outer, shell, profile);
  }
  function settle() {
    motion?.remove();
    motion = undefined;
    fit();
  }
  const resize = new ResizeObserver(fit);
  resize.observe(outer);
  window.addEventListener('resize', settle, { signal });
  calm.addEventListener('change', settle, { signal });
  signal.addEventListener('abort', () => {
    resize.disconnect();
    settle();
  });
  pose.addEventListener(
    'click',
    () => {
      if (profile === 'iphone') return;
      const from = profile;
      const to = profiles[from].alternate as Profile;
      const before =
        !motion && !calm.matches && document.documentElement.dataset.motion !== 'reduced'
          ? surface(shell, outer)
          : undefined;
      change(to);
      if (motion) {
        motion.reverse();
        return;
      }
      if (before) {
        const after = surface(shell, outer);
        motion = turn(outer, shell, { [from]: before, [to]: after }, to === 'duo' || to === 'ipad', settle);
      }
    },
    { signal },
  );
  return (next: Profile, split: boolean) => {
    if (split) next = 'iphone';
    if (family(next) !== family(profile)) settle();
    profile = next;
    frame.hidden = split;
    const large = profile !== 'iphone';
    const size = profiles[profile];
    frame.classList.toggle('devices', large);
    outer.classList.toggle('device-canvas', large);
    for (const name of ['gc-tile', 'glass', 'glass--panel', 'glass--layer']) shell.classList.toggle(name, !large);
    for (const name of ['device-body', 'reel-phone']) shell.classList.toggle(name, large);
    well.classList.toggle('device-screen', large);
    frame.dataset.family = family(profile);
    frame.dataset.profile = shell.dataset.geometry = profile;
    pose.hidden = !large;
    if (profile !== 'iphone') {
      pose.dataset.family = family(profile);
      pose.querySelector('span')!.textContent = profiles[profile].action;
      pose.dataset.hint = profiles[profile].action + (family(profile) === 'ipad' ? ' iPad' : ' iPhone Duo');
      shell.querySelector('.phone-width')!.textContent = String(size.width);
      shell.querySelector('.phone-height')!.textContent = String(size.height);
      fit();
    } else shell.style.removeProperty('width');
    const screen = size.width + 'x' + size.height;
    if (host.dataset.screen !== screen) host.dataset.screen = screen;
    if (!split) {
      const url = new URL(location.href);
      if (large) url.searchParams.set('device', profile);
      else url.searchParams.delete('device');
      if (url.href !== location.href) window.history.replaceState(window.history.state, '', url);
    }
  };
}
