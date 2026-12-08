export type WithdrawalIntent = {
  requestId: string;
  expectedRevision: number;
  version: string;
  choice: 'denied' | 'withdrawn';
  status: 'pending' | 'confirmed';
  createdAt: string;
};

type SaveAuthorization = { status: 'authorized'; requestId: string; generation: string };
export type WithdrawalState = WithdrawalIntent | SaveAuthorization;

export type WithdrawalStore = {
  coordinationScope: string | object;
  // Only a host that can enforce a single execution context may return true.
  canSave?: () => boolean;
  read(accountId: string): Promise<WithdrawalState | undefined>;
  update(accountId: string, update: (current: WithdrawalState | undefined) => WithdrawalState | undefined): Promise<void>;
};

const intents = 'withdrawal-intents';

function decode(value: unknown): WithdrawalState | undefined {
  if (value === undefined) return;
  const authorization = value as Partial<SaveAuthorization> | null;
  if (authorization?.status === 'authorized' && typeof authorization.requestId === 'string' &&
      typeof authorization.generation === 'string') return authorization as SaveAuthorization;
  const row = value as Partial<WithdrawalIntent> | null;
  if (!row || typeof row.requestId !== 'string' || typeof row.version !== 'string' ||
      !Number.isSafeInteger(row.expectedRevision) || row.expectedRevision! < 0 ||
      (row.choice !== 'withdrawn' && row.choice !== 'denied') ||
      (row.status !== 'pending' && row.status !== 'confirmed') ||
      typeof row.createdAt !== 'string' || !Number.isFinite(Date.parse(row.createdAt))) {
    throw new Error('Could not verify withdrawal state');
  }
  return row as WithdrawalIntent;
}

/** Separate from account caches. Requires a persistent origin and an explicit project namespace. */
export function createIndexedDbWithdrawalStore(indexedDb: IDBFactory, project: string): WithdrawalStore {
  if (!project.trim()) throw new Error('Withdrawal storage scope required');
  let opening: Promise<IDBDatabase> | undefined;
  function database() {
    return opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDb.open('allit-conversation-privacy-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore(intents);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); opening = undefined; };
        resolve(db);
      };
      request.onerror = () => reject(new Error('Could not open withdrawal storage'));
    }).catch(error => { opening = undefined; throw error; });
  }
  async function transaction(accountId: string, update?: (value: WithdrawalState | undefined) => WithdrawalState | undefined) {
    const db = await database();
    return new Promise<WithdrawalState | undefined>((resolve, reject) => {
      const tx = db.transaction(intents, update ? 'readwrite' : 'readonly');
      const store = tx.objectStore(intents);
      const key = [project, accountId];
      const request = store.get(key);
      let current: WithdrawalState | undefined;
      request.onsuccess = () => {
        try {
          current = decode(request.result);
          if (!update) return;
          const next = update(current);
          if (next === current) return;
          if (next) store.put(next, key);
          else store.delete(key);
        } catch { tx.abort(); }
      };
      tx.oncomplete = () => resolve(current);
      tx.onabort = () => reject(new Error('Could not complete withdrawal storage transaction'));
    });
  }
  // IndexedDB coordination alone cannot stop another context after a failed withdrawal write.
  return { coordinationScope: project, read: accountId => transaction(accountId),
    update: async (accountId, update) => { await transaction(accountId, update); } };
}

/** Invoke only with the result of the server deletion for this account. Logout does not use this. */
export async function clearWithdrawalAfterAccountDeletion(store: WithdrawalStore, accountId: string,
  result: { data: { deleted?: boolean } | null; error: unknown }): Promise<'cleared' | 'unconfirmed' | 'cleanup-failed'> {
  if (!accountId || result.error || result.data?.deleted !== true) return 'unconfirmed';
  try {
    await store.update(accountId, () => undefined);
    return 'cleared';
  } catch { return 'cleanup-failed'; }
}
