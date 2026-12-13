/**
 * Opening a piece of glass out of the trigger that was pressed: what scripts/field.ts
 * needs to do it. The trigger's face is left as a still copy while the glass grows out
 * from under it. Real geometry moves, not a scale, so nothing is stretched.
 */

/** Closing, the glass holds for this part of the morph while its contents fade. */
export const HOLD = 0.08;
/** One face has gone, and the other starts to show, this far into the morph. */
export const SWAP = 0.12;

/** The parts of the material that differ between a capsule and a panel, carried across. */
const GLASS_VARS = ['--glass-band-lo', '--glass-band-hi', '--glass-blur', '--glass-frost', '--glass-shadow-y', '--glass-shadow-blur'] as const;

export function onScreen(el: HTMLElement): boolean {
  const box = el.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
}

/** A document view transition (the theme reveal, a navigation) owns the screen: don't add to it. */
export function transitionRunning(): boolean {
  const root = document.documentElement;
  if ((document as Document & { activeViewTransition?: unknown }).activeViewTransition) return true;
  if (root.classList.contains('is-theming')) return true;
  try {
    return root.matches(':active-view-transition');
  } catch {
    return false;
  }
}

export function glassValues(el: Element): Record<string, string> {
  const style = getComputedStyle(el);
  const values: Record<string, string> = {};
  for (const name of GLASS_VARS) {
    const value = style.getPropertyValue(name).trim();
    if (value) values[name] = value;
  }
  return values;
}

/** A still copy of the trigger's face, left where the trigger was while the glass opens. */
export function makeGhost(dialog: HTMLElement, source: HTMLElement, box: DOMRect): HTMLElement {
  const copy = source.cloneNode(true) as HTMLElement;
  copy.classList.remove('glass', 'glass--capsule', 'glass--layer');
  copy.classList.add('gc-field__ghost');
  for (const name of ['id', 'href', 'role', 'tabindex', 'data-search-trigger', 'data-search-open', 'data-glass-lens', 'aria-keyshortcuts', 'aria-haspopup', 'aria-expanded']) {
    copy.removeAttribute(name);
  }
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
  dialog.append(copy);
  return copy;
}
