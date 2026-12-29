// The proposed design stays separate from the editor until an author confirms
// a specific comparison. Playback borrows its own Preview session and records.
import '../../styles/playground-decisions.css';
import '../../styles/playground-proposals.css';
import { borrowViews } from '../aura-views.ts';
import { deserialize, type Document } from './document.ts';
import { loadDomain } from './domain-panel.ts';
import { designFindings } from './findings.ts';
import type {
  Base, Decision, Permit, PermitPreview, PermitRequest, ProposalAccess, ProposalDetail, ProposalSummary,
} from './proposal-contract.ts';
import { button, control, errorText, node, path, savedDesign, savedRevisions, type Connection } from './review-builder.ts';
import { playDesign } from './review-preview.ts';
import { renderChanges, renderScreens } from './revision-panel.ts';
import { exactPayload, until, who } from './sharing-panel.ts';

type API = Pick<Connection, 'features' | 'request'> & {
  current?: Base; dirty: boolean; enabled: boolean;
  open(feature: string, id: string, decision: ProposalSummary): Promise<void>;
};

const states = { submitted: 'Awaiting review', adopted: 'Adopted', declined: 'Declined', undone: 'Undone' };

const warning = 'Revocation and expiry stop future access and adoption. They cannot recall data already read.';
const access = 'proposals/access/';

function bar(...controls: HTMLElement[]) {
  const row = node('div', '', 'dr-bar');
  row.append(...controls);
  return row;
}

function describe(doc: Document) {
  const names = node('div', '', 'pp-description');
  const group = (title: string, items: string[]) => {
    if (items.length) names.append(node('strong', title), node('span', items.join(' · ')));
  };
  group('Phone', doc.layouts.phone.map(layer => layer.label));
  group('Duo', doc.layouts.split.map(layer => layer.label));
  group('Data', doc.tables.map(t => t.name + ' (' + t.rows.length + ' records)'));
  group('Roles', doc.roles?.map(r => r.name) ?? []);
  group('Review points', doc.points?.map(p => p.name) ?? []);
  return names;
}

function comparison(current: Document, proposed: Document, left: string, right: string) {
  const root = node('div', '', 'pp-compare');
  const grid = node('div', '', 'pg-comparison');
  const screens = node('section', '', 'pg-revision-art');
  const label = node('label', 'Screen');
  const note = node('small');
  note.dataset.renderNote = '';
  const select = node('select');
  select.dataset.historyScreen = '';
  label.append(note, select);
  const pair = node('div', '', 'pg-revision-pair');
  for (const caption of [left, right]) {
    const col = node('figure');
    const view = node('div');
    view.dataset.historyScreenView = '';
    view.inert = true;
    col.append(node('figcaption', caption), view);
    pair.append(col);
  }
  screens.append(label, pair);
  const diff = node('section', '', 'pg-revision-diff');
  const list = node('div');
  list.dataset.historyChanges = '';
  list.tabIndex = 0;
  list.setAttribute('role', 'region');
  list.setAttribute('aria-label', 'Changes from ' + left + ' to ' + right);
  diff.append(node('h3', renderChanges(list, current, proposed)), list);
  grid.append(screens, diff);
  root.append(grid);
  return { root, mount: () => renderScreens(root, current, proposed, 'Current renderer') };
}

async function checks(info: ProposalDetail, left: string, right: string) {
  const provider = await loadDomain(info.domain);
  const issues = node('details');
  const summary = node('summary');
  issues.append(summary);
  const counts = [];
  for (const [label, doc] of [[left, info.adoption?.before ?? info.current], [right, info.candidate]] as const) {
    const { design, scenarios } = deserialize(doc);
    const findings = designFindings(design, scenarios, provider);
    counts.push(label + ' · ' + (findings.length ? findings.length + ' to review' : 'No findings'));
    if (findings.length) {
      const list = node('ul');
      for (const f of findings) list.append(node('li', f.path + ' · ' + f.message));
      issues.append(node('strong', label), list);
    }
  }
  summary.textContent = 'Checks · ' + counts.join(' → ');
  return issues.childElementCount === 1 ? node('small', summary.textContent) : issues;
}

