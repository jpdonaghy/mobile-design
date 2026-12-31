import { workspaceSession, type Access, type Store } from './workspace-session.ts';
import { panelDialog } from './panel-dialog.ts';
import { workspaceActivity } from './activity.ts';
import type { ListedDraft, Source } from './drafts.ts';
import {
  deserialize,
  format,
  limit,
  serialize,
  validSlug,
  validate,
  type Document,
  type Scenario,
} from './document.ts';
import { layer, type Layer } from './catalog.ts';
import type { reviewPanel } from './review-panel.ts';
import { orient, type Design } from './model.ts';
import type { revisionPanel } from './revision-panel.ts';

type Feature = {
  id: string; name: string; inDesign?: boolean; purpose?: string; summary?: string; brief?: string;
  designs: { id: string; name: string; invalid?: boolean }[];
};
type Index = { features: Feature[]; branch?: string; writable: boolean; workspace?: boolean; sharing?: boolean; proposing?: boolean; proposals?: boolean };
type File = {
  store: Store; feature: string; id: string; revision: string | null; document: Document;
  branch?: string; domain?: string;
};
type Content = { design: Design; parts: Layer[]; scenarios: Scenario[] };
type Editor = {
  read(): Content;
  load(content: Content, key: string, revision: string | null, guided?: boolean, baseline?: Design): void;
  openLink(): Promise<void>;
  example(): void;
  inspect(id: string, draft?: Design): void;
  study(): string;
  saved(design: Design, key: string): void;
};
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 63);
export function designLibrary(root: HTMLElement, signal: AbortSignal, editor: Editor) {
  const get = <T extends HTMLElement = HTMLButtonElement>(s: string) => root.querySelector<T>(s)!;
  const dialog = get<HTMLDialogElement>('[data-library-dialog]');
  const feature = get<HTMLSelectElement>('[data-feature-picker]');
  const createForm = get<HTMLFormElement>('[data-feature-form]');
  const start = get<HTMLSelectElement>('[data-feature-start]');
  const brief = createForm.querySelector('textarea')!;
  const newFeature = get('[data-new-feature]');
  const info = get<HTMLElement>('[data-feature-info]');
  const name = get<HTMLInputElement>('[data-design-name]');
  const checkpointName = get<HTMLInputElement>('[data-checkpoint-name]');
  const openHistory = get('[data-open-history]');
  const reviews = get('[data-open-reviews]');
  const back = get('[data-return-review]');
  let decisions: ReturnType<typeof reviewPanel> | undefined;
  let historyPanel: ReturnType<typeof revisionPanel> | undefined;
  const list = get<HTMLElement>('[data-design-list]');
  const status = get<HTMLElement>('[data-file-note]');
  const picker = get('[data-open-library]'),
    title = get('[data-file-title]');
  const save = get('[data-write-design]'),
    copy = get('[data-copy-design]');
  const session = workspaceSession(get('[data-draft-status]'));
  const { request } = session;
  const unlock = get<HTMLFormElement>('[data-workspace-unlock]');
  const accessKey = get<HTMLInputElement>('[data-workspace-key]');
  const account = get('[data-workspace-session]');
  const browserDrafts = get('[data-browser-drafts]');
  let unlockingLink = false;
  let restoring: ListedDraft | undefined;
  let copySource: Source | undefined;
  let locking = false;
  let index: Index | undefined,
    gallery: Feature[] | undefined,
    active: File | undefined,
    dirty = false,
    busy = false;
  let last: Content | undefined;
  const params = new URLSearchParams(location.search);
  // Back or Forward changes the current entry before Astro swaps the DOM.
  // A late file response still has a live editor until that swap.
  const entry = history.state?.index;
  const ownsEntry = () => !signal.aborted && history.state?.index === entry;
  // The same feature/design pair may exist in both stores. Keep navigation, the editor's
  // history and its cached scenarios separate, including after switching stores.
  const key = () => active
    ? (active.store === 'workspace' ? session.scope + ':' : '') + active.feature + '/' + active.id
    : editor.study();
  const destination = (): Store => gallery ? 'workspace' : 'library';
  const optionValue = (store: Store, id: string) => gallery && store === 'library' ? 'library:' + id : id;
  const browsingGallery = () => feature.value.startsWith('library:');
  const folder = () => browsingGallery()
    ? gallery?.find((f) => optionValue('library', f.id) === feature.value)
    : index?.features.find((f) => f.id === feature.value);
  const editable = () => !!index?.writable && active?.store === destination();
  const activity = workspaceActivity(root, signal, session, () =>
    !locking && active?.store === 'workspace' && active.revision && session.presence
      ? { path: active.feature + '/' + active.id, revision: active.revision, dirty } : undefined,
    () => run(reviewChanges));
  let pending: { signature: string; requestId: string; checkpoint?: string } | undefined;
  const message = (text: string, error = false) => {
    status.textContent = session.copy && !error && unlock.hidden
      ? text + ' · ' + session.copy : text;
    status.toggleAttribute('data-error', error);
  };
  function sync(force = false) {
    title.hidden = !active;
    get('[data-study]').hidden = !!active;
    if (!active) {
      activity.sync();
      session.announce('');
      picker.ariaLabel = 'Feature designs';
      dirty = false;
      last = undefined;
      return;
    }
    const next = editor.read();
    const d = next.design;
    if (
      force ||
      last?.design.layers !== d.layers ||
      last.design.tables !== d.tables ||
      last.design.points !== d.points ||
      last.design.roles !== d.roles ||
      last.design.alternate?.layers !== d.alternate?.layers ||
      last.parts.length !== next.parts.length ||
      last.parts.some((part, i) => part !== next.parts[i]) ||
      JSON.stringify(last.scenarios) !== JSON.stringify(next.scenarios)
    ) {
      const doc = serialize(active.document.name, d, next.parts, next.scenarios);
      const wasDirty = dirty;
      dirty = !active.revision || !!restoring || JSON.stringify(doc) !== JSON.stringify(active.document);
      if (active.store !== 'workspace') session.announce('');
      else if (!session.canRecover) session.announce(dirty ? 'Preview edits only · Read only' : 'Read only');
      else if (dirty) {
        const { feature, id, revision, domain } = active;
        void session.protect({
          feature, id, revision, domain, document: doc, original: revision ? active.document : undefined,
          source: copySource, requestId: restoring?.requestId, checkpoint: restoring?.checkpoint,
        }, restoring);
      } else {
        if (wasDirty) void session.clear();
        session.announce('Saved to workspace');
      }
      last = { ...next, parts: [...next.parts] };
    }
    if (title.textContent !== active.document.name) title.textContent = active.document.name;
    title.toggleAttribute('data-dirty', dirty);
    title.title =
      active.document.name +
      ' · ' +
      (dirty ? 'Unsaved changes' : active.store === 'workspace' ? 'Saved to workspace' :
        gallery ? 'Gallery · Save a copy to edit in your workspace' :
        index?.writable ? 'Saved locally' : 'Read-only build');
    picker.ariaLabel = 'Feature designs' + (dirty ? ', unsaved changes' : '');
    activity.sync();
  }
  function setUrl() {
    if (!ownsEntry()) return;
    const url = new URL(location.href);
    for (const k of ['review', 'example', 'workspace', 'feature', 'design', 'preview', 'point', 'compose', 'match']) url.searchParams.delete(k);
    if (active?.store === 'workspace') url.searchParams.set('workspace', 'local');
    if (active?.store === 'workspace' || active?.revision) url.searchParams.set('feature', active.feature);
    if (active?.revision) url.searchParams.set('design', active.id);
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }
  const leave = () => (!decisions || decisions.mayLeave()) &&
    (!dirty || confirm('Discard unsaved changes to ' + active!.document.name + '?'));
  function discardActive() {
    if (dirty && active?.store === 'workspace') void session.clear();
  }
  function mount(file: File, guided?: boolean, draft?: ListedDraft) {
    if (!ownsEntry()) return;
    const content = deserialize(draft?.document ?? file.document);
    discardActive();
    session.begin();
    dirty = false;
    active = file;
    last = undefined;
    restoring = draft;
    copySource = draft?.source;
    pending = draft?.requestId ? {
      signature: JSON.stringify([file.feature + '/' + file.id, {
        revision: file.revision, document: draft.document, source: draft.source, checkpoint: draft.checkpoint,
      }]),
      requestId: draft.requestId, checkpoint: draft.checkpoint,
    } : undefined;
    editor.load(content, key(), file.revision, guided, draft ? deserialize(file.document).design : undefined);
    setUrl();
    sync();
    restoring = undefined;
    dialog.close();
  }
  async function run(work: () => Promise<void>) {
    if (busy) return;
    busy = true;
    dialog.setAttribute('aria-busy', 'true');
    checkpointName.disabled = name.disabled = true;
    try {
      await work();
    } catch (e) {
      if (signal.aborted) return;
      if (!dialog.open) {
        draw();
        dialog.showModal();
      }
      message(e instanceof Error ? e.message : 'Unable to open the collection.', true);
    } finally {
      busy = false;
      dialog.removeAttribute('aria-busy');
      checkpointName.disabled = name.disabled = false;
    }
  }
  async function read(id: string) {
    if (!leave()) return;
    const f = folder()?.id;
    const store = browsingGallery() ? 'library' : destination();
    if (!f || !validSlug(f) || !validSlug(id)) throw Error('Invalid design link.');
    const file = await request<File>(store, f + '/' + id);
    if (!signal.aborted) mount({ ...file, store, feature: f, id });
  }
  function drawDrafts() {
    browserDrafts.replaceChildren();
    browserDrafts.hidden = true;
    if (!gallery || !index?.writable || browsingGallery()) return;
    const drafts = session.drafts.filter(d => d.feature === feature.value);
    if (drafts.length) browserDrafts.append('Browser drafts');
    for (const draft of drafts) {
      const row = document.createElement('div');
      const restore = document.createElement('button');
      restore.dataset.recoverDraft = '';
      restore.textContent = 'Recover ' + draft.document.name;
      const caption = document.createElement('small');
      caption.textContent = new Date(draft.savedAt).toLocaleString() +
        (draft.requestId ? ' · Save unconfirmed' : ' · Only in this browser');
      restore.append(caption);
      restore.onclick = () => run(async () => {
        if (!leave()) return;
        // Recheck the live grant before showing local work. Keep the original
        // revision, even when a different tab has since saved a newer version.
        const access = await request<Access>('workspace', 'index');
        if (!access.writable) throw Error('Author access is required to recover this draft.');
        if (signal.aborted) return;
        const { feature, id, revision, domain } = draft;
        const document = { ...(draft.original ?? draft.document), name: draft.document.name };
        mount({ store: 'workspace', feature, id, revision, domain, document }, false, draft);
      });
      const discard = document.createElement('button');
      discard.textContent = 'Discard';
      discard.ariaLabel = 'Discard draft of ' + draft.document.name;
      discard.onclick = () => run(async () => {
        if (!confirm('Discard this browser draft of ' + draft.document.name + '?')) return;
        await session.discard(draft);
        draw();
      });
      row.append(restore, discard);
      browserDrafts.append(row);
    }
    if (session.warning) {
      const warning = document.createElement('small');
      warning.textContent = session.warning;
      browserDrafts.append(warning);
    }
    browserDrafts.hidden = !browserDrafts.childNodes.length;
  }
  function draw() {
    get('[data-design-browser]').hidden = get('[data-design-footer]').hidden = !index;
    account.hidden = !session.connected;
    reviews.hidden = !session.connected || !index;
    get('[data-open-sharing]').hidden = !session.connected || !index?.writable || !index.sharing;
    get('[data-open-proposals]').hidden = !session.connected || !index?.writable || !index.proposals;
    openHistory.hidden = true;
    get('[data-compare-edits]').hidden = true;
    if (!index) return;
    account.querySelector('span')!.textContent = index.writable
      ? session.identity === 'collaborator' ? 'Collaborator · Author' : 'Local author' : 'Reviewer · Can comment';
    drawDrafts();
    const selected = folder();
    const canSave = index.writable && !!selected && !browsingGallery();
    const same = active && selected && optionValue(active.store, active.feature) === feature.value;
    openHistory.hidden = !same || active?.store !== 'workspace' || !active.revision;
    get('[data-compare-edits]').hidden = openHistory.hidden || !session.presence;
    checkpointName.parentElement!.hidden = !gallery || !canSave;
    newFeature.hidden = !index.writable;
    dialog.toggleAttribute('data-empty-workspace', !!gallery && index.writable && !selected && !active);
    info.hidden = !selected?.inDesign;
    info.querySelector('strong')!.textContent = selected?.purpose ?? '';
    const summary = info.querySelector('p')!;
    summary.textContent = selected?.summary ?? '';
    summary.hidden = !selected?.summary;
    const details = info.querySelector('details')!;
    details.hidden = !selected?.brief;
    details.open = false;
    details.querySelector('p')!.textContent = selected?.brief ?? '';
    list.replaceChildren();
    for (const d of selected?.designs ?? []) {
      const button = document.createElement('button');
      button.disabled = !!d.invalid;
      button.textContent = d.name;
      const caption = document.createElement('small');
      caption.textContent = d.invalid ? 'Check file' : same && active?.id === d.id ? 'Reopen' : 'Open  ↗';
      button.append(caption);
      button.onclick = () => run(() => read(d.id));
      list.append(button);
    }
    if (!list.childElementCount)
      list.textContent = selected || !gallery ? 'No saved designs for this feature yet.'
        : index.writable ? 'No features yet.'
        : 'No workspace designs to review yet. Choose a Gallery example above.';
    save.hidden = !canSave || !same;
    copy.hidden = canSave ? !!same && !active?.revision : !index.writable || !gallery || (!!selected && !same);
    copy.textContent = !canSave ? (active ? 'Copy to workspace' : 'Save example') :
      same ? 'Save a copy' : 'Save as new';
    get('[data-new-design]').hidden = !canSave;
    // Static Gallery builds can still start a disposable Guided design.
    get('[data-guided-design]').hidden = !selected || browsingGallery() || (!!gallery && !index.writable);
    name.parentElement!.hidden = !canSave;
    get('[data-name-label]').textContent = active ? 'Design name' : 'Save current example as';
    if (gallery) {
      message(browsingGallery() ? 'Gallery · Read only' :
        !index.writable ? 'Local workspace · Read only designs' :
        same ? (dirty ? 'Unsaved changes · Local workspace' : 'Saved to workspace') :
        'Local workspace · Private to this computer');
    } else {
      message(index.writable
        ? (dirty ? 'Unsaved changes' : 'Local checkout') + ' · ' + index.branch
        : 'Read-only build · Save from a local checkout');
    }
  }
  function chooseFeature(folder: Feature, store: Store) {
    return new Option(folder.name + (folder.inDesign ? ' · In design' : ''), optionValue(store, folder.id));
  }
  function creatingFeature(on: boolean, copying = false) {
    createForm.hidden = !on;
    account.hidden = on || !session.connected;
    get('[data-design-browser]').hidden = get('[data-design-footer]').hidden = on;
    get('#pg-files-title').textContent = on ? 'New feature' : 'Feature designs';
    if (on) {
      createForm.reset();
      brief.name = gallery ? 'brief' : 'summary';
      brief.maxLength = gallery ? 16000 : 600;
      brief.rows = gallery ? 5 : 3;
      get('[data-brief-label]').textContent = gallery ? 'Feature brief' : 'Description';
      start.parentElement!.hidden = !gallery;
      start.value = copying ? 'copy' : 'guided';
      start.options[2]!.text = 'Copy of ' + (active?.document.name ?? 'current example');
      get('[data-feature-note]').textContent = gallery
        ? 'Saves the brief. Save your design separately.'
        : 'Starts a guided design. Save the design separately.';
      message(gallery ? 'Local workspace' : 'In design · ' + index?.branch);
      createForm.querySelector('input')!.focus();
    }
  }
  newFeature.onclick = () => {
    if (!busy && index?.writable) creatingFeature(true);
  };
  const hasBriefDraft = () => dialog.open && !createForm.hidden &&
    [...createForm.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea')].some(field => field.value.trim());
  const mayDiscardBrief = () => !hasBriefDraft() || confirm('Discard your unfinished feature brief?');
  get('[data-cancel-feature]').onclick = () => {
    if (busy || !mayDiscardBrief()) return;
    creatingFeature(false);
    draw();
    newFeature.focus();
  };
  createForm.onsubmit = (event) => {
    event.preventDefault();
    if (busy || !index?.writable) return;
    const first = start.value;
    if (first !== 'copy' && !leave()) return;
    const fields = new FormData(createForm);
    const label = String(fields.get('feature')).trim();
    const id = slug(label);
    if (!validSlug(id)) return message('Start the feature name with a letter.', true);
    const collection = index;
    void run(async () => {
      message('Creating feature…');
      const store = destination();
      const folder = await request<Feature>(store, 'features/' + id + '/new', {
        branch: collection.branch, name: label, purpose: fields.get('purpose'), [brief.name]: brief.value,
      });
      if (signal.aborted) return;
      collection.features.push(folder);
      showFolders(collection);
      feature.value = folder.id;
      creatingFeature(false);
      if (first === 'copy') {
        draw();
        message('Feature created. Name the design and choose Save as new.');
      } else create(first === 'guided');
    });
  };
  function showFolders(collection: Index) {
    feature.replaceChildren();
    if (!gallery) {
      for (const f of collection.features) feature.add(chooseFeature(f, 'library'));
      return;
    }
    const local = document.createElement('optgroup');
    local.label = session.copy || 'Local workspace';
    for (const f of collection.features) local.append(chooseFeature(f, 'workspace'));
    if (!collection.features.length) {
      const empty = new Option('No workspace features', '');
      empty.disabled = true;
      local.append(empty);
    }
    const examples = document.createElement('optgroup');
    examples.label = 'Gallery · Read only';
    for (const f of gallery) examples.append(chooseFeature(f, 'library'));
    feature.append(local, examples);
    feature.value = collection.features[0]?.id ?? '';
  }
  function promptForKey(initial: boolean) {
    unlockingLink = initial;
    unlock.hidden = false;
    accessKey.value = '';
    message('Unlock your local workspace.');
    if (!dialog.open) dialog.showModal();
    accessKey.focus();
  }
  unlock.onsubmit = event => {
    event.preventDefault();
    if (busy || !accessKey.value.trim()) return;
    const key = accessKey.value.trim();
    accessKey.value = '';
    void run(async () => {
      await show(unlockingLink, key);
      if (unlockingLink && !dialog.open) await editor.openLink();
    });
  };
  get('[data-workspace-lock]').onclick = () => run(async () => {
    if (!await session.lock(dirty, activity.leave)) return;
    locking = true;
    location.reload();
  });
  async function show(initial = false, key = session.key) {
    historyPanel?.reset();
    unlock.hidden = true;
    creatingFeature(false);
    index = undefined;
    draw();
    const fixed = initial && params.has('review');
    const direct = initial && !fixed && params.get('design');
    name.value = active?.document.name ?? get<HTMLSelectElement>('[data-study]').selectedOptions[0]!.text;
    checkpointName.value = pending?.checkpoint ?? '';
    if (!direct && !dialog.open) dialog.showModal();
    message('Opening collection…');
    const checkout = await request<Index>('library', 'index');
    if (signal.aborted) return;
    const workspaceLink = new URL(location.href).searchParams.get('workspace');
    if (fixed && (workspaceLink !== 'local' || params.has('design') || params.has('point')))
      throw Error('Open the original fixed review link from the local workspace.');
    // Once this tab has entered a private workspace, a server restart must never
    // redirect the same save or deep link to a checkout with matching slugs.
    if (!checkout.workspace && (workspaceLink !== null || gallery || active?.store === 'workspace'))
      throw Error('This link needs the local workspace. Start the workspace service and try again.');
    if (workspaceLink !== null && workspaceLink !== 'local') throw Error('Unknown workspace.');
    gallery = checkout.workspace ? checkout.features : undefined;
    // A direct Gallery link needs no private briefs. Read those only when
    // opening a workspace link or browsing the local collection.
    if (!gallery) index = checkout;
    else if (direct && !workspaceLink) index = { features: [], writable: false };
    else {
      if (!key) return promptForKey(initial);
      try {
        index = await session.connect<Index & Access>(key);
        activity.sync(true);
      } catch (error) {
        if (!session.key) promptForKey(initial);
        throw error;
      }
    }
    if (signal.aborted) return;
    showFolders(index);
    const target = active?.feature ?? (initial ? params.get('feature') : null);
    if (target) {
      const store = active?.store ?? (workspaceLink ? 'workspace' : 'library');
      feature.value = optionValue(store, target);
      if (!validSlug(target) || !folder()) {
        showFolders(index);
        draw();
        throw Error('Feature not found.');
      }
    } else if (!gallery && index.features.some((f) => f.id === editor.study())) feature.value = editor.study();
    draw();
    if (fixed) return openDecisions(params.get('review')!);
    if (direct) {
      if (!target) throw Error('Feature not found.');
      await read(direct);
      if (workspaceLink && !params.has('point') &&
          session.drafts.some(d => d.feature === target && d.id === direct)) {
        draw();
        message('A browser draft is available. Recover it or close to keep the saved design.');
        dialog.showModal();
      }
    }
  }
  async function write(asCopy: boolean) {
    if (!index?.writable || browsingGallery() || !folder()) return;
    const store = destination();
    const f = feature.value,
      label = name.value.trim();
    if (!asCopy && (!editable() || active?.feature !== f)) throw Error('Choose the design’s own feature to save.');
    const id = asCopy || !active?.revision ? slug(label) : active.id;
    if (!validSlug(id)) throw Error('Start the name with a letter.');
    if (asCopy && active?.store === store && active.feature === f && label === active.document.name)
      throw Error('Give this copy its own name.');
    const { design, parts, scenarios } = editor.read();
    const doc = validate(serialize(label, design, parts, scenarios));
    if (new TextEncoder().encode(format(doc)).length > limit)
      throw Error('This design exceeds the 1 MiB save limit.');
    const branch = asCopy ? index.branch : (active?.branch ?? index.branch);
    const revision = asCopy ? null : (active?.revision ?? null);
    const path = f + '/' + id;
    const source = store === 'workspace' && asCopy && active?.revision
      ? { kind: active.store, feature: active.feature, id: active.id, revision: active.revision }
      : (!revision && !asCopy ? copySource : undefined);
    const checkpoint = store === 'workspace' ? checkpointName.value.trim() || undefined : undefined;
    const body = { branch, revision, document: doc, source, checkpoint };
    const signature = store === 'workspace' ? JSON.stringify([path, body]) : undefined;
    const retry = !!signature && pending?.signature === signature;
    // A copy can appear in the refreshed index after its first response was lost.
    if (asCopy && !retry && folder()?.designs.some((d) => d.id === id))
      throw Error('Choose a different name for the copy.');
    if (signature && !retry) pending = { signature, requestId: crypto.randomUUID(), checkpoint };
    message(store === 'workspace' ? 'Saving to workspace…' : 'Saving locally…');
    let stamp: number | undefined;
    if (store === 'workspace') {
      stamp = await session.protect({
        feature: f, id, revision, document: doc, requestId: pending!.requestId, source, checkpoint,
        domain: source?.kind === 'library' ? source.feature : active?.domain,
        original: revision ? active?.document : undefined,
      });
    }
    const result = await request<File>(store, path, { ...body, requestId: pending?.requestId }).catch(error => {
      // The browser just validated the same document. During development
      // the server may still be running the previous checkout's validator.
      if (store === 'workspace' && error.status === 400 && error.message.startsWith('Invalid design document'))
        throw Error('The workspace could not read this design. If Playground was updated, restart the local service and retry.');
      throw error;
    });
    checkpointName.value = '';
    pending = undefined;
    copySource = undefined;
    if (store === 'workspace') await session.clear(stamp);
    if (signal.aborted) return;
    const file = { ...result, store, feature: f, id, branch };
    if (asCopy) mount(file);
    else {
      active = file;
      setUrl();
      editor.saved(deserialize(file.document).design, key());
      sync(true);
      dialog.close();
    }
  }
  async function reviewChanges() {
    const file = active;
    if (!file?.revision || file.store !== 'workspace' || !session.canRecover) return;
    const path = file.feature + '/' + file.id;
    const checkpoint = dialog.open ? checkpointName.value.trim() : pending?.checkpoint;
    const capture = () => {
      const { design, parts, scenarios } = editor.read();
      return serialize(dialog.open ? name.value.trim() : file.document.name, design, parts, scenarios);
    };
    const mine = validate(capture());
    type Entry = { revision: string; number: number; author: string };
    const [{ combinePanel }, { sameContent }, log] = await Promise.all([
      import('./combine-panel.ts'), import('./collaboration.ts'),
      request<{ revisions: Entry[]; writable: boolean }>('workspace', path + '/history'),
    ]);
    if (!log.writable) throw Error('Author access is required to combine changes.');
    const start = log.revisions.find(r => r.revision === file.revision);
    const head = log.revisions[0];
    if (!start || !head) throw Error('This design is unavailable.');
    if (start === head) {
      activity.sync(true);
      if (!dialog.open) await show();
      message('You have the latest revision. Save your edits when ready.');
      return;
    }
    const saved = (r: Entry) => request<File>('workspace', path + '/revisions/' + r.revision);
    const [base, latest] = await Promise.all([saved(start), saved(head)]);
    if (signal.aborted || active !== file) return;
    if (!sameContent(mine, capture())) throw Error('Your edit changed. Review again to include the latest text.');
    await combinePanel(root, signal, {
      base: base.document, mine, latest: latest.document, domain: latest.domain,
      from: start.number, to: head.number, author: head.author, checkpoint,
      refresh: () => run(reviewChanges),
      async save(document, requestId) {
        if (active !== file || !sameContent(mine, capture())) throw Error('Review your open edits again.');
        const keep = sameContent(document, latest.document);
        const result = await request<File & { writable?: boolean }>('workspace', path, keep ? undefined :
          { revision: head.revision, document, requestId, checkpoint: checkpoint || undefined });
        if (signal.aborted || active !== file) return;
        if (keep && (!result.writable || result.revision !== head.revision))
          throw Object.assign(Error('The saved design changed.'), { status: 409 });
        checkpointName.value = '';
        mount({ ...result, feature: file.feature, id: file.id, store: 'workspace' });
      },
    });
  }
  async function openDecisions(id?: string) {
    if (!index || !session.connected) return;
    if (!decisions) {
      const { reviewPanel } = await import('./review-panel.ts');
      if (signal.aborted) return;
      decisions = reviewPanel(root, signal, {
        request, features: () => index?.features ?? [], writable: () => !!index?.writable,
        current: () => active?.store === 'workspace' ? active : undefined,
        resume: (id) => {
          back.hidden = !id;
          back.onclick = id ? () => run(() => openDecisions(id)) : null;
        },
        async target(side) {
          const { feature: folder, id, action } = side;
          const latest = await request<File>('workspace', folder + '/' + id);
          const open = active?.store === 'workspace' && active.feature === folder && active.id === id;
          const reuse = open && latest.revision === active?.revision;
          if (dirty && !reuse) throw Error('Save your open edits or a copy before switching designs.');
          const current = reuse ? orient(editor.read().design, false) : deserialize(latest.document).design;
          return {
            current,
            inspect(draft) {
              if (signal.aborted) return;
              if (!reuse) mount({ ...latest, store: 'workspace', feature: folder, id });
              else setUrl();
              editor.inspect(action, draft);
            },
          };
        },
      });
    }
    dialog.close();
    await decisions.open(id);
  }
  get('[data-open-proposals]').onclick = () => run(async () => {
    if (!session.connected || !index?.writable || !index.proposals) return;
    const { proposalPanel } = await import('./proposal-panel.ts');
    if (signal.aborted || !dialog.open) return;
    const current = active?.store === 'workspace' && active.revision
      ? { feature: active.feature, id: active.id, revision: active.revision } : undefined;
    const pendingEdits = () => dirty || !!active && name.value.trim() !== active.document.name || !!checkpointName.value.trim();
    proposalPanel(panelDialog(root, 'proposal'), signal, {
      request, features: () => index?.features ?? [], current, dirty: pendingEdits(), enabled: !!index.proposing,
      async open(feature, id, decision) {
        const file = await request<File>('workspace', feature + '/' + id);
        if (signal.aborted || pendingEdits()) return;
        mount({ ...file, store: 'workspace', feature, id });
        if (decision.state === 'adopted' && file.revision === decision.revision)
          session.announce('Proposal adopted. To undo, open Feature designs → Proposals → Past decisions.');
      },
    });
  });
  get('[data-open-sharing]').onclick = () => run(async () => {
    if (!session.connected || !index?.writable || !index.sharing) return;
    const { sharePanel } = await import('./sharing-panel.ts');
    if (signal.aborted || !dialog.open) return;
    const current = active?.store === 'workspace' && active.revision
      ? { ...active, revision: active.revision, action: editor.read().design.selected } : undefined;
    sharePanel(panelDialog(root, 'sharing'), signal,
      { request, features: () => index?.features ?? [] }, current, dirty);
  });
  reviews.onclick = () => run(() => openDecisions());
  picker.onclick = title.onclick = () => run(() => show());
  openHistory.onclick = () => run(async () => {
    const file = active;
    if (!file?.revision || file.store !== 'workspace' || openHistory.hidden) return;
    if (!historyPanel) {
      const { revisionPanel } = await import('./revision-panel.ts');
      if (signal.aborted) return;
      historyPanel = revisionPanel(dialog, signal, request, message, draw);
    }
    const { design, parts, scenarios } = editor.read();
    const label = index?.writable ? name.value.trim() || file.document.name : file.document.name;
    const draft = dirty || label !== file.document.name ? serialize(label, design, parts, scenarios) : undefined;
    await historyPanel.open({
      path: file.feature + '/' + file.id, name: file.document.name, base: file.revision, draft,
      restored: result => {
        if (file !== active || dirty || signal.aborted) return;
        mount({ ...result, id: file.id, feature: file.feature, store: 'workspace' });
      },
    });
  });
  feature.onchange = draw;
  get('[data-close-library]').onclick = () => {
    if (!busy && mayDiscardBrief()) dialog.close();
  };
  dialog.oncancel = (e) => {
    if (busy || historyPanel?.restoring || !mayDiscardBrief()) e.preventDefault();
  };
  get('[data-return-examples]').onclick = () => {
    if (busy || !leave()) return;
    dialog.close();
    if (active) {
      discardActive();
      active = undefined;
      setUrl();
      editor.example();
      sync();
    }
  };
  function create(guided: boolean, folder = feature.value, reference?: string) {
    const blank = {
      layers: [layer('board', 'main', reference ? { reference } : {})],
      selected: 'main',
      tables: [],
      alternate: { layers: [layer('split', 'duo')], selected: 'duo' },
    };
    mount({
      store: destination(),
      feature: folder,
      id: crypto.randomUUID(),
      branch: index?.branch,
      revision: null,
      document: serialize('Untitled design', blank, [], []),
    }, guided);
  }
  get('[data-new-design]').onclick = () => {
    if (!busy && leave()) create(false);
  };
  get('[data-guided-design]').onclick = () => {
    if (!busy && leave()) create(true);
  };
  save.onclick = () => run(() => write(false));
  function copyToWorkspace() {
    if (busy || !gallery || !index?.writable) return;
    if (!index.features.length) return creatingFeature(true, true);
    feature.value = index.features[0]!.id;
    draw();
    message('Choose a workspace feature and name the copy.');
    feature.focus();
  }
  copy.onclick = () => {
    if (gallery && (browsingGallery() || !folder())) copyToWorkspace();
    else void run(() => write(true));
  };
  async function saveCurrent() {
    if (busy) return;
    if ((active?.revision || (active && pending)) && editable()) {
      name.value = active.document.name;
      checkpointName.value = pending?.checkpoint ?? '';
      feature.value = active.feature;
      await run(() => write(false));
    } else await run(() => show());
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      if (!root.querySelector('dialog[open]')) void saveCurrent();
    },
    { signal },
  );
  window.addEventListener(
    'beforeunload',
    (e) => {
      if (!locking && (dirty || hasBriefDraft() || (busy && active) || historyPanel?.restoring || decisions?.unsaved())) {
        e.preventDefault();
      }
    },
    { signal },
  );
  document.addEventListener(
    'astro:before-preparation',
    (e) => {
      if (!mayDiscardBrief() || !leave()) e.preventDefault();
      else discardActive();
    },
    { signal },
  );
  return {
    sync,
    saveCurrent,
    key,
    get domain() {
      return active?.store === 'workspace' ? active.domain ?? '' : active?.feature;
    },
    get writable() {
      return editable();
    },
    get dirty() {
      return dirty;
    },
    get active() {
      return active;
    },
    async start(scenes: { scene: string }[]) {
      if (params.has('review') || params.has('feature') || params.has('design') || params.has('workspace')) await run(() => show(true));
      else if (params.get('compose') === 'guided' || params.get('compose') === 'open') {
        const match = scenes.find((r) => r.scene === params.get('match'));
        create(params.get('compose') === 'guided', 'schedule', match?.scene);
      }
    },
  };
}
