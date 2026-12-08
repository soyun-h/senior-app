import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useAccount } from '../account/Account';
import { homeVoiceAllowed, onHomeVoiceConsentChange, readHomeVoiceConsent, type HomeVoiceConsent } from './homeVoiceConsent';

export function useHomeVoiceSettings(controlsConnected: boolean) {
  const accountId = useAccount()?.id;
  const [saved, setSaved] = useState<{ accountId: string; consent: HomeVoiceConsent }>();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');

  useEffect(() => {
    if (!controlsConnected || !accountId) return;
    let active = true;
    let changed = false;
    const unsubscribe = onHomeVoiceConsentChange((owner, consent) => {
      if (owner !== accountId) return;
      changed = true;
      setSaved({ accountId, consent });
    });
    void readHomeVoiceConsent(accountId).catch(() => 'undecided' as const).then(consent => {
      if (active && !changed) setSaved({ accountId, consent });
    });
    return () => { active = false; unsubscribe(); };
  }, [accountId, controlsConnected]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    setForeground(AppState.currentState === 'active');
    return () => subscription?.remove();
  }, []);

  const consent = saved && saved.accountId === accountId ? saved.consent : 'undecided';
  return { enabled: homeVoiceAllowed(controlsConnected, consent), foreground };
}
