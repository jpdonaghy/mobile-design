// Recovery is private to an authorised editor, its database and this browser.
// Each open edit gets its own slot so concurrent tabs cannot clear one another.
import { type Document, validate, validSlug } from './document.ts';

export type Source = {
  kind: 'workspace' | 'library'; feature: string; id: string; revision: string;
};
export type Draft = {
  slot: string; savedAt: number; feature: string; id: string; revision: string | null;
  domain?: string; document: Document; original?: Document; requestId?: string; source?: Source; checkpoint?: string;
};
type Envelope = { scope: string; slot: string; stamp: string; iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };
export type ListedDraft = Draft & { stamp: string };
const encoder = new TextEncoder();

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('aura-playground-drafts', 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('drafts', { keyPath: ['scope', 'slot'] });
      store.createIndex('scope', 'scope');
    };
    request.onerror = request.onblocked = () => reject(Error('Cannot open browser storage.'));
    request.onsuccess = () => resolve(request.result);
  });
}

async function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('drafts', mode);
      tx.onabort = () => reject(tx.error);
      const result = run(tx.objectStore('drafts'));
      // A successful put can still be rolled back if storage is full.
      tx.oncomplete = () => resolve(result.result);
    });
  } finally {
    db.close();
  }
}

async function draftKey(scope: string, secret: string) {
  const master = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({
    name: 'HKDF', hash: 'SHA-256', salt: encoder.encode(scope), info: encoder.encode('Aura Playground draft v1'),
  }, master, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export function recovery(workspaceId: string, identity: string, secret: string) {
  const scope = JSON.stringify([workspaceId, identity]);
  let key: Promise<CryptoKey> | undefined;
  const unlock = () => key ??= draftKey(scope, secret);
  // Serialise encryption and transactions together. An older edit must never
  // land after a newer one or recreate a draft after acknowledgement.
  let tail = Promise.resolve();
  function enqueue<T>(work: () => Promise<T>) {
    const job = tail.then(work);
    tail = job.then(() => {}, () => {});
    return job;
  }
  const algorithm = (slot: string, iv: Uint8Array<ArrayBuffer>) =>
    ({ name: 'AES-GCM', additionalData: encoder.encode(JSON.stringify([scope, slot])), iv });

  // A different tab may have continued editing since this list was opened.
  // Remove only the exact snapshot the author chose to recover or discard.
  function removeListed(store: IDBObjectStore, listed: ListedDraft) {
    const id = [scope, listed.slot];
    const check = store.get(id);
    check.onsuccess = () => {
      if (check.result?.stamp === listed.stamp) store.delete(id);
    };
    return check;
  }
  function put(draft: Draft, replace?: ListedDraft) {
    return enqueue(async () => {
      const { slot } = draft;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt(algorithm(slot, iv), await unlock(), encoder.encode(JSON.stringify(draft)));
      await transaction('readwrite', store => {
        if (replace && replace.slot !== slot) removeListed(store, replace);
        return store.put({ scope, slot, stamp: crypto.randomUUID(), iv, data });
      });
    });
  }

  function list() {
    return enqueue(async () => {
      const rows: Envelope[] = await transaction('readonly', store => store.index('scope').getAll(scope));
      const drafts: ListedDraft[] = [];
      let unreadable = 0;
      for (const row of rows) {
        try {
          const bytes = await crypto.subtle.decrypt(algorithm(row.slot, row.iv), await unlock(), row.data);
          const draft: Draft = JSON.parse(new TextDecoder().decode(bytes));
          if (row.slot !== draft.slot || !validSlug(draft.feature) || (draft.revision && !validSlug(draft.id)))
            throw Error('Invalid draft.');
          validate(draft.document);
          if (draft.original) validate(draft.original);
          drafts.push({ ...draft, stamp: row.stamp });
        } catch {
          unreadable++;
        }
      }
      return { drafts: drafts.sort((a, b) => b.savedAt - a.savedAt), unreadable };
    });
  }

  const remove = (draft: string | ListedDraft) =>
    enqueue(() => transaction('readwrite', store => typeof draft === 'string'
      ? store.delete([scope, draft]) : removeListed(store, draft)));
  return { put, list, remove, flush: () => tail };
}
