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
  id: string; name: string; inDesign?: boolean; purpose?: string; summary?: string;
  designs: { id: string; name: string; invalid?: boolean }[];
};
type Index = { features: Feature[]; branch?: string; writable: boolean };
type File = { feature: string; id: string; revision: string | null; document: Document; branch?: string };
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
async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(asset('playground/library/' + path + '.json'), {
    cache: 'no-store',
    ...(body && {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', 'X-Aura-Design': '1' },
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(result?.error ?? 'Could not open this design. Check the branch and link.');
  return result;
}

export function designLibrary(root: HTMLElement, signal: AbortSignal, editor: Editor) {
  const get = <T extends HTMLElement = HTMLButtonElement>(s: string) => root.querySelector<T>(s)!;
  const dialog = get<HTMLDialogElement>('[data-library-dialog]');
  const feature = get<HTMLSelectElement>('[data-feature-picker]');
  const createForm = get<HTMLFormElement>('[data-feature-form]');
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
    active: File | undefined,
    dirty = false,
    busy = false;
  let last: Content | undefined;
  const params = new URLSearchParams(location.search);
  const key = () => (active ? active.feature + '/' + active.id : editor.study());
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
      last.design.alternate?.layers !== d.alternate?.layers ||
      last.parts.length !== next.parts.length ||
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
      (dirty ? 'Unsaved changes' : index?.writable ? 'Saved locally' : 'Read-only build');
    picker.ariaLabel = 'Feature designs' + (dirty ? ', unsaved changes' : '');
  }
  function setUrl() {
    const url = new URL(location.href);
    for (const k of ['example', 'feature', 'design', 'preview', 'point', 'compose', 'match']) url.searchParams.delete(k);
    if (active?.revision) {
      url.searchParams.set('feature', active.feature);
      url.searchParams.set('design', active.id);
    }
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
    const f = feature.value;
    if (!validSlug(f) || !validSlug(id)) throw Error('Invalid design link.');
    const file = await request<File>(f + '/' + id);
    if (!signal.aborted) mount({ ...file, feature: f, id });
  }
  function draw() {
    const folder = index?.features.find((f) => f.id === feature.value);
    newFeature.hidden = !index?.writable;
    info.hidden = !folder?.inDesign;
    info.querySelector('strong')!.textContent = folder?.purpose ?? '';
    info.querySelector('p')!.textContent = folder?.summary ?? '';
    const same = active?.feature === feature.value;
    list.replaceChildren();
    for (const d of folder?.designs ?? []) {
      const button = document.createElement('button');
      button.disabled = !!d.invalid;
      button.textContent = d.name;
      const caption = document.createElement('small');
      caption.textContent = d.invalid ? 'Check file' : same && active?.id === d.id ? 'Reopen' : 'Open  ↗';
      button.append(caption);
      button.onclick = () => run(() => read(d.id));
      list.append(button);
    }
    if (!list.childElementCount) list.textContent = 'No saved designs for this feature yet.';
    save.hidden = !index?.writable || !same;
    copy.hidden = !index?.writable || (!!same && !active?.revision);
    copy.textContent = same ? 'Save a copy' : 'Save as new';
    get('[data-new-design]').hidden = !index?.writable;
    name.parentElement!.hidden = !index?.writable;
    get('[data-name-label]').textContent = active ? 'Design name' : 'Save current example as';
    message(
      index?.writable
        ? (dirty ? 'Unsaved changes' : 'Local checkout') + ' · ' + index.branch
        : 'Read-only build · Save from a local checkout',
    );
  }
  function chooseFeature(folder: Feature) {
    return new Option(folder.name + (folder.inDesign ? ' · In design' : ''), folder.id);
  }
  function creatingFeature(on: boolean) {
    createForm.hidden = !on;
    get('[data-design-browser]').hidden = get('[data-design-footer]').hidden = on;
    get('#pg-files-title').textContent = on ? 'New feature' : 'Feature designs';
    if (on) {
      createForm.reset();
      message('In design · ' + index?.branch);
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
    if (busy || !index?.writable || !leave()) return;
    const fields = new FormData(createForm);
    const label = String(fields.get('feature')).trim();
    const id = slug(label);
    if (!validSlug(id)) return message('Start the feature name with a letter.', true);
    const collection = index;
    void run(async () => {
      message('Creating feature…');
      const folder = await request<Feature>('features/' + id + '/new', {
        branch: collection.branch, name: label, purpose: fields.get('purpose'), summary: fields.get('summary'),
      });
      if (signal.aborted) return;
      collection.features.push(folder);
      feature.add(chooseFeature(folder));
      feature.value = folder.id;
      creatingFeature(false);
      create(true);
    });
  };
  async function show(initial = false) {
    creatingFeature(false);
    const direct = initial && params.get('design');
    name.value = active?.document.name ?? get<HTMLSelectElement>('[data-study]').selectedOptions[0]!.text;
    if (!direct) dialog.showModal();
    message('Opening collection…');
    index = await request<Index>('index');
    if (signal.aborted) return;
    feature.replaceChildren(...index.features.map(chooseFeature));
    const target = active?.feature ?? (initial ? params.get('feature') : null) ?? editor.study();
    if (index.features.some((f) => f.id === target)) feature.value = target;
    draw();
    if (direct) {
      if (!params.get('feature') || feature.value !== target) throw Error('Feature not found.');
      await read(direct);
    }
  }
  async function write(asCopy: boolean) {
    if (!index?.writable) return;
    const f = feature.value,
      label = name.value.trim();
    const id = asCopy || !active?.revision ? slug(label) : active.id;
    if (!validSlug(id)) throw Error('Start the name with a letter.');
    if (asCopy && active?.feature === f && label === active.document.name)
      throw Error('Give this copy its own name.');
    if (asCopy && index.features.find((x) => x.id === f)?.designs.some((d) => d.id === id))
      throw Error('Choose a different name for the copy.');
    const { design, parts, scenarios } = editor.read();
    const doc = validate(serialize(label, design, parts, scenarios));
    if (new TextEncoder().encode(format(doc)).length > limit)
      throw Error('This design exceeds the 1 MiB save limit.');
    const branch = asCopy ? index.branch : (active?.branch ?? index.branch);
    const revision = asCopy ? null : (active?.revision ?? null);
    message('Saving locally…');
    const result = await request<File>(f + '/' + id, { branch, revision, document: doc });
    if (signal.aborted) return;
    const file = { ...result, feature: f, id, branch };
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
  copy.onclick = () => run(() => write(true));
  window.addEventListener(
    'keydown',
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      if (busy || root.querySelector('dialog[open]')) return;
      if (active?.revision && index?.writable) {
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
    get writable() {
      return !!index?.writable;
    },
    get dirty() {
      return dirty;
    },
    get active() {
      return active;
    },
    async start(scenes: { scene: string }[]) {
      if (params.has('feature') || params.has('design')) await run(() => show(true));
      else if (params.get('compose') === 'guided' || params.get('compose') === 'open') {
        const match = scenes.find((r) => r.scene === params.get('match'));
        create(params.get('compose') === 'guided', 'schedule', match?.scene);
      }
    },
  };
}
