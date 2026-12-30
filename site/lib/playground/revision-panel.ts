// Read immutable snapshots in a dialog. Only a confirmed restore changes the editor.
import { borrowViews } from '../aura-views.ts';
import { profiles } from '../preview/profiles.js';
import { designChanges } from './changes.ts';
import { outsideSource } from './compositions.ts';
import { deserialize, type Document } from './document.ts';
import { canvasDesign, type Design } from './model.ts';
import { paintSplit, splitData } from './split.ts';
import type { workspaceSession, Access } from './workspace-session.ts';

type Revision = {
  number: number; revision: string; name: string; author: string; savedAt: string;
  checkpoint: string | null; restoredFrom: string | null; briefRevision: string | null; renderer: string | null;
};
type Snapshot = { document: Document; revision: string; domain?: string };
type Context = {
  path: string; name: string; base: string; draft?: Document;
  restored(snapshot: Snapshot): void;
};
type Restore = { requestId: string; restoreFrom: string; revision: string };
type Request = ReturnType<typeof workspaceSession>['request'];

function element<K extends keyof HTMLElementTagNameMap>(tag: K, label: string) {
  const e = document.createElement(tag);
  e.textContent = label;
  return e;
}

function renderDuo(box: HTMLElement, design: Design, id: string, signal: AbortSignal) {
  const layout = design.alternate!.layers.find(page => page.id === id)!;
  if (!layout.children?.length) {
    box.textContent = 'Empty Duo layout';
    return;
  }
  const data = splitData({ layers: [layout], selected: id, tables: design.tables });
  const frame = element('div', '');
  frame.className = 'devices pg-duo';
  frame.dataset.family = frame.dataset.profile = 'duo';
  const host = element('div', '');
  host.className = 'device-example';
  const { width, height } = profiles.duo;
  Object.assign(host.style, { width: width + 'px', height: height + 'px' });
  paintSplit(host, data, data.initial, false, '');
  frame.append(host);
  box.append(frame);
  const fit = new ResizeObserver(([entry]) => {
    if (entry) host.style.transform = 'scale(' + entry.contentRect.width / width + ')';
  });
  fit.observe(box);
  signal.addEventListener('abort', () => fit.disconnect(), { once: true });
}

export function renderScreens(root: HTMLElement, before: Document, after: Document, note: string) {
  const select = root.querySelector<HTMLSelectElement>('[data-history-screen]')!;
  const boxes = [...root.querySelectorAll<HTMLElement>('[data-history-screen-view]')];
  const caption = root.querySelector<HTMLElement>('[data-render-note]')!;
  const versions = [before, after].map(doc => deserialize(doc).design);
  // Pair screens by stable ID. Deleted or new screens leave an explicit empty side.
  const pages = versions.map(d => new Map([...d.layers, ...d.alternate!.layers].map(p => [p.id, p])));
  const screens = new Map([...pages[0]!, ...pages[1]!]);
  const prior = select.value;
  select.replaceChildren(...[...screens.values()].map(p =>
    new Option((p.type === 'split' ? 'Duo' : 'Phone') + ' · ' + p.label, p.id)));
  if (screens.has(prior)) select.value = prior;
  else {
    const changed = [...screens.keys()].find(id =>
      JSON.stringify(pages[0]!.get(id)) !== JSON.stringify(pages[1]!.get(id)));
    if (changed) select.value = changed;
  }
  let surfaces: AbortController | undefined;
  function clear() {
    surfaces?.abort();
    boxes.forEach(box => box.replaceChildren());
  }
  function paint() {
    clear();
    const signal = (surfaces = new AbortController()).signal;
    const hosts: HTMLElement[] = [];
    const duo = screens.get(select.value)?.type === 'split';
    root.toggleAttribute('data-compare-duo', duo);
    boxes.forEach((box, index) => {
      const design = versions[index]!;
      const screen = pages[index]!.get(select.value);
      if (!screen) {
        box.textContent = index === 0 ? 'Screen added' : 'Screen removed';
        return;
      }
      if (screen.type === 'split') return renderDuo(box, design, screen.id, signal);
      const page = design.layers.indexOf(screen);
      const host = element('div', '');
      Object.assign(host.dataset, {
        auraView: '', scene: 'playground', mode: 'tile', screen: '360x720', material: 'glass',
        playground: JSON.stringify({
          layers: canvasDesign(design, screen).layers, tables: design.tables, page, step: 0,
          outsideSource: outsideSource(design), preview: false, compact: false, state: '',
        }),
      });
      box.append(host);
      hosts.push(host);
    });
    const allRoles = !duo && versions.some(d => d.roles?.length);
    caption.textContent = allRoles ? 'Design view shows all roles · ' + note : note;
    if (!hosts.length) return;
    void borrowViews(hosts, signal).catch(() => {
      if (!signal.aborted) caption.textContent = 'Screen previews unavailable. Review the changes in the list.';
    });
  }
  select.onchange = paint;
  paint();
  return () => {
    clear();
    select.onchange = null;
  };
}

