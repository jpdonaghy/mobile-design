import { asset } from '../paths.ts';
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
import { type Design } from './model.ts';

type Feature = {
  id: string; name: string; inDesign?: boolean; purpose?: string; summary?: string; brief?: string;
  designs: { id: string; name: string; invalid?: boolean }[];
};
type Store = 'workspace' | 'library';
type Index = { features: Feature[]; branch?: string; writable: boolean; workspace?: boolean };
type File = {
  store: Store; feature: string; id: string; revision: string | null; document: Document;
  branch?: string; domain?: string;
};
type Content = { design: Design; parts: Layer[]; scenarios: Scenario[] };
type Editor = {
  read(): Content;
  load(content: Content, key: string, revision: string | null, guided?: boolean): void;
  example(): void;
  study(): string;
  saved(design: Design, key: string): void;
};
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 63);
async function request<T>(store: Store, path: string, body?: object): Promise<T> {
  const response = await fetch(asset('playground/' + store + '/' + path + '.json'), {
    cache: 'no-store',
    redirect: 'error',
    headers: {
      ...((body || store === 'workspace') && { 'X-Aura-Design': '1' }),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    ...(body && { method: 'PUT', body: JSON.stringify(body) }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(result?.error ?? (store === 'workspace'
      ? 'Could not reach the local workspace. Check the service and try again.'
      : 'Could not open this design. Check the branch and link.'));
  return result;
}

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
  const list = get<HTMLElement>('[data-design-list]');
  const status = get<HTMLElement>('[data-file-note]');
  const picker = get('[data-open-library]'),
    title = get('[data-file-title]');
  const save = get('[data-write-design]'),
    copy = get('[data-copy-design]');
  let index: Index | undefined,
    gallery: Feature[] | undefined,
    active: File | undefined,
    dirty = false,
    busy = false;
  let last: Content | undefined;
  const params = new URLSearchParams(location.search);
  // The same feature/design pair may exist in both stores. Keep navigation, the editor's
  // history and its cached scenarios separate, including after switching stores.
  const key = () => active
    ? (active.store === 'workspace' ? 'local:' : '') + active.feature + '/' + active.id
    : editor.study();
  const destination = (): Store => gallery ? 'workspace' : 'library';
  const optionValue = (store: Store, id: string) => gallery && store === 'library' ? 'library:' + id : id;
  const browsingGallery = () => feature.value.startsWith('library:');
  const folder = () => browsingGallery()
    ? gallery?.find((f) => optionValue('library', f.id) === feature.value)
    : index?.features.find((f) => f.id === feature.value);
  const editable = () => !!index?.writable && active?.store === destination();
  let pending: { signature: string; requestId: string } | undefined;
  const message = (text: string, error = false) => {
    status.textContent = text;
    status.toggleAttribute('data-error', error);
  };
  function sync(force = false) {
    title.hidden = !active;
    get('[data-study]').hidden = !!active;
    if (!active) {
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
      dirty =
        !active.revision ||
        JSON.stringify(serialize(active.document.name, d, next.parts, next.scenarios)) !==
          JSON.stringify(active.document);
      last = { ...next, parts: [...next.parts] };
    }
    title.textContent = active.document.name;
    title.toggleAttribute('data-dirty', dirty);
    title.title =
      active.document.name +
      ' · ' +
      (dirty ? 'Unsaved changes' : active.store === 'workspace' ? 'Saved to workspace' :
        gallery ? 'Gallery · Save a copy to edit in your workspace' :
        index?.writable ? 'Saved locally' : 'Read-only build');
    picker.ariaLabel = 'Feature designs' + (dirty ? ', unsaved changes' : '');
  }
  function setUrl() {
    const url = new URL(location.href);
    for (const k of ['example', 'workspace', 'feature', 'design', 'preview', 'point', 'compose', 'match']) url.searchParams.delete(k);
    if (active?.store === 'workspace') url.searchParams.set('workspace', 'local');
    if (active?.store === 'workspace' || active?.revision) url.searchParams.set('feature', active.feature);
    if (active?.revision) url.searchParams.set('design', active.id);
    history.replaceState(history.state, '', url);
  }
  const leave = () => !dirty || confirm('Discard unsaved changes to ' + active!.document.name + '?');
  function mount(file: File, guided?: boolean) {
    const content = deserialize(file.document);
    active = file;
    last = undefined;
    editor.load(content, key(), file.revision, guided);
    setUrl();
    sync(true);
    dialog.close();
  }
  async function run(work: () => Promise<void>) {
    if (busy) return;
    busy = true;
    dialog.setAttribute('aria-busy', 'true');
    name.disabled = true;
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
      name.disabled = false;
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
  function draw() {
    get('[data-design-browser]').hidden = get('[data-design-footer]').hidden = !index;
    if (!index) return;
    const selected = folder();
    const canSave = index.writable && !!selected && !browsingGallery();
    const same = active && selected && optionValue(active.store, active.feature) === feature.value;
    newFeature.hidden = !index.writable;
    info.hidden = !selected?.inDesign;
    info.querySelector('strong')!.textContent = selected?.purpose ?? '';
    const summary = info.querySelector('p')!;
    summary.textContent = selected?.summary ?? '';
    summary.hidden = !selected?.summary;
    const details = info.querySelector('details')!;
    details.hidden = !selected?.brief;
    details.open = !!selected?.brief && selected.brief.length <= 400;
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
      list.textContent = !selected && gallery
        ? 'Create a feature to start designing, or choose a Gallery feature above.'
        : 'No saved designs for this feature yet.';
    save.hidden = !canSave || !same;
    copy.hidden = canSave ? !!same && !active?.revision : !index.writable || !gallery || (!!selected && !same);
    copy.textContent = !canSave ? (active ? 'Copy to workspace' : 'Save example') :
      same ? 'Save a copy' : 'Save as new';
    get('[data-new-design]').hidden = !canSave;
    // Static Gallery builds can still start a disposable Guided design.
    get('[data-guided-design]').hidden = !selected || browsingGallery();
    name.parentElement!.hidden = !canSave;
    get('[data-name-label]').textContent = active ? 'Design name' : 'Save current example as';
    if (gallery) {
      message(browsingGallery() ? 'Gallery · Read only' :
        !index.writable ? 'Local workspace · Read only' :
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
        ? 'Saves the brief in your local workspace. Save the design separately when you’re ready.'
        : 'Creates a local feature marked In design and opens an empty guided screen. Save your design when you’re ready.';
      message(gallery ? 'Local workspace' : 'In design · ' + index?.branch);
      createForm.querySelector('input')!.focus();
    }
  }
  newFeature.onclick = () => {
    if (!busy && index?.writable) creatingFeature(true);
  };
  get('[data-cancel-feature]').onclick = () => {
    if (busy) return;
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
    local.label = 'Local workspace';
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
  async function show(initial = false) {
    creatingFeature(false);
    index = undefined;
    draw();
    const direct = initial && params.get('design');
    name.value = active?.document.name ?? get<HTMLSelectElement>('[data-study]').selectedOptions[0]!.text;
    if (!direct) dialog.showModal();
    message('Opening collection…');
    const checkout = await request<Index>('library', 'index');
    if (signal.aborted) return;
    const workspaceLink = new URL(location.href).searchParams.get('workspace');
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
    else index = await request<Index>('workspace', 'index');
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
    if (direct) {
      if (!target) throw Error('Feature not found.');
      await read(direct);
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
      : undefined;
    const body = { branch, revision, document: doc, source };
    const signature = store === 'workspace' ? JSON.stringify([path, body]) : undefined;
    const retry = !!signature && pending?.signature === signature;
    // A copy can appear in the refreshed index after its first response was lost.
    if (asCopy && !retry && folder()?.designs.some((d) => d.id === id))
      throw Error('Choose a different name for the copy.');
    if (signature && !retry) pending = { signature, requestId: crypto.randomUUID() };
    message(store === 'workspace' ? 'Saving to workspace…' : 'Saving locally…');
    const result = await request<File>(store, path, { ...body, requestId: pending?.requestId });
    pending = undefined;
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
  picker.onclick = title.onclick = () => run(() => show());
  feature.onchange = draw;
  get('[data-close-library]').onclick = () => {
    if (!busy) dialog.close();
  };
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  get('[data-return-examples]').onclick = () => {
    if (busy || !leave()) return;
    dialog.close();
    if (active) {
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
  window.addEventListener(
    'keydown',
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      if (busy || root.querySelector('dialog[open]')) return;
      if (active?.revision && editable()) {
        name.value = active.document.name;
        feature.value = active.feature;
        void run(() => write(false));
      } else void run(() => show());
    },
    { signal },
  );
  window.addEventListener(
    'beforeunload',
    (e) => {
      if (dirty || (busy && active)) {
        e.preventDefault();
      }
    },
    { signal },
  );
  document.addEventListener(
    'astro:before-preparation',
    (e) => {
      if (!leave()) e.preventDefault();
    },
    { signal },
  );
  return {
    sync,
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
      if (params.has('feature') || params.has('design') || params.has('workspace')) await run(() => show(true));
      else if (params.get('compose') === 'guided' || params.get('compose') === 'open') {
        const match = scenes.find((r) => r.scene === params.get('match'));
        create(params.get('compose') === 'guided', 'schedule', match?.scene);
      }
    },
  };
}
