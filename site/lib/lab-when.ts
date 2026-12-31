/**
 * The usage cards study (site/optional/lab/when), option D: a line under the hand, or under the
 * keyboard's focus, puts its answer on the card's one stage. A line that says yes shows the
 * component itself; a line that names another shows that one, live, with the way to its room;
 * a no that names nothing dims the component. The page is whole without this: the first line
 * is on the stage as it arrives.
 *
 * Bound on astro:page-load, let go on astro:before-swap.
 */

let off: AbortController | null = null;

function setup(): void {
  off?.abort();
  off = new AbortController();
  const { signal } = off;

  for (const card of document.querySelectorAll<HTMLElement>('[data-lw-card]')) {
    const rows = [...card.querySelectorAll<HTMLElement>('[data-lw-row]')];
    const views = [...card.querySelectorAll<HTMLElement>('[data-lw-view]')];
    const verdicts = [...card.querySelectorAll<HTMLElement>('[data-lw-verdict]')];

    const show = (row: HTMLElement): void => {
      if (row.hasAttribute('data-on')) return;
      const key = row.dataset.lwRow ?? '';
      for (const other of rows) other.toggleAttribute('data-on', other === row);
      for (const view of views) view.toggleAttribute('data-on', view.dataset.lwView === row.dataset.lwShow);
      for (const verdict of verdicts) verdict.toggleAttribute('data-on', verdict.dataset.lwVerdict === key);
      // A no that names no other component: the component is on the stage, and it is not the answer.
      card.toggleAttribute('data-lw-no', key.startsWith('not') && row.dataset.lwShow === 'self');
    };

    rows.forEach((row, index) => {
      row.addEventListener('pointerenter', () => show(row), { signal });
      row.addEventListener('focus', () => show(row), { signal });
      row.addEventListener('click', () => show(row), { signal });
      row.addEventListener(
        'keydown',
        (event) => {
          const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
          const next = by ? rows[index + by] : undefined;
          if (!next) return;
          event.preventDefault();
          next.focus();
        },
        { signal },
      );
    });
  }
}

document.addEventListener('astro:page-load', setup);
document.addEventListener('astro:before-swap', () => {
  off?.abort();
  off = null;
});

// A module, so its names are its own.
export {};