export function renderChanges(changes: HTMLElement, before: Document, after: Document) {
  const diff = designChanges(before, after);
  const fragment = document.createDocumentFragment();
  for (const [area, entries] of Object.entries(Object.groupBy(diff, item => item.area))) {
    fragment.append(element('h4', area));
    for (const change of entries!) {
      const row = element('div', '');
      row.className = 'pg-history-change';
      const values = element('div', '');
      values.append(element('span', change.before), element('span', '→'), element('span', change.after));
      row.append(element('strong', change.path), values);
      fragment.append(row);
    }
  }
  if (!diff.length) fragment.append(element('small', 'These versions have the same design content.'));
  changes.replaceChildren(fragment);
  changes.scrollTop = 0;
  return diff.length + (diff.length === 1 ? ' change' : ' changes');
}

export function revisionPanel(
  dialog: HTMLDialogElement, signal: AbortSignal, request: Request,
  message: (text: string, error?: boolean) => void, back: () => void,
) {
  const get = <T extends HTMLElement = HTMLButtonElement>(selector: string) => dialog.querySelector<T>(selector)!;
  const view = get('[data-history-view]');
  const from = get<HTMLSelectElement>('[data-history-from]');
  const to = get<HTMLSelectElement>('[data-history-to]');
  const screen = get<HTMLSelectElement>('[data-history-screen]');
  const changes = get('[data-history-changes]');
  const comparison = get('[data-comparison]');
  const restore = get('[data-restore-revision]');
  const actions = get('[data-history-actions]');
  const prompt = get('[data-restore-confirm]');
  const confirm = get('[data-confirm-restore]');
  const cancel = get('[data-cancel-restore]');
  const refresh = get('[data-refresh-history]');
  const hint = get('[data-restore-hint]');
  let context: Context | undefined;
  let rows: Revision[] = [];
  let writable = false;
  let release: (() => void) | undefined;
  let pending: Restore | undefined;
  let generation = 0;
  const find = (id: string) => rows.find(r => r.revision === id);
  const title = (entry?: Revision) => entry ? 'Revision ' + entry.number : 'Your edits';
  const details = (entry?: Revision) => {
    if (!entry) return 'Unsaved · Based on ' + title(find(context!.base)).toLowerCase();
    const time = new Date(entry.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
    return [time, entry.author === 'local' ? 'Local author' : entry.author,
      entry.restoredFrom ? 'Restored from ' + title(find(entry.restoredFrom)).toLowerCase() : ''].filter(Boolean).join(' · ');
  };
  function confirmation(on: boolean) {
    actions.hidden = on;
    prompt.hidden = !on;
    from.disabled = to.disabled = on;
    if (!on) pending = undefined;
  }
  function reset() {
    generation++;
    release?.();
    release = undefined;
    confirmation(false);
    rows = [];
    context = undefined;
    view.hidden = true;
    comparison.hidden = true;
    changes.replaceChildren();
    for (const select of [from, to, screen]) select.replaceChildren();
    get('#pg-files-title').textContent = 'Feature designs';
  }
  signal.addEventListener('abort', reset, { once: true });
  dialog.addEventListener('close', () => { if (!dialog.open && !view.hidden) reset(); }, { signal });
  function fail(error: unknown) {
    message(error instanceof Error ? error.message : 'Could not open version history.', true);
  }
  async function compare() {
    const current = context!;
    const run = ++generation;
    release?.();
    release = undefined;
    restore.hidden = comparison.hidden = true;
    hint.textContent = '';
    changes.replaceChildren();
    const a = find(from.value)!;
    const b = find(to.value);
    get('[data-from-details]').textContent = details(a);
    get('[data-to-details]').textContent = details(b);
    message('Loading revisions…');
    async function read(entry: Revision) {
      const snapshot = await request<Snapshot>('workspace', current.path + '/revisions/' + entry.revision);
      if (snapshot.revision !== entry.revision) throw Error('The selected revision is unavailable.');
      return snapshot.document;
    }
    try {
      const first = read(a);
      const [before, after] = await Promise.all([first, b ? (b === a ? first : read(b)) : current.draft!]);
      if (run !== generation) return;
      get('[data-change-summary]').textContent = renderChanges(changes, before, after);
      get('[data-from-title]').textContent = title(a);
      get('[data-to-title]').textContent = title(b);
      comparison.hidden = false;
      const notes = ['Current renderer', 'Preview edits are temporary'];
      if (b && a.renderer && b.renderer && a.renderer !== b.renderer) notes.push('Saved with different renderers.');
      if (b && a.briefRevision && b.briefRevision && a.briefRevision !== b.briefRevision) notes.push('The feature brief changed.');
      release = renderScreens(view, before, after, notes.join(' · '));
      const head = rows[0]!;
      message(current.name + ' · ' + rows.length + (rows.length === 1 ? ' saved revision' : ' saved revisions'));
      hint.textContent = !writable ? 'Read only' : current.draft ? 'Save your edits or a copy before restoring.'
        : rows.length === 1 ? 'The first save is current.' : a === head ? 'Choose an earlier revision to restore.'
        : b !== head ? 'Compare with the latest revision to restore.' : '';
      restore.hidden = !!hint.textContent;
      restore.textContent = 'Restore revision ' + a.number;
    } catch (error) {
      if (run === generation) {
        comparison.hidden = true;
        fail(error);
      }
    }
  }
  async function open(current: Context) {
    reset();
    context = current;
    const run = generation;
    for (const selector of ['[data-design-browser]', '[data-design-footer]', '[data-workspace-session]'])
      get(selector).hidden = true;
    get('#pg-files-title').textContent = 'Version history';
    view.hidden = false;
    restore.hidden = true;
    refresh.disabled = true;
    hint.textContent = '';
    message('Loading version history…');
    try {
      const history = await request<Access & { revisions: Revision[] }>('workspace', current.path + '/history');
      if (run !== generation) return;
      rows = history.revisions;
      writable = history.writable;
      if (!rows.length || !find(current.base)) throw Error('This revision is unavailable in the workspace.');
      const head = rows[0]!;
      for (const row of rows) {
        const label = [title(row), row.checkpoint ?? row.name, row === head ? 'Latest' : ''].filter(Boolean).join(' · ');
        from.add(new Option(label, row.revision));
        to.add(new Option(label, row.revision));
      }
      if (current.draft) to.add(new Option('Your unsaved edits', 'draft'));
      from.value = current.draft ? head.revision : head.revision !== current.base
        ? current.base : (rows[1] ?? head).revision;
      to.value = current.draft ? 'draft' : head.revision;
      from.focus();
      await compare();
    } catch (error) {
      if (run === generation) fail(error);
    } finally {
      if (context === current) refresh.disabled = false;
    }
  }
  from.onchange = to.onchange = () => { void compare(); };
  refresh.onclick = () => { if (context) void open(context); };
  get('[data-history-back]').onclick = () => {
    reset();
    back();
    get('[data-open-history]').focus();
  };
  restore.onclick = () => {
    if (!context || context.draft || !writable || restore.hidden) return;
    const head = rows[0]!;
    const chosen = find(from.value)!;
    pending = { requestId: crypto.randomUUID(), revision: head.revision, restoreFrom: chosen.revision };
    get('[data-restore-prompt]').textContent = 'Make revision ' + chosen.number + ' the new revision ' +
      (head.number + 1) + '? All existing revisions will stay available.';
    confirmation(true);
    cancel.focus();
  };
  cancel.onclick = () => {
    confirmation(false);
    restore.focus();
  };
  confirm.onclick = async () => {
    if (!context || !pending || confirm.disabled) return;
    const current = context;
    const run = generation;
    cancel.disabled = confirm.disabled = get('[data-close-library]').disabled = true;
    message('Restoring revision…');
    try {
      const result = await request<Snapshot>('workspace', current.path + '/restore', pending);
      if (run === generation) current.restored(result);
    } catch (error) {
      if (run !== generation) return;
      if (error instanceof Error && 'status' in error && error.status === 409) {
        confirmation(false);
        restore.hidden = true;
        refresh.focus();
      }
      fail(error);
    } finally {
      cancel.disabled = confirm.disabled = get('[data-close-library]').disabled = false;
    }
  };
  return { open, reset, get restoring() { return confirm.disabled; } };
}
