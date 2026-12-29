import '../../styles/playground-combine.css';
import { panelDialog } from './panel-dialog.ts';
import { combineEdits, sameContent, type Conflict, type PickSide } from './collaboration.ts';
import type { Document } from './document.ts';
import { loadDomain } from './domain-panel.ts';
import { button, node, errorText } from './review-builder.ts';
import { renderChanges } from './revision-panel.ts';

type Review = {
  base: Document; mine: Document; latest: Document; domain?: string;
  from: number; to: number; author: string; checkpoint?: string;
  save(document: Document, requestId: string): Promise<void>;
  refresh(): void;
};

function compare(title: string, before: Document, after: Document, open = false) {
  const section = node('details');
  const entries = node('div');
  const count = renderChanges(entries, before, after);
  section.append(node('summary', title + ' · ' + count), entries);
  section.open = open;
  return section;
}

function summary(value: unknown, conflict: Conflict) {
  if (value === undefined) return 'Removed';
  if (typeof value === 'string') return value || 'Empty';
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const { mine, latest } = conflict;
    if (mine && latest && typeof mine === 'object' && typeof latest === 'object') {
      const own = mine as Record<string, unknown>, saved = latest as Record<string, unknown>;
      return [...new Set([...Object.keys(own), ...Object.keys(saved)])]
        .filter(k => !sameContent(own[k], saved[k]))
        .map(k => {
          const v = (value as Record<string, unknown>)[k];
          return k.replace(/[A-Z]/g, c => ' ' + c.toLowerCase()) + ' · ' +
            (v === undefined ? 'Unset' : typeof v === 'string' ? v || 'Empty' : JSON.stringify(v));
        }).join('\n');
    }
  }
  return JSON.stringify(value, null, 2);
}

export async function combinePanel(root: HTMLElement, signal: AbortSignal, review: Review) {
  const { base, mine, latest, from, to, author } = review;
  const provider = await loadDomain(review.domain);
  if (signal.aborted) return;
  const dialog = panelDialog(root, 'combine');
  const body = dialog.querySelector<HTMLElement>('.pg-files-body')!;
  const footer = dialog.querySelector('footer')!;
  const heading = dialog.querySelector('h2')!;
  const close = dialog.querySelector<HTMLButtonElement>('[data-close-combine]')!;
  const note = node('span');
  note.role = 'status';
  const decisions: PickSide[] = [];
  const preview = node('div');
  let saving = false;
  let attempt: { document: Document; requestId: string } | undefined;
  const back = () => { if (!saving) dialog.close(); };
  const refresh = button('Refresh', () => { back(); review.refresh(); });
  const submit = button('Save combined revision', async () => {
    if (!attempt || saving) return;
    saving = body.inert = submit.disabled = close.disabled = refresh.disabled = true;
    note.textContent = 'Checking the latest revision…';
    try {
      await review.save(attempt.document, attempt.requestId);
      dialog.close();
    } catch (e) {
      note.textContent = errorText(e);
      if (e instanceof Error && 'status' in e && (e.status === 403 || e.status === 409)) {
        attempt = undefined;
        note.textContent += ' Refresh this comparison. Your open edits are unchanged.';
      }
    } finally {
      saving = body.inert = close.disabled = refresh.disabled = false;
      submit.disabled = !attempt;
      if (!attempt) refresh.focus();
    }
  });
  close.onclick = back;
  dialog.oncancel = e => { if (saving) e.preventDefault(); };
  const release = () => dialog.close();
  signal.addEventListener('abort', release, { once: true });
  dialog.onclose = () => {
    body.replaceChildren();
    footer.replaceChildren();
    signal.removeEventListener('abort', release);
  };
  const local = !sameContent(base, mine);
  heading.textContent = local ? 'Combine edits' : 'Review changes';
  body.replaceChildren(node('p', latest.name + ' · Revision ' + from + ' → ' + to + ' by ' + author));
  body.append(compare('Saved since you opened', base, latest, !local));
  if (local) body.append(compare('Your edits', base, mine));

  const initial = combineEdits(base, mine, latest, [], provider);
  const { conflicts } = initial;
  if (conflicts.length) body.append(node('h3', 'Choose which changes to keep'),
    node('p', 'Each choice keeps the selected version of that item. Other edits are included below.'));
  conflicts.forEach((conflict, i) => {
    const group = node('fieldset');
    group.append(node('legend', conflict.path));
    for (const side of ['mine', 'latest'] as const) {
      const label = node('label');
      const radio = node('input');
      radio.type = 'radio';
      radio.name = 'conflict-' + i;
      radio.value = side;
      const value = node('span', summary(conflict[side], conflict));
      const title = side === 'mine' ? 'My edit' : 'Revision ' + to;
      label.append(radio, node('strong', title), value);
      group.append(label);
      radio.onchange = () => {
        decisions[i] = side;
        update();
      };
    }
    body.append(group);
  });
  body.append(preview);
  footer.replaceChildren(note, refresh, submit);
  function update() {
    preview.replaceChildren();
    const result = decisions.length ? combineEdits(base, mine, latest, decisions, provider) : initial;
    attempt = undefined;
    submit.disabled = true;
    if (!result.document) {
      note.textContent = result.unresolved ? 'Choices remaining · ' + result.unresolved :
        'Cannot combine these edits. ' + result.blocked + ' Keep a separate copy or revise your edits.';
      return;
    }
    const document = result.document;
    const keep = sameContent(document, latest);
    if (local) preview.append(compare('Changes to revision ' + to, latest, document, true));
    const findings = result.findings!;
    if (findings.length) {
      const checks = node('details');
      checks.append(node('summary', 'Checks · ' + findings.length + ' to review'));
      for (const finding of findings) checks.append(node('p', finding.path + ' · ' + finding.message));
      preview.append(checks);
    } else preview.append(node('p', 'Checks · No findings'));
    if (review.checkpoint && !keep) preview.append(node('p', 'Checkpoint · ' + review.checkpoint));
    note.textContent = keep ? (local ? 'Replace this draft with the saved version.' : 'Your design has a newer save.') :
      'Both earlier revisions will stay in history.';
    submit.textContent = keep ? 'Open latest' : 'Save revision ' + (to + 1);
    submit.disabled = false;
    attempt = { document, requestId: crypto.randomUUID() };
  }
  update();
  dialog.showModal();
  body.scrollTop = 0;
  heading.focus();
}
