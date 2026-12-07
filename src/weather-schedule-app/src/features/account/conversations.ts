import type { SupabaseClient } from '@supabase/supabase-js';
import type { CharacterId } from '../avatar/characterTypes';
import { browserStore, newId } from './client';
import type { ConversationMessage, ConversationRpc } from './conversationRpc';

type SessionHandle = Readonly<{ id: string; character: CharacterId; accountId: string }>;
type SessionState = { generation?: string; turns: Map<string, Promise<boolean>>; completed: Set<string> };

export class Conversations {
  private readonly sessions = new WeakMap<SessionHandle, SessionState>();

  constructor(private readonly client: SupabaseClient, private readonly user: string,
    private readonly rpc?: ConversationRpc) {}

  open(character: CharacterId): SessionHandle {
    const handle = Object.freeze({ id: newId(), character, accountId: this.user });
    this.sessions.set(handle, { turns: new Map(), completed: new Set() });
    return handle;
  }

  record(handle: SessionHandle, turn: string, user: string, reply?: string) {
    const session = this.sessions.get(handle);
    const rpc = this.rpc;
    if (!session || handle.accountId !== this.user || rpc?.accountId !== this.user) return Promise.resolve(false);
    if (session.completed.has(turn)) return Promise.resolve(true);
    const duplicate = session.turns.get(turn);
    if (duplicate) return duplicate;

    const created_at = new Date().toISOString();
    const sending = (async () => {
      const { consent } = await rpc.lookup();
      if (consent.state !== 'confirmed' || (session.generation && session.generation !== consent.generation) ||
        this.sessions.get(handle) !== session) return false;
      session.generation = consent.generation;
      const content = user.trim().slice(0, 4096);
      if (!content) return false;
      const batch: ConversationMessage[] = [{ turn_id: turn, role: 'user', content, created_at }];
      if (reply?.trim()) batch.push({ turn_id: turn, role: 'assistant', content: reply.trim().slice(0, 4096), created_at });
      const result = await rpc.save(handle, consent, batch);
      if (result === 'failed') throw new Error('대화 기록을 저장하지 못했어요.');
      if (result === 'saved') { session.completed.add(turn); return true; }
      return false;
    })();
    // Keep only a transient result and ID, never message content or a deferred offline upload.
    const tracked = sending.finally(() => { session.turns.delete(turn); });
    session.turns.set(turn, tracked);
    return tracked;
  }

  async close(handle: SessionHandle) { this.sessions.delete(handle); }

  // Kept for the account lifecycle. Neither queue is read or replayed by the RPC path.
  async flush() {}

  async history(character: CharacterId, offset = 0) {
    const result = await this.client.from('conversations').select('id,character_id,started_at,ended_at').eq('user_id', this.user)
      .eq('character_id', character).order('started_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + 19);
    if (result.error) throw new Error('대화 기록을 불러오지 못했어요.');
    return result.data;
  }
  async messages(conversation: string, offset = 0) {
    const result = await this.client.from('messages').select('id,role,content,created_at').eq('user_id', this.user)
      .eq('conversation_id', conversation).order('created_at').order('id').range(offset, offset + 49);
    if (result.error) throw new Error('대화 내용을 불러오지 못했어요.');
    return result.data;
  }
  async pendingCount() { return 0; }

  async clear({ accountDeleted = false } = {}) {
    this.rpc?.invalidate();
    // Preserve the existing explicit account lifecycle cleanup; the RPC never writes these keys.
    await browserStore.removeItem(`conversations:v2:${this.user}`);
    if (accountDeleted) await browserStore.removeItem(`conversations:${this.user}`);
  }
}
