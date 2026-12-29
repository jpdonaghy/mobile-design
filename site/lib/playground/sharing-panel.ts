import '../../styles/playground-decisions.css';
import '../../styles/playground-sharing.css';
import type { ContextField, Grant, Recipient, ShareLabel, SharePreview, ShareRequest, Sharing } from './context-contract.ts';
import { decisionColumns } from './decision.ts';
import { deserialize } from './document.ts';
import { alternative, button, control, errorText, node, path, type Connection, type Saved } from './review-builder.ts';

const fields: Record<ContextField, string> = {
  wording: 'Action label',
  rule: 'Rule, conditions and configured values',
  participant: 'Simulated participant',
  evidence: 'Evidence and source revisions',
  checks: 'Action checks',
};
export const who = (r: Recipient) => [r.identity, r.organization, r.client, r.id].join(' · ');
export const until = (iso: string) => new Date(iso).toLocaleTimeString();
const warning = 'Revoking access or letting it expire stops future reads. It cannot recall data already read.';

export function exactPayload(data: unknown, title = 'View exact JSON') {
  // Show directional formatting controls explicitly in the lossless JSON view.
  const code = node('pre', JSON.stringify(data, null, 2).replace(/\p{Bidi_Control}/gu,
    c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')));
  code.tabIndex = 0;
  const exact = node('details');
  exact.append(node('summary', title), code);
  return exact;
}

const describe = (label: ShareLabel) => [label.design, 'Revision ' + label.number, label.action, label.start].join(' · ');

// Only format the server projection. Never populate this list from the canvas.
function values(data: unknown): HTMLElement {
  if (data === null || typeof data !== 'object')
    return node('span', data === null ? 'None' : data === true ? 'Yes' : data === false ? 'No' : String(data) || '“”');
  if (Array.isArray(data)) {
    const list = node('ul');
    for (const value of data) {
      const item = node('li');
      item.append(values(value));
      list.append(item);
    }
    if (!data.length) return node('span', 'None');
    return list;
  }
  const list = node('dl');
  for (const [key, value] of Object.entries(data)) {
    const label = key.replace(/([A-Z])/g, ' $1').toLowerCase();
    const description = node('dd');
    description.append(values(value));
    list.append(node('dt', label.charAt(0).toUpperCase() + label.slice(1)), description);
  }
  return list;
}

export function sharePanel(dialog: HTMLDialogElement, signal: AbortSignal,
  api: Pick<Connection, 'request' | 'features'>,
  current: { feature: string; id: string; action: string; revision: string } | undefined, dirty: boolean) {
  const body = dialog.querySelector<HTMLElement>('[data-decision-body]')!;
  const title = dialog.querySelector('h2')!;
  const status = dialog.querySelector<HTMLElement>('[role=status]')!;
  let busy = false, closed = false;
  let timer: number | undefined;
  const close = () => { if (!busy) dialog.close(); };
  dialog.querySelector<HTMLButtonElement>('[data-close-sharing]')!.onclick = close;
  dialog.oncancel = event => { if (busy) event.preventDefault(); };
  signal.addEventListener('abort', close, { once: true });
  dialog.onclose = () => {
    closed = true;
    clearTimeout(timer);
    signal.removeEventListener('abort', close);
    body.replaceChildren();
    status.textContent = '';
    dialog.onclose = dialog.oncancel = null;
    dialog.querySelector<HTMLButtonElement>('[data-close-sharing]')!.onclick = null;
  };
  function display(...items: HTMLElement[]) {
    clearTimeout(timer);
    status.textContent = '';
    body.replaceChildren(...items);
    body.scrollTop = 0;
    title.focus();
  }
  async function run(work: () => Promise<void>) {
    if (busy || closed) return;
    busy = body.inert = true;
    status.textContent = 'Checking access…';
    try {
      await work();
    } catch (error) {
      status.textContent = errorText(error) + ' Refresh to check active shares.';
    } finally {
      busy = body.inert = false;
      if (signal.aborted) close();
    }
  }

  function refresh(note = '') {
    return run(async () => {
      const data = await api.request<Sharing>('workspace', 'sharing');
      setup(data);
      status.textContent = note;
    });
  }

  function setup({ recipients, grants }: Sharing) {
    const active = node('div', '', 'pg-grants');
    const reload = button('Refresh', () => refresh());
    let changed = () => {};
    function showActive() {
      active.replaceChildren();
      const valid = grants.filter(grant => Date.parse(grant.expiresAt) > Date.now());
      const bar = node('div', '', 'dr-bar');
      bar.append(node('h3', 'Active shares · ' + valid.length), reload);
      active.append(bar);
      for (const grant of valid) {
        const { scope: { fields: allowed }, label } = grant;
        const summary = node('div');
        summary.append(node('strong', who(grant.recipient)),
          node('div', describe(label)),
          node('small', [...allowed.map(k => fields[k]), ...label.columns.map(c => 'Record · ' + c)].join(' · ')),
          node('span', 'Until ' + until(grant.expiresAt)));
        const revoke = button('Revoke', () => run(async () => {
          await api.request('workspace', 'sharing/access/revoke', { id: grant.id });
          setup(await api.request('workspace', 'sharing'));
          status.textContent = 'Access revoked.';
        }));
        revoke.setAttribute('aria-description', who(grant.recipient));
        const row = node('div', '', 'dr-bar');
        row.append(summary, revoke);
        active.append(row);
      }
      changed();
      if (valid.length) timer = window.setTimeout(showActive,
        Math.max(1, Math.min(...valid.map(grant => Date.parse(grant.expiresAt))) - Date.now()));
    }
    display(active);
    showActive();
    const note = node('p', 'Share one saved action with a registered client only if your policy allows it. ' + warning);
    if (dirty) note.prepend('Unsaved edits stay here. ');
    body.append(note);
    if (!recipients.length) {
      body.append(node('p', 'No registered recipients are available. You can keep designing and reviewing here.'));
      return;
    }
    const heading = node('h3', 'New share');
    const pair = node('div', '', 'dr-pair');
    const recipient = node('fieldset');
    recipient.append(node('legend', 'Read access'));
    const to = control(recipient, 'Recipient', node('select'));
    to.add(new Option('Choose a person, organisation and client…', ''));
    for (const r of recipients) to.add(new Option(who(r), r.id));
    const full = node('small', '', 'pg-recipient');
    recipient.append(full);
    const duration = control(recipient, 'Time from preview', node('select'));
    for (const m of [5, 15, 30]) duration.add(new Option(m + ' minutes', String(m)));
    const permission = node('div', '', 'pg-permission');
    recipient.append(permission);
    const next = button('Preview data', () => preview(), 'dr-primary');
    const noteFields = node('small');
    const bar = node('div', '', 'dr-bar');
    bar.append(noteFields, next);
    const checked = (group: string) => Array.from(permission.querySelectorAll<HTMLInputElement>('input[name=' + group + ']:checked'), c => c.value);
    function update() {
      const recipient = to.selectedOptions[0]?.text ?? '';
      full.textContent = to.value ? recipient : '';
      full.classList.toggle('pg-long', recipient.length > 48);
      const count = checked('columns').length;
      const occupied = grants.some(g => g.recipient.id === to.value && Date.parse(g.expiresAt) > Date.now());
      noteFields.textContent = occupied ? 'Revoke the existing share for this recipient first.' :
        count > 12 ? 'Choose up to 12 record fields.' : 'Nothing is shared until you approve the preview.';
      next.disabled = occupied || !to.value || !permission.childElementCount || count > 12 ||
        !(count + checked('fields').length);
    }
    function change(saved?: Saved) {
      permission.replaceChildren();
      if (saved) {
        const option = (group: string, key: string, text: string) => {
          const input = node('input');
          input.type = 'checkbox';
          input.name = group;
          input.value = key;
          const label = node('label');
          label.append(input, node('span', text));
          permission.append(label);
        };
        permission.append(node('h3', 'Include in preview'));
        for (const [key, text] of Object.entries(fields)) option('fields', key, text);
        const columns = decisionColumns(deserialize(saved.document).design, saved.action);
        if (columns.length) permission.append(node('h3', 'Starting record'));
        for (const c of columns) option('columns', c.id, c.name);
      }
      update();
    }
    changed = recipient.onchange = update;
    const choice = alternative(api, current && path(current), {
      action: current?.action, revision: current?.revision, change,
    });
    choice.legend.textContent = 'Saved action';
    pair.append(choice.group, recipient);
    body.append(heading, pair, bar);

    function preview() {
      const selected = choice.read();
      if (!selected || next.disabled) return;
      const { document: saved, number, domain, ...side } = selected;
      const input: ShareRequest = { side, recipient: to.value, minutes: Number(duration.value) as ShareRequest['minutes'],
        fields: checked('fields') as ContextField[], columns: checked('columns') };
      void run(async () => {
        const data = await api.request<SharePreview>('workspace', 'sharing/access/preview', input);
        const outgoing = node('section', '', 'pg-outgoing');
        outgoing.append(node('h3', 'Data the client can read'), values(data.payload), exactPayload(data.payload));
        const actions = node('div', '', 'dr-bar');
        const approve = button('Allow read access', () => run(async () => {
          const grant = await api.request<Grant>('workspace', 'sharing/access/approve', { preview: data.preview });
          setup(await api.request('workspace', 'sharing'));
          status.textContent = 'Read access granted until ' + until(grant.expiresAt) + '.';
        }), 'dr-primary');
        actions.append(button('Edit selection', () => {
          display(active, note, heading, pair, bar);
          showActive();
          update();
        }), button('Refresh', () => refresh()), approve);
        display(node('h3', who(data.recipient)), node('p', 'Read only until ' + until(data.expiresAt)),
          node('strong', 'Your selection'), node('p', describe(data.label)), outgoing,
          node('p', 'Check every value, including any private text. ' + warning), actions);
        timer = window.setTimeout(() => {
          approve.disabled = true;
          status.textContent = 'Preview expired. Edit the selection and preview again.';
        }, Math.max(0, Date.parse(data.expiresAt) - Date.now()));
      });
    }
  }
  dialog.showModal();
  display(button('Refresh', () => refresh()));
  void refresh();
}
