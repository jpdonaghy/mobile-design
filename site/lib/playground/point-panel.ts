import type { domainPanel } from './domain-panel.ts';
import type { designLibrary } from './library.ts';
import { isSplit, orient, type Design } from './model.ts';
import type { Finding } from './checks.ts';
import { pointError, pointFindings, type ReviewPoint } from './points.ts';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};

export function pointPanel(
  root: HTMLElement,
  domain: ReturnType<typeof domainPanel>,
  files: ReturnType<typeof designLibrary>,
  read: () => Design,
  change: (points: ReviewPoint[]) => void,
  play: (point: ReviewPoint) => void,
  beginPreview: () => void,
) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const dialog = get<HTMLDialogElement>('[data-points-dialog]');
  const list = get('[data-point-list]');
  const message = get('[data-point-message]');
  const saveDesign = get<HTMLButtonElement>('[data-save-points]');
  const add = get<HTMLFormElement>('[data-add-point]');
  const input = get<HTMLInputElement>('#pg-point-name');
  const submit = add.querySelector('button')!;
  const guide = get<HTMLDetailsElement>('[data-point-guide]');
  const hint = guide.querySelector('input')!;
  const tip = get('[data-review-hint]');
  function allowForm(show: boolean) {
    input.disabled = submit.disabled = !show;
    add.querySelector('label')!.hidden = input.parentElement!.hidden = guide.hidden = !show;
  }
  function withHint(point: ReviewPoint) {
    const next = { ...point };
    if (hint.value.trim()) next.hint = hint.value.trim();
    else delete next.hint;
    return next;
  }
  const controls = get('[data-point-tools]');
  const replay = get<HTMLButtonElement>('[data-replay-point]');
  const back = get('[data-return-review]');
  const home = back.parentElement!;
  const simulation = get('[data-simulation]');
  const params = new URLSearchParams(location.search);
  const initial = params.get('point');
  let editing: ReviewPoint | undefined;
  let repair: ReviewPoint | undefined;
  const resume = el('button');
  resume.hidden = true;
  resume.dataset.repairPoint = '';
  resume.onclick = () => show('', repair?.id);
  controls.append(resume);
  let preview = false;
  let lastPlayed: { key: string; id: string } | undefined;
  let copyAfterSave: string | undefined;
  let problem = '';
  let previous: Design | undefined,
    prior: Finding[] | undefined,
    findings: Finding[] = [];
  const points = () => read().points ?? [];
  const writable = () => !!files.active && files.writable;
  function note(text: string, error = false) {
    message.textContent = text;
    message.toggleAttribute('data-error', error);
  }
  function url(id?: string) {
    const link = new URL(location.href);
    if (id) link.searchParams.set('point', id);
    else link.searchParams.delete('point');
    return link;
  }
  function updateUrl(id?: string) {
    const next = url(id);
    if (next.href !== location.href) history.replaceState(history.state, '', next);
  }
  function start(id: string) {
    const point = points().find((p) => p.id === id);
    try {
      if (!point) throw Error('This review point is missing from this revision.');
      play(point);
      dialog.close();
      updateUrl(!files.dirty ? id : undefined);
    } catch (e) {
      show(e instanceof Error ? e.message : 'Unable to play this point.');
    }
  }
  function describe(point: ReviewPoint) {
    const page = orient(read(), false).layers.find((p) => p.id === point.start.page);
    const actor = (domain.domain?.participants ?? read().roles)?.find((p) => p.id === point.start.person);
    const changes = point.records?.changes.length ?? 0;
    return [actor?.name, page?.label, point.conditions?.mode === 'today' ? 'Buildable today' : '',
      changes ? changes + (changes === 1 ? ' changed record' : ' changed records') : '',
      point.records?.attempts.some((a) => a.retry) ? 'Retry available' : '',
      point.records?.filters.length ? 'List filters' : '']
      .filter(Boolean)
      .join(' · ');
  }
  function button(text: string, action: () => void) {
    const b = el('button', text);
    b.type = 'button';
    b.onclick = action;
    return b;
  }
  function save(next: ReviewPoint[], text: string) {
    copyAfterSave = next.find(p => !points().includes(p))?.id;
    change(next);
    show();
    note(text + ' Save the design to keep this change.');
  }
  function draft(id: string, name: string): ReviewPoint {
    const point = { id, name, ...domain.capture() };
    const error = pointError(read(), domain.domain, point);
    if (error) throw Error(error);
    return point;
  }
  function show(error = '', repairId?: string) {
    let openRepair: (() => void) | undefined;
    editing = undefined;
    add.hidden = !writable();
    saveDesign.parentElement!.hidden = add.hidden || !files.dirty;
    input.value = hint.value = '';
    guide.open = false;
    allowForm(true);
    submit.textContent = 'Add point';
    note(
      error ||
        (points().length
          ? 'Choose a point to start a fresh preview.'
          : 'Save a starting point for someone else to try.'),
      !!error,
    );
    problem = '';
    if (!add.hidden) {
      try {
        if (!preview || isSplit(read())) throw Error('Open a responsive screen in Preview to capture it.');
        const candidate = draft('preview', 'Preview');
        const records = candidate.records;
        const included = [
          candidate.conditions && 'conditions and submitted answers',
          records?.changes.length && 'submitted values',
          records?.filters.some((f) => f.search) && 'search text',
        ].filter(Boolean);
        get('[data-point-detail]').textContent = describe(candidate) +
          (included.length ? '. This saves ' + included.join(' and ') + ' in the design. Use fictional data.'
            : records ? '. Unsubmitted answers are excluded.' : ' · Starts from the authored data.');
      } catch (e) {
        problem = e instanceof Error ? e.message : 'Open a screen in Preview first.';
        get('[data-point-detail]').textContent = problem;
      }
      allowForm(!problem);
    }
    list.replaceChildren();
    for (const p of points()) {
      const error = pointError(read(), domain.domain, p);
      const row = el('div');
      const open = button('', () => start(p.id));
      open.dataset.playPoint = p.id;
      open.disabled = !!error;
      open.append(el('strong', p.name), el('small', error || describe(p)));
      if (!error && p.hint) open.append(el('small', p.hint));
      row.toggleAttribute('data-error', !!error);
      row.toggleAttribute('data-current', p.id === domain.playing);
      row.append(open);
      if (!error) {
        const copy = button('Copy link', async () => {
          if (!files.active?.revision || files.dirty)
            return note('Save this design before copying a link.', true);
          try {
            await navigator.clipboard.writeText(url(p.id).href);
            note(files.active.store === 'workspace'
              ? 'Local link copied. It opens the latest saved design in this workspace.'
              : 'Link copied. Open it on a build or checkout of this revision.');
          } catch {
            const field = el('input');
            field.readOnly = true;
            field.value = url(p.id).href;
            field.ariaLabel = 'Review link';
            message.replaceChildren(field);
            field.select();
          }
        });
        copy.dataset.copyPoint = p.id;
        copy.ariaLabel = 'Copy link to ' + p.name;
        row.append(copy);
      }
      if (writable()) {
        const editPoint = () => {
          editing = p;
          allowForm(true);
          input.value = p.name;
          hint.value = p.hint ?? '';
          guide.open = !!p.hint;
          submit.textContent = 'Update';
          input.select();
          const replace = button('Replace with current view', () => {
            try {
              const name = input.value.trim();
              if (
                !name ||
                points().some((other) => other !== p && other.name.toLowerCase() === name.toLowerCase())
              )
                return note('Give this point a unique name.', true);
              const next = withHint(draft(p.id, name));
              save(
                points().map((other) => (other === p ? next : other)),
                'Starting point replaced.',
              );
            } catch (e) {
              note((e as Error).message, true);
            }
          });
          replace.disabled = !!problem;
          const begin = button('Open Preview to replace', () => {
            if (input.value !== p.name || hint.value !== (p.hint ?? ''))
              return note('Choose Update to keep your edited name and tip before opening Preview.', true);
            repair = p;
            dialog.close();
            beginPreview();
          });
          begin.hidden = preview && !isSplit(read());
          replace.hidden = !begin.hidden;
          const uses = orient(read(), false).layers.filter((s) => s.samplePoint === p.id).length;
          const remove = button('Remove', () =>
            save(
              points().filter((other) => other !== p),
              uses ? 'Point removed. Its screens now use table rows.' : 'Point removed.',
            ),
          );
          remove.dataset.removePoint = p.id;
          get('[data-point-detail]').replaceChildren(
            begin,
            replace,
            remove,
            button('Cancel', () => show()),
          );
          const impact = uses ? ' Used as a sample on ' + uses + (uses === 1 ? ' screen.' : ' screens.') : '';
          note((!begin.hidden
            ? 'In Preview, navigate to the new starting view, then choose Replace “' + p.name + '”.'
            : problem || 'Replace the starting view to keep this link. Update changes only the name and tip.') + impact);
        };
        if (p.id === repairId) openRepair = editPoint;
        const edit = button('Edit', editPoint);
        edit.ariaLabel = 'Edit ' + p.name;
        row.append(edit);
      }
      list.append(row);
    }
    if (!dialog.open) dialog.showModal();
    openRepair?.();
  }
  add.onsubmit = (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name || !writable()) return note('Give this point a name.', true);
    if (points().some((p) => p !== editing && p.name.toLowerCase() === name.toLowerCase()))
      return note('Choose a different name for this point.', true);
    try {
      if (editing)
        save(
          points().map((p) => (p === editing ? withHint({ ...p, name }) : p)),
          'Review point updated.',
        );
      else save([...points(), withHint(draft(crypto.randomUUID(), name))], 'Point added.');
    } catch (e) {
      note((e as Error).message, true);
    }
  };
  async function saveFromPoints() {
    if (!writable() || dialog.inert) return;
    if (editing || input.value.trim() || hint.value.trim()) {
      note('Choose ' + submit.textContent + ' before saving the design.', true);
      return input.focus();
    }
    if (!files.dirty) return;
    dialog.inert = true;
    try {
      await files.saveCurrent();
    } finally {
      dialog.inert = false;
    }
    // The library takes over for naming, retries and conflicts.
    if (files.dirty) return dialog.close();
    show();
    note(points().length ? 'Design saved. Copy a link to share a point.' : 'Design saved.');
    const copy = [...list.querySelectorAll<HTMLButtonElement>('[data-copy-point]')]
      .find(b => b.dataset.copyPoint === copyAfterSave);
    (copy ?? get('[data-close-points]')).focus();
  }
  dialog.oncancel = (e) => {
    if (dialog.inert) e.preventDefault();
  };
  saveDesign.onclick = saveFromPoints;
  dialog.onkeydown = (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
    e.preventDefault();
    e.stopPropagation();
    void saveFromPoints();
  };
  get('[data-open-points]').onclick = () => show();
  get('[data-close-points]').onclick = () => dialog.close();
  replay.onclick = () => {
    if (lastPlayed?.key === files.key()) start(lastPlayed.id);
  };
  return {
    show,
    async openLink() {
      if (
        !initial ||
        params.get('feature') !== files.active?.feature ||
        params.get('design') !== files.active?.id
      )
        return;
      const key = files.key();
      await domain.ready;
      if (files.key() === key && root.isConnected) start(initial);
    },
    display(inPreview: boolean) {
      preview = inPreview;
      if (!preview || (repair && !points().includes(repair))) repair = undefined;
      resume.hidden = !repair;
      if (repair) resume.textContent = 'Replace “' + repair.name + '”';
      const current = points().find((p) => p.id === domain.playing);
      controls.hidden = !preview || !files.active || isSplit(read()) || (!points().length && !writable());
      if (preview && !back.hidden) {
        if (back.parentElement !== simulation) simulation.append(back);
      } else if (back.parentElement !== home) get('[data-draft-status]').after(back);
      simulation.hidden = controls.hidden && get('[data-sim-controls]').hidden && back.parentElement !== simulation;
      get('[data-point-count]').textContent = String(points().length || '');
      // Leaving Preview discards the simulation. Keep a way back to the
      // same review after inspecting Design, without implying it is live.
      if (current) lastPlayed = { key: files.key(), id: current.id };
      if (lastPlayed?.key !== files.key()) lastPlayed = undefined;
      const recent = points().find((p) => p.id === lastPlayed?.id);
      replay.hidden = !recent;
      if (recent) {
        replay.querySelector('span')!.textContent = 'Replay · ' + recent.name;
        replay.title = 'Replay · ' + recent.name;
      }
      tip.hidden = !current?.hint;
      tip.textContent = current?.hint ?? '';
      if (!current && location.search.includes('point=')) updateUrl();
    },
    checks() {
      const d = read();
      if (
        previous?.layers === d.layers &&
        previous.tables === d.tables &&
        previous.roles === d.roles &&
        previous.points === d.points &&
        prior === domain.findings
      )
        return findings;
      prior = domain.findings;
      previous = d;
      findings = [...prior, ...pointFindings(d, domain.domain)];
      return findings;
    },
  };
}
