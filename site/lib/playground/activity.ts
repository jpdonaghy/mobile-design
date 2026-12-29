import type { Activity, Heartbeat } from './collaboration.ts';
import type { workspaceSession } from './workspace-session.ts';

type State = { path: string; revision: string; dirty: boolean };

// Heartbeats contain no labels, selections, edits or preview activity.
// An interrupted connection must never issue a save or replace an edit.
export function workspaceActivity(root: HTMLElement, signal: AbortSignal,
    session: ReturnType<typeof workspaceSession>, current: () => State | undefined, review: () => void) {
  let tab: string;
  const status = root.querySelector<HTMLElement>('[data-activity]')!;
  const caption = status.querySelector('span')!;
  const action = status.querySelector('button')!;
  const compare = root.querySelector<HTMLButtonElement>('[data-compare-edits]')!;
  let active: State | undefined;
  let generation = 0;
  let timer: number | undefined;
  let changed = false;

  const send = (path: string, mode: Heartbeat['mode']) =>
    session.request<Activity>('workspace', path + '/presence', { tab: tab ??= crypto.randomUUID(), mode }, mode === 'leave');
  const show = (text: string, label = '') => {
    if (caption.textContent !== text) caption.textContent = text;
    action.hidden = !label;
    if (action.textContent !== label) action.textContent = label;
    status.hidden = !text;
  };
  async function poll(ticket: number) {
    if (!active || signal.aborted || ticket !== generation) return;
    try {
      const result = await send(active.path, active.dirty ? 'editing' : 'viewing');
      if (!active || signal.aborted || ticket !== generation) return;
      changed = result.revision !== active.revision;
      const peers = result.others.map(p =>
        (session.identity === p.identity ? 'Another tab' : p.identity) + (p.editing ? ' editing' : ' viewing'));
      const message = changed ? 'Revision ' + result.number + ' saved by ' + result.author : '';
      show([message, ...peers.slice(0, 2), peers.length > 2 ? '+' + (peers.length - 2) : ''].filter(Boolean).join(' · '),
        changed ? 'Review changes' : '');
    } catch (error) {
      if (signal.aborted || ticket !== generation) return;
      const denied = error instanceof Error && 'status' in error && [401, 403, 409].includes(Number(error.status));
      show(denied ? 'Check workspace access in Feature designs.' : 'Offline · Your open edits stay here.',
        denied ? '' : 'Reconnect');
    } finally {
      if (!signal.aborted && ticket === generation) timer = window.setTimeout(() => poll(ticket), 3000);
    }
  }
  function sync(force = false) {
    const next = current();
    const swapped = next?.path !== active?.path || next?.revision !== active?.revision;
    if (!swapped && !force && active?.dirty === next?.dirty) return;
    if (swapped) {
      changed = false;
      show('');
      if (active && active.path !== next?.path) void send(active.path, 'leave').catch(() => {});
    }
    active = next;
    clearTimeout(timer);
    ++generation;
    if (next) void poll(generation);
  }
  function leave() {
    ++generation;
    clearTimeout(timer);
    if (active) void send(active.path, 'leave').catch(() => {});
    active = undefined;
  }
  window.addEventListener('offline', () => sync(true), { signal });
  window.addEventListener('online', () => sync(true), { signal });
  window.addEventListener('pageshow', () => sync(true), { signal });
  window.addEventListener('pagehide', leave, { signal });
  signal.addEventListener('abort', leave, { once: true });
  action.onclick = () => changed && action.textContent === 'Review changes' ? review() : sync(true);
  compare.onclick = review;
  return { sync, leave };
}
