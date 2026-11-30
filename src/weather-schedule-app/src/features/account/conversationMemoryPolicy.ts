export type MemoryConsent =
  | { state: 'confirmed'; accountId: string; generation: string }
  | { state: 'denied' | 'undecided' | 'withdrawn' | 'lookup-failed' };

export type ReadMemoryConsent = (accountId: string) => Promise<MemoryConsent>;
export const noMemoryConsent: ReadMemoryConsent = async () => ({ state: 'undecided' });

export async function resolveMemoryConsent(read: ReadMemoryConsent, accountId: string): Promise<MemoryConsent> {
  try {
    const consent = await read(accountId);
    if (consent.state === 'confirmed' && (consent.accountId !== accountId || !consent.generation.trim())) {
      return { state: 'lookup-failed' };
    }
    return consent;
  } catch {
    return { state: 'lookup-failed' };
  }
}

const maxAgeMs = 30 * 24 * 60 * 60 * 1000;

export function canSyncMessage(message: { created_at: string }, now = Date.now()) {
  const created = Date.parse(message.created_at);
  return created <= now && now - created < maxAgeMs;
}
