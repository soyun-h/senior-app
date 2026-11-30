import type { SupabaseClient } from '@supabase/supabase-js';
import type { CharacterId } from '../avatar/characterTypes';
import { browserStore, newId } from './client';
import { canSyncMessage, noMemoryConsent, resolveMemoryConsent, type ReadMemoryConsent } from './conversationMemoryPolicy';

type Message = { conversation_id: string; turn_id: string; role: 'user' | 'assistant'; content: string; created_at: string };
type Conversation = { id: string; character_id: CharacterId; started_at: string; ended_at?: string };
type SessionHandle = Conversation & { accountId: string };
type PendingSession = { accountId: string; generation: string; session: Conversation; messages: Message[] };
type Pending = PendingSession[];

export class Conversations {
  private queue: Promise<unknown> = Promise.resolve();
  private readonly key: string;
  private readonly legacyKey: string;
  private readonly generations = new WeakMap<SessionHandle, string>();

  constructor(private readonly client: SupabaseClient, private readonly user: string,
    private readonly readConsent: ReadMemoryConsent = noMemoryConsent) {
    this.key = `conversations:v2:${user}`;
    this.legacyKey = `conversations:${user}`;
  }
  private async load(): Promise<Pending> {
    const raw = await browserStore.getItem(this.key);
    return raw ? JSON.parse(raw) as Pending : [];
  }
  private serial<T>(work: () => Promise<T>) {
    const run = this.queue.then(work);
    this.queue = run.catch(() => {});
    return run;
  }
  private save(pending: Pending) { return browserStore.setItem(this.key, JSON.stringify(pending)); }
  private async generation() {
    const consent = await resolveMemoryConsent(this.readConsent, this.user);
    return consent.state === 'confirmed' ? consent.generation : undefined;
  }

  open(character: CharacterId): SessionHandle {
    return { id: newId(), character_id: character, started_at: new Date().toISOString(), accountId: this.user };
  }

  record(handle: SessionHandle, turn: string, user: string, reply?: string) {
    if (handle.accountId !== this.user) return Promise.resolve(false);
    const created_at = new Date().toISOString();
    const decision = this.generation();
    return this.serial(async () => {
      const generation = await decision;
      const previous = this.generations.get(handle);
      if (!generation || (previous && previous !== generation) || !canSyncMessage({ created_at })) return false;

      const { accountId, ...session } = handle;
      const pending = await this.load();
      let entry = pending.find(item => item.accountId === accountId && item.generation === generation && item.session.id === session.id);
      if (!entry) { entry = { accountId, generation, session, messages: [] }; pending.push(entry); }
      const base = { conversation_id: session.id, turn_id: turn, created_at };
      const messages: Message[] = [{ ...base, role: 'user', content: user.trim().slice(0, 4096) }];
      if (reply?.trim()) messages.push({ ...base, role: 'assistant', content: reply.trim().slice(0, 4096) });
      for (const message of messages) {
        if (message.content && !entry.messages.some(item => item.turn_id === turn && item.role === message.role)) entry.messages.push(message);
      }
      if (!entry.messages.length || await this.generation() !== generation) return false;
      await this.save(pending);
      this.generations.set(handle, generation);
      return true;
    });
  }

  close(handle: SessionHandle) { return this.serial(async () => {
    if (handle.accountId !== this.user) return;
    const generation = this.generations.get(handle);
    if (!generation || await this.generation() !== generation) return;
    const pending = await this.load();
    const entry = pending.find(item => item.accountId === this.user && item.generation === generation && item.session.id === handle.id);
    if (!entry || !entry.messages.some(message => canSyncMessage(message)) || await this.generation() !== generation) return;
    entry.session.ended_at = new Date().toISOString();
    await this.save(pending);
  }); }

  flush() { return this.serial(async () => {
    const generation = await this.generation();
    if (!generation) return;
    const pending = await this.load();
    for (const entry of pending) {
      if (entry.accountId !== this.user || entry.generation !== generation) continue;
      const eligible = () => entry.messages.filter(message => canSyncMessage(message) && message.conversation_id === entry.session.id);
      if (!eligible().length) continue;
      if (await this.generation() !== generation) return;
      if (!eligible().length) continue;
      const saved = await this.client.from('conversations').upsert({ ...entry.session, user_id: this.user }, { onConflict: 'id' });
      if (saved.error) continue;
      if (await this.generation() !== generation) return;
      const messages = eligible();
      if (!messages.length) continue;
      const result = await this.client.from('messages').upsert(messages.map(item => ({ ...item, user_id: this.user })),
        { onConflict: 'user_id,conversation_id,turn_id,role', ignoreDuplicates: true });
      if (result.error || await this.generation() !== generation) continue;
      entry.messages = entry.messages.filter(message => !messages.includes(message));
      if (!entry.messages.length) pending.splice(pending.indexOf(entry), 1);
      await this.save(pending);
    }
  }); }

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
  async pendingCount() {
    const generation = await this.generation();
    if (!generation) return 0;
    return (await this.load()).filter(item => item.accountId === this.user && item.generation === generation &&
      item.messages.some(message => canSyncMessage(message) && message.conversation_id === item.session.id)).length;
  }

  clear({ accountDeleted = false } = {}) { return this.serial(async () => {
    await browserStore.removeItem(this.key);
    // An ordinary logout cannot reconcile the legacy queue without a migration policy.
    if (accountDeleted) await browserStore.removeItem(this.legacyKey);
  }); }

}
