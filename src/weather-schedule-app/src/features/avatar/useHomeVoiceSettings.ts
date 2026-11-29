import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useAccount } from '../account/Account';
import { android } from '../android/bridge';

export function useHomeVoiceSettings() {
  const key = `allit:home-auto-voice:v1:${useAccount()?.id ?? 'local'}`;
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(key).then(value => {
      if (!active) return;
      setEnabled(value === 'on');
      setReady(true);
    }).catch(() => { if (active) setNotice('음성 대화 설정을 읽지 못했어요.'); });
    return () => { active = false; };
  }, [key]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    setForeground(AppState.currentState === 'active');
    return () => subscription?.remove();
  }, []);

  async function configure(next: boolean) {
    if (!android || !ready || busy) return;
    setBusy(true);
    setNotice(undefined);
    if (!next) setEnabled(false);
    try {
      if (next && !(await android.requestHomeMicrophone()).granted) {
        setNotice('휴대전화 설정에서 마이크 권한을 허용한 뒤 다시 시도해 주세요.');
        return;
      }
      await AsyncStorage.setItem(key, next ? 'on' : 'off');
      setEnabled(next);
    } catch {
      setNotice('음성 대화 설정을 저장하지 못했어요. 설정을 다시 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return { supported: !!android, foreground, enabled, ready, busy, notice, configure };
}
