import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { android, type NativeStatus } from '../../features/android/bridge';
import { readHomeVoiceConsent, requestHomeVoiceMicrophone } from '../../features/avatar/homeVoiceConsent';
import { createAccessPermissions } from '../../features/onboarding/accessPermissions';
import { OnboardingFrame, onboardingColors, onboardingText } from './OnboardingFrame';
import { AccessPermissionDialog } from './AccessPermissionDialog';

type Props = {
  accountId?: string;
  onComplete: () => void;
  onStatus?: (status: NativeStatus) => void;
};

/** Opt-in adapter for the standalone Android flow. The Web preview renders the visual component directly. */
export function AndroidAccessPermissionDialog(props: Props) {
  // Changing accounts cancels any remaining prompts belonging to the previous account.
  return <PermissionFlow key={props.accountId} {...props}/>;
}

function PermissionFlow({ accountId, onComplete, onStatus }: Props) {
  const flow = useMemo(() => createAccessPermissions(android, requestHomeVoiceMicrophone), []);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ message: string; action?: 'exact' | 'retry' }>();
  const active = useRef<AbortController | null>(null);
  const submitting = useRef(false);
  const waitingForSettings = useRef(false);
  const publish = useRef(onStatus);
  publish.current = onStatus;

  useEffect(() => {
    const lifetime = new AbortController();
    active.current = lifetime;
    if (!android) return () => lifetime.abort();
    const refresh = () => {
      if (!waitingForSettings.current || lifetime.signal.aborted) return;
      void flow.refresh(!!accountId).then(result => {
        if (result && !lifetime.signal.aborted) publish.current?.(result.alarms);
      }).catch(() => {});
    };
    const foreground = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const native = android.addListener('changed', refresh);
    void native.catch(() => {});
    return () => {
      lifetime.abort();
      foreground?.remove();
      void native.then(listener => listener.remove()).catch(() => {});
    };
  }, [accountId, flow]);

  async function confirm() {
    if (!android) { onComplete(); return; }
    const signal = active.current?.signal;
    if (!signal || signal.aborted || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const consent = accountId ? await readHomeVoiceConsent(accountId).catch(() => 'undecided') : 'undecided';
      const result = await flow.request(consent === 'granted' ? accountId : undefined, signal);
      if (!result || signal.aborted) return;
      publish.current?.(result.alarms);
      const { notifications, exact } = result.alarms;
      const notes: string[] = [];
      if (!notifications) notes.push('알림을 허용하기 전에는 일정 알림을 받을 수 없어요.');
      if (!exact) notes.push('설정한 시각에 알람을 받으려면 정확한 알람을 별도로 허용해 주세요.');
      if (consent === 'granted' && !result.microphone) notes.push('마이크를 허용하기 전에는 음성 대화를 사용할 수 없어요.');
      if (!notes.length) { onComplete(); return; }
      setNotice({ message: notes.join('\n'), action: exact ? undefined : 'exact' });
    } catch {
      if (!signal.aborted) setNotice({ message: '권한 상태를 확인하지 못했어요. 다시 확인하거나 계속 이용할 수 있어요.', action: 'retry' });
    } finally {
      submitting.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  async function openExactSettings(signal: AbortSignal) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    waitingForSettings.current = true;
    try {
      await flow.openExactSettings();
      if (!signal.aborted) setNotice(undefined);
    } catch {
      if (!signal.aborted) setNotice({ message: '정확한 알람 설정을 열지 못했어요. 계속 이용할 수 있어요.', action: 'exact' });
    } finally {
      submitting.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  if (notice) return <OnboardingFrame kind="permissions">
    <View style={styles.notice}>
      <Text accessibilityRole="header" style={styles.title}>접근 권한 안내</Text>
      <Text style={styles.message}>{notice.message}</Text>
      {notice.action && <Pressable disabled={busy} accessibilityRole="button" style={styles.action} onPress={() => {
        const signal = active.current?.signal;
        if (notice.action === 'exact' && signal && !signal.aborted) void openExactSettings(signal);
        else { setNotice(undefined); void confirm(); }
      }}>
        <Text style={styles.actionText}>{notice.action === 'exact' ? '정확한 알람 설정' : '다시 시도'}</Text>
      </Pressable>}
      <Pressable disabled={busy} accessibilityRole="button" style={styles.action} onPress={onComplete}>
        <Text style={styles.actionText}>계속</Text>
      </Pressable>
    </View>
  </OnboardingFrame>;
  return <AccessPermissionDialog busy={busy} onConfirm={() => void confirm()}/>;
}

const styles = StyleSheet.create({
  notice: { width: '100%', maxWidth: 304, padding: 24, borderRadius: 20, backgroundColor: '#FFF', gap: 12 },
  title: { fontFamily: onboardingText.bold, fontSize: 20 },
  message: { fontFamily: onboardingText.regular, fontSize: 16, lineHeight: 23 },
  action: { alignItems: 'center', justifyContent: 'center', minHeight: 49,
    borderRadius: 10, backgroundColor: onboardingColors.green },
  actionText: { fontFamily: onboardingText.semiBold, fontSize: 16, color: '#FFF' },
});
