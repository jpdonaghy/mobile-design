import type { Backdrop } from './afterlight/catalog.ts';

const root = document.documentElement;
let muted = false;

// A missing progress value means a pinned drawing. Astro can replace the
// root attributes between visits, so always establish both flags on entry.
export function lightPrism(scene: Backdrop, progress?: number) {
  root.dataset.prismScene = scene;
  muted = progress !== undefined && progress < 0.32;
  root.toggleAttribute('data-prism-motion', progress !== undefined);
  root.toggleAttribute('data-prism-muted', muted);
}

// Called by the existing particle clock or scroll handler. Only a threshold
// crossing touches the DOM. A small dead band keeps scroll jitter out.
export function revealPrism(progress: number) {
  const next = progress < (muted ? 0.32 : 0.24);
  if (next === muted) return;
  muted = next;
  root.toggleAttribute('data-prism-muted', muted);
}