export function proposalPanel(dialog: HTMLDialogElement, signal: AbortSignal, api: API) {
  const title = dialog.querySelector('h2')!;
  const body = dialog.querySelector<HTMLElement>('[data-decision-body]')!;
  const note = dialog.querySelector<HTMLElement>('[data-decision-message]')!;
  const close = dialog.querySelector<HTMLButtonElement>('[data-close-proposals]')!;
  let busy = false;
  let release: (() => void) | undefined;
  let timer: number | undefined;
  let generation = 0;
  const live = () => dialog.open && !signal.aborted;
  function clear() {
    ++generation;
    clearTimeout(timer);
    release?.();
    release = undefined;
    body.replaceChildren();
    note.textContent = '';
  }
  function show(name: string, ...items: HTMLElement[]) {
    clear();
    title.textContent = name;
    body.append(...items);
    body.scrollTop = 0;
    title.focus({ preventScroll: true });
  }
  async function run(work: () => Promise<void>) {
    if (busy || !live()) return;
    busy = body.inert = true;
    const previous = document.activeElement;
    note.textContent = 'Checking workspace…';
    try {
      await work();
      if (note.textContent === 'Checking workspace…') note.textContent = '';
    } catch (e) {
      if (live()) note.textContent = errorText(e);
    } finally {
      busy = body.inert = false;
      if (live() && previous instanceof HTMLElement && body.contains(previous)) previous.focus({ preventScroll: true });
    }
  }
  const back = () => button('All proposals', () => run(inbox));
  const destination = (p: Permit | ProposalSummary) => {
    const feature = api.features().find(f => f.id === p.base.feature);
    return [feature?.name, p.name, path(p.base)].filter(Boolean).join(' · ');
  };
  const credit = (p: ProposalSummary) => destination(p) + ' · Base revision ' + p.number + ' · ' + who(p.recipient);
  const reload = () => button('Refresh', () => run(inbox));

  async function inbox() {
    const [rows, grants] = await Promise.all([
      api.request<ProposalSummary[]>('workspace', 'proposals'),
      api.enabled ? api.request<ProposalAccess>('workspace', access + 'index')
        : Promise.resolve({ permits: [], recipients: [] }),
    ]);
    if (!live()) return;
    const actions = bar(reload());
    if (api.enabled) actions.append(button('New access', () => authorize(grants), 'dr-primary'));
    const inboxList = node('div', '', 'pp-list');
    function list(items: ProposalSummary[]) {
      inboxList.replaceChildren();
      const count = items.filter(item => item.state === 'submitted').length;
      inboxList.append(node('h3', 'Awaiting review · ' + count));
      if (!count) inboxList.append(node('small', api.enabled
        ? 'New submissions appear here. Start with a saved revision or save a blank design in Feature designs.'
        : 'Proposal access is disabled. Previously saved decisions are still available.'));
      let historical = false;
      for (const item of items.toSorted((a, b) => Number(b.state === 'submitted') - Number(a.state === 'submitted'))) {
        if (item.state !== 'submitted' && !historical) {
          inboxList.append(node('h3', 'Past decisions'));
          historical = true;
        }
        const details = node('div');
        details.append(node('strong', item.title), node('small', credit(item)), node('small',
          [states[item.state], item.adopter, new Date(item.createdAt).toLocaleString()].filter(Boolean).join(' · ')));
        const review = button(item.state === 'adopted' ? 'Review or undo' : 'Review proposal', () => run(() => inspect(item.id)));
        review.setAttribute('aria-description', item.title);
        const row = bar(details, review);
        row.dataset.proposalId = item.id;
        inboxList.append(row);
      }
    }
    list(rows);
    show('Design proposals', actions, inboxList);
    if (api.dirty) note.textContent = 'You can review now. Save your open edits before adopting or undoing a proposal.';
    if (grants.permits.length) {
      const active = node('div', '', 'pp-list');
      active.append(node('h3', 'Proposal access'));
      for (const permit of grants.permits) {
        const details = node('div');
        details.append(node('strong', who(permit.recipient)),
          node('small', destination(permit) + ' · Revision ' + permit.number + ' · Until ' + until(permit.expiresAt)));
        const revoke = button('Revoke', () => run(async () => {
          await api.request('workspace', access + 'revoke', { id: permit.id });
          await inboxRefresh('Proposal access revoked.');
        }));
        revoke.setAttribute('aria-description', who(permit.recipient));
        active.append(bar(details, revoke));
      }
      active.append(node('small', warning));
      body.append(active);
    }
    // A submission can arrive while a designer waits here. Never interrupt
    // an open comparison or move focus during a decision.
    const page = generation;
    let snapshot = JSON.stringify(rows);
    async function poll() {
      if (!live() || page !== generation) return;
      timer = window.setTimeout(poll, 4000);
      if (busy || document.hidden) return;
      if (grants.permits.some(g => Date.parse(g.expiresAt) <= Date.now())) return run(inbox);
      try {
        const items = await api.request<ProposalSummary[]>('workspace', 'proposals');
        if (page !== generation || !live() || busy || snapshot === JSON.stringify(items)) return;
        const focused = document.activeElement?.closest<HTMLElement>('[data-proposal-id]')?.dataset.proposalId;
        snapshot = JSON.stringify(items);
        list(items);
        note.textContent = 'Proposal list updated.';
        if (focused) inboxList.querySelector<HTMLElement>('[data-proposal-id="' + CSS.escape(focused) + '"] button')?.focus();
      } catch (e) {
        if (page === generation && live() && !busy) {
          clearTimeout(timer);
          note.textContent = errorText(e) + ' Refresh to try again.';
        }
      }
    }
    timer = window.setTimeout(poll, 4000);
  }
  async function inboxRefresh(message: string) {
    await inbox();
    if (live()) note.textContent = message;
  }

  function authorize(grants: ProposalAccess) {
    if (!grants.recipients.length) {
      show('New access', back(), node('p', 'No client is registered to propose designs. Ask the local operator to register one for proposals.'));
      return;
    }
    const design = node('fieldset');
    design.append(node('legend', 'Share one revision'));
    const designs = savedDesign(api, design);
    const revisions = control(design, 'Revision', node('select'));
    const target = node('fieldset');
    target.append(node('legend', 'Proposal access'));
    const recipient = control(target, 'Recipient', node('select'));
    recipient.add(new Option('Choose a registered client…', ''));
    for (const item of grants.recipients) recipient.add(new Option(who(item), item.id));
    const duration = control(target, 'Time from preview', node('select'));
    for (const m of [5, 15, 30]) duration.add(new Option(m + ' minutes', String(m)));
    const pair = node('div', '', 'dr-pair');
    pair.append(design, target);
    const hint = node('small');
    const next = button('Preview access', () => run(async () => {
      const [feature, id] = designs.value.split('/') as [string, string];
      const data: PermitRequest = { feature, id, revision: revisions.value, recipient: recipient.value,
        minutes: Number(duration.value) as PermitRequest['minutes'] };
      const preview = await api.request<PermitPreview>('workspace', access + 'preview', data);
      if (!live()) return;
      const { permit, operations, payload } = preview;
      const approve = button('Allow proposal access', () => run(async () => {
        const result = await api.request<Permit>('workspace', access + 'approve', { preview: preview.preview });
        await inboxRefresh('Proposal access granted until ' + until(result.expiresAt) + '.');
      }), 'dr-primary');
      const content = node('section', '', 'pp-preview');
      content.append(node('h3', destination(permit) + ' · Revision ' + permit.number), describe(payload.document),
        node('small', 'Checks · ' + (payload.checks.count ? payload.checks.count + ' to review' : 'No findings')),
        node('p', 'Allowed operations · ' + operations.join(' · ')), exactPayload(payload));
      show('Confirm proposal access', node('h3', who(permit.recipient)),
        node('p', 'Until ' + until(permit.expiresAt) + ' this client can read the full saved design, work on an isolated copy and submit it for your review.'),
        content, node('p', 'Check every screen, rule, record and saved answer before sharing. ' + warning),
        bar(button('Edit selection', edit), approve));
      timer = window.setTimeout(() => {
        approve.disabled = true;
        note.textContent = 'Preview expired. Edit the selection and preview again.';
      }, Math.max(0, Date.parse(permit.expiresAt) - Date.now()));
    }), 'dr-primary');
    function update() {
      const existing = grants.permits.some(g => g.recipient.id === recipient.value && Date.parse(g.expiresAt) > Date.now());
      hint.textContent = existing ? 'Revoke this client’s current access first.' :
        !designs.value ? 'Choose a saved design. For a blank canvas, save an empty design first.' :
          !recipient.value ? 'Choose a recipient to preview access.' : who(grants.recipients.find(r => r.id === recipient.value)!);
      next.disabled = existing || !recipient.value || !revisions.value || revisions.disabled;
    }
    let serial = 0;
    designs.onchange = async () => {
      const run = ++serial;
      const base = designs.value;
      revisions.disabled = true;
      revisions.replaceChildren();
      update();
      if (!base) return;
      try {
        const history = await savedRevisions(api, base);
        if (serial !== run) return;
        revisions.append(...history.options);
        if (api.current && path(api.current) === base) revisions.value = api.current.revision;
        revisions.disabled = false;
        update();
      } catch (e) {
        if (serial === run) hint.textContent = errorText(e);
      }
    };
    recipient.onchange = revisions.onchange = update;
    function edit() {
      show('New access', back(), node('p', 'Only share a complete design with an approved client. A proposal cannot change your saved work until you adopt it in Playground.'),
        pair, bar(hint, next));
      update();
      if (api.dirty) note.textContent = 'Unsaved edits stay in this tab.';
    }
    edit();
    if (api.current) designs.value = path(api.current);
    designs.dispatchEvent(new Event('change'));
  }

  async function inspect(id: string) {
    const info = await api.request<ProposalDetail>('workspace', 'proposals/' + id + '/inspect');
    if (!live()) return;
    const submitted = info.state === 'submitted';
    const undo = info.state === 'adopted';
    const latest = 'Revision ' + info.latestNumber;
    const wasRebased = submitted && info.base.revision !== info.latest;
    const left = info.adoption ? 'Revision ' + info.adoption.from + ' · Before adoption' : latest + ' · Latest';
    const right = info.adoption ? 'Revision ' + info.adoption.to + ' · Adopted' : 'Proposal';
    const before = info.adoption?.before ?? info.current;
    const report = await checks(info, left, right);
    if (!live()) return;
    const refresh = () => run(() => inspect(id));
    const decisions = bar();
    let stale = '';
    const confirm = (action: Decision['action']) => {
      const input: Decision = { id, requestId: crypto.randomUUID(), comparison: info.comparison, action };
      const label = { adopt: 'Confirm adoption', decline: 'Confirm decline', undo: 'Confirm undo' }[action];
      const next = 'revision ' + (info.latestNumber + 1);
      const prompt = action === 'decline' ? 'Decline this proposal and keep the saved design unchanged?' :
        action === 'undo' ? 'Restore the version before adoption as ' + next + '? All existing revisions will stay available.' :
        'Apply the changes shown above to ' + latest.toLowerCase() + ' and save ' + next + '?';
      const cancel = button('Cancel', () => {
        actions();
        decisions.querySelector<HTMLButtonElement>('button')?.focus();
      });
      const submit = button(label, () => run(async () => {
        let decision: ProposalSummary;
        try {
          decision = await api.request<ProposalSummary>('workspace', 'proposals/actions/decide', input);
        } catch (e) {
          if (!live()) return;
          if (e instanceof Error && 'status' in e && (e.status === 409 || e.status === 403)) {
            stale = errorText(e);
            decisions.replaceChildren();
            note.textContent = stale;
            title.focus();
            return;
          }
          throw e;
        }
        if (!live()) return;
        if (action === 'decline') return inboxRefresh('Proposal declined.');
        decisions.replaceChildren();
        try {
          await api.open(info.base.feature, info.base.id, decision);
          dialog.close();
        } catch (e) {
          show('Decision saved', back(), node('p', 'The new revision was saved. Reopen it from Feature designs.'));
          note.textContent = errorText(e);
        }
      }), 'dr-primary');
      decisions.replaceChildren(node('strong', destination(info) + ' · ' + prompt), cancel, submit);
      cancel.focus();
    };
    function actions() {
      decisions.replaceChildren();
      if (stale) return;
      if (submitted) decisions.append(button('Decline proposal', () => confirm('decline')));
      if (submitted || undo) {
        const accept = button(undo ? 'Undo adoption' : 'Adopt proposal', () => confirm(undo ? 'undo' : 'adopt'), 'dr-primary');
        accept.disabled = !!info.blocked || api.dirty;
        decisions.append(accept);
      }
    }
    const nav = bar(back(), button('Refresh comparison', refresh),
      button(info.adoption ? 'Play adopted version' : 'Play proposal', () =>
        replay(info.candidate, info.domain, right, display)),
      button(info.adoption ? 'Play previous version' : 'Play latest version', () =>
        replay(before, info.domain, left, display)));
    const details = exactPayload(info.operations, 'Submitted operations · ' + info.operations.length);
    const context = node('div', '', 'pp-context');
    context.append(details);
    if (wasRebased) {
      const earlier = node('details');
      const changes = node('div');
      changes.dataset.historyChanges = '';
      changes.tabIndex = 0;
      const count = renderChanges(changes, info.original, info.current);
      earlier.append(node('summary', 'Since revision ' + info.number + ' · ' + count), changes);
      context.append(earlier);
    }
    function display() {
      const pair = comparison(before, info.candidate, left, right);
      actions();
      show('Review proposal', nav, node('h3', info.title), node('small', credit(info)), report, context, pair.root, decisions);
      release = pair.mount();
      if (stale) note.textContent = stale;
      else if (info.blocked) note.textContent = info.blocked;
      else if (wasRebased) note.textContent = 'The design changed since revision ' + info.number +
        '. Compare the proposed changes on ' + latest.toLowerCase() + ' before adopting.';
      else if (!submitted) note.textContent = [states[info.state], info.adopter].filter(Boolean).join(' · ');
      if (api.dirty && (submitted || undo)) note.textContent += ' Save your edits before adopting or undoing changes.';
    }
    display();
  }

  function replay(doc: Document, domain: string | undefined, version: string, back: () => void) {
    const frame = node('div', '', 'pp-replay');
    frame.dataset.proposalReplay = '';
    const from = control(frame, 'Start from', node('select'));
    from.add(new Option('Beginning', ''));
    for (const point of doc.points ?? []) from.add(new Option(point.name, point.id));
    const stage = node('div');
    frame.append(stage);
    show('Play design', bar(button('Back to comparison', back)), frame);
    async function start() {
      release?.();
      const control = new AbortController();
      release = () => control.abort();
      stage.replaceChildren(node('small', 'Opening Preview…'));
      const point = doc.points?.find(p => p.id === from.value);
      try {
        const view = await playDesign(doc, domain, version + ' · ' + doc.name, point, control.signal);
        if (control.signal.aborted) return;
        stage.replaceChildren(view.column);
        await borrowViews([view.host], control.signal);
      } catch (e) {
        if (!control.signal.aborted) stage.replaceChildren(node('p', errorText(e)));
      }
    }
    from.onchange = start;
    void start();
  }

  const leave = () => dialog.close();
  dialog.oncancel = event => { if (busy) event.preventDefault(); };
  close.onclick = () => { if (!busy) leave(); };
  signal.addEventListener('abort', leave, { once: true });
  dialog.onclose = () => {
    clear();
    signal.removeEventListener('abort', leave);
    dialog.oncancel = dialog.onclose = close.onclick = null;
  };
  dialog.showModal();
  show('Design proposals', reload());
  void run(inbox);
}
