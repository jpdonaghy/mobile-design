// Keep the select as the form control and source of truth. A single delegated
// opener also covers fields created by the inspector, tables and dialogs.
const selector = ':is(.pg, .quality .q-tools) select:not([multiple])';
function field(target: EventTarget | null) {
  return target instanceof HTMLSelectElement && target.size <= 1 &&
    target.matches(selector) && !target.matches(':disabled') ? target : null;
}

// Most visits never open a select. Warm the panel on intent and keep
// its code out of the editor's first render.
const options = () => import('./gallery-options');
function warm(event: Event) {
  if (field(event.target)) void options();
}
document.addEventListener('pointerover', warm);
document.addEventListener('focusin', warm);

async function open(select: HTMLSelectElement, keyboard: boolean) {
  select.focus({ preventScroll: true });
  const { openOptions } = await options();
  if (select.matches(':focus:enabled')) openOptions(select, keyboard);
}

// The system picker opens on mouse down on desktop and click on touch.
// Leave dragging to scroll, native form submission and label clicks intact.
let closing: HTMLSelectElement | null = null;
document.addEventListener('pointerdown', event => {
  // Light dismiss runs before click. A second press on the field should
  // dismiss the open panel without immediately opening a new one.
  const select = field(event.target);
  closing = select?.hasAttribute('aria-expanded') ? select : null;
}, true);
document.addEventListener('mousedown', event => {
  if (event.button === 0 && field(event.target)) event.preventDefault();
}, true);
document.addEventListener('click', event => {
  const select = field(event.target);
  if (!select || event.defaultPrevented) return;
  event.preventDefault();
  if (select === closing && event.detail) {
    document.getElementById('gallery-options')?.hidePopover();
    select.focus({preventScroll:true});
  } else void open(select, false);
  closing = null;
}, true);
document.addEventListener('keydown', event => {
  const select = field(event.target);
  if (!select || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey) return;
  if (!['Enter', ' ', 'F4', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  void open(select, true);
}, true);
