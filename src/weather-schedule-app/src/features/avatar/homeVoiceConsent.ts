import AsyncStorage from '@react-native-async-storage/async-storage';
import { android } from '../android/bridge';

export type HomeVoiceConsent = 'undecided' | 'granted' | 'declined';
type Decision = Exclude<HomeVoiceConsent, 'undecided'>;
const listeners = new Set<(accountId: string, consent: HomeVoiceConsent) => void>();

function consentKey(accountId: string) {
  // The retired settings toggle is intentionally outside this consent flow.
  return `allit:home-voice-consent:v1:${accountId}`;
}

export async function readHomeVoiceConsent(accountId: string | undefined): Promise<HomeVoiceConsent> {
  if (!accountId) return 'undecided';
  const value = await AsyncStorage.getItem(consentKey(accountId));
  return value === 'granted' || value === 'declined' ? value : 'undecided';
}

/** Call from an explicit action in the future permission guide or withdrawal screen. */
export async function saveHomeVoiceConsent(accountId: string, decision: Decision) {
  if (!accountId) throw new Error('로그인한 계정의 동의만 저장할 수 있어요.');
  await AsyncStorage.setItem(consentKey(accountId), decision);
  for (const listener of listeners) listener(accountId, decision);
}

export function onHomeVoiceConsentChange(listener: (accountId: string, consent: HomeVoiceConsent) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Request the OS permission only for an account that has already chosen to opt in. */
export async function requestHomeVoiceMicrophone(accountId: string, signal?: AbortSignal) {
  if (!android || signal?.aborted || await readHomeVoiceConsent(accountId) !== 'granted' || signal?.aborted) return false;
  return (await android.requestHomeMicrophone()).granted;
}

export function homeVoiceAllowed(controlsConnected: boolean, consent: HomeVoiceConsent) {
  return controlsConnected && consent === 'granted';
}
