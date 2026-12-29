import { asset } from '../paths.ts';
import { recovery, type Draft, type ListedDraft } from './drafts.ts';

export type Store = 'workspace' | 'library';
export type Access = { identity: string; workspaceId: string; writable: boolean; copyName?: string; presence?: boolean };
const tabKey = 'aura.playground.local-access';
const unavailable = 'Browser recovery unavailable. Save to the workspace.';

export function workspaceSession(status: HTMLElement) {
  let secret = '';
  let workspaceId = '';
  let copy = '';
  let identity = '';
  let presence = false;
  let vault: ReturnType<typeof recovery> | undefined;
  let drafts: ListedDraft[] = [];
  let warning = '';
  let slot = '';
  let serial = 0;
  let protectedEdit = false;
  try {
    secret = sessionStorage.getItem(tabKey) ?? '';
  } catch {
    // The current tab can still be unlocked if storage is disabled.
  }

  function remember(value: string) {
    secret = value;
    try {
      if (value) sessionStorage.setItem(tabKey, value);
      else sessionStorage.removeItem(tabKey);
    } catch {
      // Ask for the key again after reload.
    }
  }

  async function request<T>(store: Store, path: string, body?: object, keepalive = false): Promise<T> {
    const local = store === 'workspace';
    const credential = secret;
    const response = await fetch(asset('playground/' + store + '/' + path + '.json'), {
      cache: 'no-store', redirect: 'error', keepalive,
      headers: {
        ...((body || local) && { 'X-Aura-Design': '1' }),
        ...(local && credential && { Authorization: 'Bearer ' + credential }),
        ...(local && workspaceId && { 'X-Aura-Workspace': workspaceId }),
        ...(body && { 'Content-Type': 'application/json' }),
      },
      ...(body && { method: 'PUT', body: JSON.stringify(body) }),
    }).catch(() => { throw Error(local ? 'Workspace unavailable. Check the service and retry.' : 'Gallery unavailable.'); });
    const result = await response.json().catch(() => null);
    if (local && response.status === 401 && secret === credential) remember('');
    if (!response.ok || !result)
      throw Object.assign(Error(result?.error ?? (local
        ? 'Could not reach the local workspace. Check the service and try again.'
        : 'Could not open this design. Check the branch and link.')), { status: response.status });
    return result;
  }

  async function connect<T extends Access>(key: string) {
    const prior = secret;
    secret = key;
    let response: T;
    try {
      response = await request<T>('workspace', 'index');
      if (!response.workspaceId || !response.identity || (identity && identity !== response.identity))
        throw Error('Lock this tab before switching workspace identities.');
    } catch (error) {
      if (secret) secret = prior;
      throw error;
    }
    remember(key);
    workspaceId = response.workspaceId;
    copy = response.copyName ? 'Restored copy · ' + response.copyName : '';
    identity = response.identity;
    presence = response.writable && response.presence === true;
    if (!response.writable) vault = undefined;
    else if (!vault || prior !== key) vault = recovery(workspaceId, identity, key);
    drafts = [];
    warning = '';
    if (vault) {
      try {
        const result = await vault.list();
        drafts = result.drafts;
        if (result.unreadable) warning = 'Some browser drafts could not be opened with this key.';
      } catch {
        warning = unavailable;
      }
    }
    return response;
  }

  function announce(text: string, error = false) {
    status.hidden = !text;
    status.textContent = text && copy ? text + ' · ' + copy : text;
    status.toggleAttribute('data-error', error);
  }
  function begin() {
    serial++;
    slot = '';
    protectedEdit = false;
  }
  async function protect(draft: Omit<Draft, 'slot' | 'savedAt'>, replace?: ListedDraft) {
    if (!vault) return;
    slot ||= crypto.randomUUID();
    const version = ++serial;
    protectedEdit = false;
    announce('Saving in this browser…');
    try {
      await vault.put({ ...draft, savedAt: Date.now(), slot }, replace);
      if (version === serial) {
        protectedEdit = true;
        announce('Saved in this browser');
      }
    } catch {
      if (version === serial) announce(unavailable, true);
    }
    return version;
  }
  async function clear(expected = serial) {
    if (!vault || !slot || expected !== serial) return;
    const version = ++serial;
    const previous = slot;
    slot = '';
    protectedEdit = false;
    try {
      await vault.remove(previous);
      drafts = drafts.filter(d => d.slot !== previous);
    } catch {
      if (version === serial) warning = 'A browser draft could not be removed.';
    }
  }
  async function discard(draft: ListedDraft) {
    if (!vault) throw Error(unavailable);
    await vault.remove(draft);
    drafts = drafts.filter(d => d.slot !== draft.slot);
  }
  return {
    request, connect, announce, begin, protect, clear, discard,
    get key() { return secret; },
    get identity() { return identity; },
    get presence() { return presence; },
    get copy() { return copy; },
    get warning() { return warning; },
    get drafts() { return drafts.filter(d => d.slot !== slot); },
    get scope() { return workspaceId + ':' + identity; },
    get connected() { return !!workspaceId; },
    get canRecover() { return !!vault; },
    async lock(dirty: boolean, leave: () => void) {
      await vault?.flush();
      if (dirty && !protectedEdit && !confirm('Browser recovery is unavailable. Lock and discard unsaved changes?'))
        return false;
      leave();
      remember('');
      return true;
    },
  };
}
