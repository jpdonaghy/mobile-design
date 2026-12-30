// Short-lived tools own their controls and handlers for a single visit.
// Keep them out of the editor tree until requested, then release the whole
// subtree on close, including any draft comparison or access preview.
export function panelDialog(root: HTMLElement, name: 'proposal' | 'sharing' | 'wording' | 'combine' | 'calculation' | 'tables') {
  const template = root.querySelector<HTMLTemplateElement>('template[data-dialog="' + name + '"]')!;
  const dialog = template.content.querySelector('dialog')!.cloneNode(true) as HTMLDialogElement;
  template.after(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  return dialog;
}
