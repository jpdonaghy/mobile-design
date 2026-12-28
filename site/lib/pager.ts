/** The progress rule follows a drag. The number and buttons follow the nearest stop. */
export function syncPager(pager: Element, position: number, total: number): void {
  const index = Math.round(position);
  const count = pager.querySelector('[data-act-no]')!;
  const number = String(index + 1).padStart(2, '0');
  pager.querySelector<HTMLElement>('[data-act-progress]')!.style.setProperty('--p', String((position + 1) / total));
  if (count.textContent === number) return;
  count.textContent = number;

  // At either end, keep keyboard focus on the remaining action.
  const buttons = [...pager.querySelectorAll<HTMLButtonElement>('[data-step]')];
  const focused = buttons.find(button => button === document.activeElement);
  for (const button of buttons) {
    const to = index + Number(button.dataset.step);
    button.disabled = to < 0 || to >= total;
  }
  if (focused?.disabled) buttons.find(button => !button.disabled)?.focus({ preventScroll: true });
}
