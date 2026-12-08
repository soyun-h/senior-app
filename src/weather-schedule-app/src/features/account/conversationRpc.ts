import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { WithdrawalIntent, WithdrawalStore } from './conversationWithdrawalStore';
import type { CharacterId } from '../avatar/characterTypes';
import { canSyncMessage, type MemoryConsent } from './conversationMemoryPolicy';

const item = 'conversation_memory';
const uuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export type ConversationMessage = { turn_id: string; role: 'user' | 'assistant'; content: string; created_at: string };
type Decision = 'granted' | 'denied' | 'withdrawn';
type RpcArgs = {
  allit_get_consent: { target_item: typeof item };
  allit_set_consent: { target_item: typeof item; document_version: string; choice: Decision; request_key: string; expected_revision: number };
  allit_save_conversation: { session_id: string; character_key: CharacterId; generation_id: string; batch: readonly ConversationMessage[] };
};
type RpcResult = { data: unknown; error: { code?: string } | null; status?: number };
export type AccountRpc = <Name extends keyof RpcArgs>(
  accountId: string, name: Name, args: RpcArgs[Name], signal: AbortSignal,
) => Promise<RpcResult>;

type ConsentSnapshot = { consent: MemoryConsent; version?: string; revision?: number; decidedAt?: string };
type Confirmed = Extract<MemoryConsent, { state: 'confirmed' }>;
type SaveResult = 'saved' | 'blocked' | 'failed';

export function createSupabaseAccountRpc(client: SupabaseClient, url: string, publishableKey: string): AccountRpc {
  return async (accountId, name, args, signal) => {
    const { data, error } = await client.auth.getSession();
    const session = data.session;
    if (signal.aborted || error || session?.user.id !== accountId) return { data: null, error: { code: '42501' } };
    // Take a token snapshot. Switching the app's shared Auth session cannot change the identity of this request.
    const token = session.access_token;
    const scoped = createClient(url, publishableKey, { accessToken: async () => token });
    return await scoped.rpc(name, args).abortSignal(signal);
  };
}

type ConsentRequest = { version: string; choice: Decision; requestId: string; expectedRevision: number };
type RetryResult = 'none' | 'pending' | 'confirmed' | 'stale';

type SharedConsent = { blocked: boolean; epoch: AbortController };
const projectStates = new Map<string, Map<string, SharedConsent>>();
const injectedStates = new WeakMap<object, Map<string, SharedConsent>>();

function sharedConsent(scope: string | object, accountId: string): SharedConsent {
  let accounts = typeof scope === 'string' ? projectStates.get(scope) : injectedStates.get(scope);
  if (!accounts) {
    accounts = new Map();
    if (typeof scope === 'string') projectStates.set(scope, accounts);
    else injectedStates.set(scope, accounts);
  }
  let state = accounts.get(accountId);
  if (!state) {
    state = { blocked: false, epoch: new AbortController() };
    accounts.set(accountId, state);
  }
  return state;
}

