/**
 * The header is kept across client-side navigation: the one from the first page stays in
 * the document and the incoming page's is dropped. So what a page asks of its header is
 * copied across on the way in. Today that is which of its toggles show: Redlines on a page
 * that has redlines, and the theme on a page that has no control of its own for it.
 *
 * A toggle is always in the document, shown or not, so the host's scripts always find it.
 */

const TOGGLES = ['redlines', 'theme'].map((kind) => `.gc-masthead [data-toggle="${kind}"]`);

let started = false;

export function startMasthead(): void {
  if (started) return;
  started = true;
  document.addEventListener('astro:before-swap', (event) => {
    const incoming = (event as Event & { newDocument?: Document }).newDocument;
    for (const toggle of TOGGLES) {
      const asked = incoming?.querySelector<HTMLElement>(toggle);
      const kept = document.querySelector<HTMLElement>(toggle);
      if (asked && kept) kept.hidden = asked.hidden;
    }
  });
}
