import { asset } from './paths.ts';
import { printId } from './print-id.ts';
import { reveal } from './choreography.ts';

let stop: (() => void) | undefined;

function mount() {
  stop?.();
  const root = document.getElementById('related');
  const preview = root?.querySelector<HTMLElement>('.cp-preview');
  const first = root?.querySelector<HTMLAnchorElement>('a[data-summary]');
  if (!root || !preview || !first) return;

  // A page can be used by dozens of components. Load only the illustration
  // being read, and only when this part of the page is in view.
  const print = preview.querySelector('.cp-print')!;
  const label = preview.querySelector('strong')!;
  const note = preview.querySelector('p')!;
  const abort = new AbortController();
  const { signal } = abort;
  let selected = first;
  let current = '';
  let visible = false;
  function show() {
    if (!visible) return;
    const style = document.documentElement.dataset.presentation ?? 'afterlight';
    const url = asset('art/' + style + '-' + printId(selected.pathname) + '.webp');
    if (url === current) return;
    current = url;
    const image = new Image(600, 360);
    image.alt = '';
    image.src = url;
    const draw = () => {
      if (signal.aborted || current !== url) return;
      print.replaceChildren(image);
      label.textContent = selected.textContent?.trim() ?? '';
      note.textContent = selected.dataset.summary ?? '';
      reveal(preview);
    };
    void image.decode().then(draw, () => {
      if (!signal.aborted && current === url) print.replaceChildren();
    });
  }
  function select(event: Event) {
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[data-summary]');
    if (!link || link === selected) return;
    selected.removeAttribute('data-preview');
    selected = link;
    link.setAttribute('data-preview', '');
    show();
  }
  const near = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === root) {
        root.toggleAttribute('data-in-view', entry.isIntersecting);
      } else {
        visible = entry.isIntersecting;
        show();
      }
    }
  });
  near.observe(root);
  near.observe(preview);
  const changes = new MutationObserver(show);
  changes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-presentation'] });
  first.setAttribute('data-preview', '');
  root.addEventListener('pointerover', select, { signal });
  root.addEventListener('focusin', select, { signal });
  stop = () => {
    abort.abort();
    near.disconnect();
    changes.disconnect();
    stop = undefined;
  };
}

document.addEventListener('astro:page-load', mount);
document.addEventListener('astro:before-swap', () => stop?.());