export function createConversationRpc(accountId: string, rpc: AccountRpc, withdrawals: WithdrawalStore) {
  let lifetime = new AbortController();
  let changing: AbortSignal | undefined;
  const attemptedGrants = new Set<string>();
  const shared = sharedConsent(withdrawals.coordinationScope, accountId);
  let authorization: { generation: string; epoch: AbortSignal } | undefined;
  function canSave() {
    try { return typeof AbortSignal.any === 'function' && withdrawals.canSave?.() === true; }
    catch { return false; }
  }
  function blockScope() {
    shared.blocked = true;
    shared.epoch.abort();
    shared.epoch = new AbortController();
  }
  function invalidate() {
    lifetime.abort();
    authorization = undefined;
    changing = undefined;
    lifetime = new AbortController();
  }

  async function lookup(signal = lifetime.signal): Promise<ConsentSnapshot> {
    const failed = (): ConsentSnapshot => ({ consent: { state: 'lookup-failed' } });
    try {
      if (signal.aborted) return failed();
      const result = await rpc(accountId, 'allit_get_consent', { target_item: item }, signal);
      if (signal.aborted || result.error || !Array.isArray(result.data) || result.data.length > 1) return failed();
      if (!result.data.length) return { consent: { state: 'undecided' }, revision: 0 };
      const row = result.data[0];
      if (!row || typeof row.version !== 'string' || !row.version.trim() || !Number.isSafeInteger(row.revision) ||
        row.revision < 1 || typeof row.decided_at !== 'string' || !Number.isFinite(Date.parse(row.decided_at))) return failed();
      const common = { version: row.version, revision: row.revision, decidedAt: row.decided_at };
      switch (row.decision) {
        case 'granted':
          return uuid(row.generation) ? { ...common, consent: { state: 'confirmed', accountId, generation: row.generation } } : failed();
        case 'denied':
        case 'withdrawn':
        case 'undecided':
          return { ...common, consent: { state: row.decision } };
        default: return failed();
      }
    } catch { return failed(); }
  }

  function sendDecision(request: ConsentRequest, signal: AbortSignal) {
    return rpc(accountId, 'allit_set_consent', {
      target_item: item, document_version: request.version, choice: request.choice,
      request_key: request.requestId, expected_revision: request.expectedRevision,
    }, signal);
  }

  async function deliverWithdrawal(intent: WithdrawalIntent, signal: AbortSignal): Promise<RetryResult> {
    const before = await lookup(signal);
    if (signal.aborted || before.revision === undefined) return 'pending';
    const result = await sendDecision(intent, signal);
    if (signal.aborted) return 'pending';
    if (result.error || !uuid(result.data)) {
      // An identical ID checks the server receipt before SQL checks the expected revision.
      return result.error?.code === '22023' && before.revision !== intent.expectedRevision ? 'stale' : 'pending';
    }
    const after = await lookup(signal);
    if (signal.aborted || after.consent.state !== intent.choice || after.version !== intent.version ||
        after.revision === undefined || after.revision < intent.expectedRevision) return 'pending';
    let confirmed = false;
    await withdrawals.update(accountId, current => {
      if (signal.aborted || current?.requestId !== intent.requestId || current.status === 'authorized' || current.expectedRevision !== intent.expectedRevision) return current;
      confirmed = true;
      return { ...intent, status: 'confirmed' };
    });
    return confirmed && !signal.aborted ? 'confirmed' : 'pending';
  }

  return {
    accountId, lookup, invalidate,
    async retryWithdrawal(): Promise<RetryResult> {
      if (changing) return 'pending';
      const signal = lifetime.signal;
      changing = signal;
      try {
        const intent = await withdrawals.read(accountId);
        if (signal.aborted) return 'pending';
        if (!intent || intent.status === 'authorized') return 'none';
        if (!shared.blocked) blockScope();
        if (intent.status === 'confirmed') return 'confirmed';
        return await deliverWithdrawal(intent, signal);
      } catch { return 'pending'; }
      finally { if (changing === signal) changing = undefined; }
    },
    async setConsent(request: ConsentRequest) {
      const granting = request.choice === 'granted';
      if (!granting) {
        blockScope();
        invalidate();
      }
      if (!uuid(request.requestId) || !Number.isSafeInteger(request.expectedRevision) ||
        request.expectedRevision < 0 || !request.version.trim() || (granting && changing)) return false;
      const replay = attemptedGrants.has(request.requestId);
      if (granting) {
        attemptedGrants.add(request.requestId);
        invalidate();
      }
      const local = lifetime.signal;
      const epoch = shared.epoch.signal;
      const signal = granting && typeof AbortSignal.any === 'function' ? AbortSignal.any([local, epoch]) : local;
      changing = local;
      try {
        if (request.choice !== 'granted') {
          const choice = request.choice;
          let intent: WithdrawalIntent = {
            requestId: request.requestId, expectedRevision: request.expectedRevision, version: request.version,
            choice, status: 'pending', createdAt: new Date().toISOString(),
          };
          await withdrawals.update(accountId, current => {
            if (current?.requestId !== request.requestId) return intent;
            if (current.status === 'authorized') throw new Error('Withdrawal identifier belongs to a grant');
            if (current.expectedRevision !== request.expectedRevision || current.version !== request.version || current.choice !== choice) {
              throw new Error('Withdrawal request identifier already used');
            }
            intent = current;
            return current;
          });
          if (signal.aborted) return false;
          return intent.status === 'confirmed' || await deliverWithdrawal(intent, signal) === 'confirmed';
        }

        const stored = await withdrawals.read(accountId);
        if (signal.aborted) return false;
        const intent = stored?.status === 'authorized' ? undefined : stored;
        if (replay || ((shared.blocked || intent) && intent?.status !== 'confirmed')) return false;
        const before = await lookup(signal);
        if (signal.aborted || before.revision !== request.expectedRevision ||
            (intent && before.consent.state !== 'withdrawn' && before.consent.state !== 'denied') ||
            (before.consent.state === 'confirmed' && before.version === request.version)) return false;
        const result = await sendDecision(request, signal);
        if (signal.aborted || result.error || !uuid(result.data)) return false;
        const after = await lookup(signal);
        if (signal.aborted || after.version !== request.version || after.revision !== request.expectedRevision + 1 ||
            after.consent.state !== 'confirmed' || after.consent.generation !== result.data) return false;
        const newGeneration = result.data;
        let recorded = false;
        await withdrawals.update(accountId, current => {
          if (signal.aborted || epoch.aborted || current?.requestId !== stored?.requestId || current?.status !== stored?.status) return current;
          recorded = true;
          return { status: 'authorized', requestId: request.requestId, generation: newGeneration };
        });
        if (!recorded || signal.aborted || epoch.aborted) return false;
        shared.blocked = false;
        authorization = { generation: newGeneration, epoch };
        return true;
      } catch { return false; }
      finally { if (changing === local) changing = undefined; }
    },
    async save(session: { accountId: string; id: string; character: CharacterId },
      expected: Confirmed, batch: readonly ConversationMessage[]): Promise<SaveResult> {
      if (!canSave() || authorization?.generation !== expected.generation || authorization.epoch.aborted || shared.blocked || changing || session.accountId !== accountId || expected.accountId !== accountId ||
        !uuid(session.id) || !uuid(expected.generation) || !batch.length || batch.length > 100 ||
        batch.some(message => !uuid(message.turn_id))) return 'blocked';
      const signal = AbortSignal.any([lifetime.signal, authorization.epoch]);
      for (let attempt = 0; attempt < 2; attempt++) {
        const current = await lookup(signal);
        if (signal.aborted || shared.blocked || changing || !canSave() || current.consent.state !== 'confirmed' || current.consent.generation !== expected.generation ||
          !current.decidedAt || batch.some(message => !canSyncMessage(message) ||
            Date.parse(message.created_at) < Date.parse(current.decidedAt!))) return 'blocked';
        try {
          const state = await withdrawals.read(accountId);
          if (state?.status !== 'authorized' || state.generation !== expected.generation) {
            authorization = undefined;
            return 'blocked';
          }
        } catch {
          authorization = undefined;
          return 'blocked';
        }
        if (signal.aborted || shared.blocked || changing || !canSave()) return 'blocked';
        try {
          const result = await rpc(accountId, 'allit_save_conversation', {
            session_id: session.id, character_key: session.character, generation_id: expected.generation, batch,
          }, signal);
          if (signal.aborted || result.error?.code === '42501') return 'blocked';
          if (!result.error) return typeof result.data === 'number' && Number.isInteger(result.data) &&
            result.data >= 0 && result.data <= batch.length ? 'saved' : 'failed';
          if (result.error.code !== '40001' && result.status !== 0 && (result.status ?? 0) < 500) return 'failed';
        } catch {
          if (signal.aborted) return 'blocked';
        }
      }
      return 'failed';
    },
  };
}

export type ConversationRpc = ReturnType<typeof createConversationRpc>;
