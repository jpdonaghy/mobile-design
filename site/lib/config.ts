/**
 * Demo only: the sandbox's controls stay out of the picture until they are asked for.
 * One button, bottom left, opens the strip. The frame-rate gauge belongs to the strip
 * and shows only while it is open. ?config=1 opens it from the URL, and so does ?fps=1.
 */
const KEY = 'demo-config';
const listeners = new Set<(open: boolean) => void>();
let open = false;

export function configOpen(): boolean {
  return open;
}

/** Hear when the strip opens or closes. */
export function onConfig(listener: (open: boolean) => void): void {
  listeners.add(listener);
}

function set(next: boolean): void {
  open = next;
  const button = document.querySelector<HTMLElement>('[data-demo-config]');
  const strip = document.getElementById(button?.getAttribute('aria-controls') ?? '');
  button?.setAttribute('aria-expanded', String(next));
  if (strip) {
    // The closing strip can still be painting its exit.
    strip.inert = !next;
    strip.hidden = !next;
  }
  try {
    if (next) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: it lasts until the page is left.
  }
  for (const listener of listeners) listener(next);
}

document.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('[data-demo-config]')) set(!open);
});

const query = new URLSearchParams(location.search);
const asked = (name: string): boolean => (query.get(name) ?? '0') !== '0' && query.get(name) !== 'off';
let wanted = asked('config') || asked('fps');
try {
  wanted ||= localStorage.getItem(KEY) !== null;
} catch {
  // No storage.
}
if (wanted) set(true);
