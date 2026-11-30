import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ScheduleListScreen } from './src/screens/ScheduleListScreen';
import { ScheduleAddScreen } from './src/screens/ScheduleAddScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { ScheduleProvider, useSchedules } from './src/features/schedules/ScheduleProvider';
import { AndroidCareScreen, type CarePage } from './src/screens/AndroidCareScreen';
import { android, type AlarmAction, type NativeStatus } from './src/features/android/bridge';
import { dateKeyAt, onDate, type Schedule } from './src/features/schedules/model';
import type { BottomTabId } from './src/navigation/bottomTabs';
import { AccountGate, useAccount } from './src/features/account/Account';
import { BrandScreen, FirstRun, OnboardingComplete, SocialStartScreen } from './src/features/account/오느론 시작';
import { cloudRequested } from './src/features/account/client';
import { loadRecords, savePrimaryGuardian, updateRecords } from './src/features/android/careStorage';
import type { CharacterId } from './src/features/avatar/characterTypes';

type Screen = BottomTabId | 'schedule-add' | CarePage;

function Allit({ demoCharacter }: { demoCharacter?: CharacterId }) {
  const account = useAccount();
  const accountId = account?.id;
  const { items, loading, loadError, repository, accept } = useSchedules();
  const [registrationNotice,setRegistrationNotice]=useState(false);
  const [saving,setSaving]=useState(false);
  const [screen,setScreen]=useState<Screen>('home');
  const [existing, setExisting] = useState<Schedule>();
  const [calendarDate, setCalendarDate] = useState(dateKeyAt);
  const [editReturn, setEditReturn] = useState<'schedule' | 'calendar'>('schedule');
  const [target, setTarget] = useState<{ schedule?: Schedule; date: string; action?: AlarmAction }>();
  const [status, setStatus] = useState<NativeStatus>();
  const [alarmError, setAlarmError] = useState('');
  const pending = useRef<Promise<void>>(Promise.resolve());
  const actionRun = useRef<Promise<void>>(Promise.resolve());
  const activePhoto = useRef<string | undefined>(undefined);

  const sync = useCallback((schedules: Schedule[]) => {
    if (!android) return Promise.resolve();
    const bridge = android;
    const run = pending.current.then(async () => {
      try { setStatus(await bridge.sync({ accountId, schedules })); setAlarmError(''); }
      catch { setAlarmError('안드로이드에 알람을 예약하지 못했어요. 다시 열면 예약을 다시 확인해요.'); }
    });
    pending.current = run;
    return run;
  }, [accountId]);

  useEffect(() => {
    if (loading || loadError || !android) return;
    void sync(items);
    const foreground = AppState.addEventListener('change', state => { if (state === 'active') void sync(items); });
    const listening = android.addListener('changed', () => void sync(items));
    return () => { foreground.remove(); void listening.then(subscription => subscription.remove()).catch(() => {}); };
  }, [items, loading, loadError, sync]);

  const consume = useCallback(() => {
    const bridge = android;
    if (!bridge) return;
    actionRun.current = actionRun.current.then(async () => {
      if (activePhoto.current) return;
      const { items: actions } = await bridge.actions({ accountId });
      if (!actions.length) return;
      const schedules = account ? await account.schedules.cached() ?? await repository.list() : await repository.list();
      for (const action of actions) {
        const schedule = schedules.find(item => item.id === action.id && onDate(item, action.date));
        if (action.action === 'photo' && schedule) {
          activePhoto.current = action.key;
          setTarget({ schedule, date: action.date, action });
          setScreen('proof');
          return;
        }
        if (action.action === 'confirm' && schedule) {
          accept(await repository.complete(schedule.id, action.date));
          setScreen('schedule');
        } else if (action.action === 'before') {
          setTarget({ schedule, date: action.date });
          setScreen('upcoming');
        } else if (action.action === 'photo' && action.id === 'native-alarm-diagnostic') {
          activePhoto.current = action.key;
          setTarget({ date: action.date, action });
          setScreen('proof');
          return;
        }
        await bridge.acknowledge({ accountId, key: action.key });
      }
    }).catch(() => setAlarmError('알람 확인 기록을 불러오지 못했어요. 다시 열면 처리 내용을 확인해요.'));
  }, [accept, account?.schedules, accountId, repository]);

  useEffect(() => {
    if (!android || loading || loadError) return;
    consume();
    const subscription = android.addListener('changed', consume);
    return () => { void subscription.then(listener => listener.remove()).catch(() => {}); };
  }, [consume, loading, loadError]);

  const back = useCallback(() => {
    if (saving || screen === 'proof' && activePhoto.current) return;
    setScreen(screen === 'schedule-add' ? editReturn : screen === 'upcoming' ? 'schedule'
      : screen === 'voice' || screen === 'guardians' || screen === 'records' || screen === 'account' ? 'settings' : 'home');
  }, [editReturn, saving, screen]);
  function navigate(tab: BottomTabId) { if (!saving) setScreen(tab); }
  useEffect(()=>{
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(screen==='home')return false;
      back(); return true;
    });return ()=>subscription.remove();
  },[screen,back]);

  function edit(schedule?: Schedule) {
    setExisting(schedule);
    setEditReturn(screen === 'calendar' ? 'calendar' : 'schedule');
    setScreen('schedule-add');
  }
  function open(page: CarePage) {
    setTarget(undefined);
    setScreen(page);
  }
  const upcoming = items.some(item => item.notificationsEnabled && (item.recurrence.mode !== 'once' || item.recurrence.date >= dateKeyAt()));
  const nativeNotice = alarmError || (upcoming && android && status && (!status.notifications || !status.exact)
    ? '휴대전화 알림과 정확한 알람을 허용하면 예약할 수 있어요.' : upcoming && !android ? '정각 알람은 설치형 안드로이드 앱에서 울려요.' : undefined);

  switch (screen) {
    case 'home': return <OnboardingComplete/>;
    case 'schedule': return <ScheduleListScreen registrationNotice={registrationNotice} onRegistrationNoticeConsumed={() => setRegistrationNotice(false)}
      onAdd={() => edit()} onEdit={edit} onNavigate={navigate} nativeNotice={nativeNotice} onNativeSettings={android ? () => open('settings') : undefined}/>;
    case 'calendar': return <CalendarScreen date={calendarDate} onSelect={setCalendarDate} onAdd={() => edit()} onEdit={edit} onNavigate={navigate}/>;
    case 'schedule-add': return <ScheduleAddScreen key={existing?.id ?? 'new'} existing={existing} onSavingChange={setSaving} onBack={back}
      activeTab={editReturn} initialDate={editReturn === 'calendar' ? calendarDate : undefined}
      onSaved={async saved => { await sync(saved); setRegistrationNotice(!existing && editReturn === 'schedule'); setScreen(editReturn); }} onNavigate={navigate}/>;
    default: return <AndroidCareScreen key={screen + (target?.action?.key ?? '')} page={screen} status={status} characterId={demoCharacter}
      onStatus={setStatus} navigate={navigate} open={open} back={back} onEdit={edit} schedule={target?.schedule} date={target?.date}
      fromAlarm={target?.action?.action === 'photo'} onComplete={async () => {
        if (target?.schedule && target.date) accept(await repository.complete(target.schedule.id, target.date, Date.now(), 'photo'));
      }} onDone={async () => {
        if (!target?.action) return;
        await android?.acknowledge({ accountId, key: target.action.key });
        activePhoto.current = undefined;
      }}/>;
  }
}

export default function App() {
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined' || !window.location) return true;
    const url = new URL(window.location.href);
    return !url.pathname.endsWith('/delete-account.html') && !url.searchParams.has('code') &&
      !url.searchParams.has('error') && !url.hash.includes('access_token');
  });
  const finishIntro = useCallback(() => setShowIntro(false), []);
  const restartIntro = useCallback(() => setShowIntro(true), []);
  return <SafeAreaProvider><StatusBar hidden/>
    <View style={styles.app} pointerEvents={showIntro ? 'none' : 'auto'} aria-hidden={showIntro}
      accessibilityElementsHidden={showIntro} importantForAccessibility={showIntro ? 'no-hide-descendants' : 'auto'}>
      <AccountGate onBack={restartIntro}>
        {cloudRequested ? <AccountApp/> : <LocalPreview onBack={restartIntro}/>}
      </AccountGate>
    </View>
    {showIntro && <View style={StyleSheet.absoluteFill}><BrandScreen intro onDone={finishIntro}/></View>}
  </SafeAreaProvider>;
}

const localFriendKey = 'allit:onboarding:friend';
const localIdentityKey = 'allit:onboarding:identity';

function LocalPreview({ onBack }: { onBack(): void }) {
  const [character, setCharacter] = useState<CharacterId>();
  const [setup, setSetup] = useState(false);
  const [notice, setNotice] = useState('');
  if (character) return <AccountApp demoCharacter={character}/>;
  if (setup) return <FirstRun onBack={() => setSetup(false)}
    saveIdentity={identity => AsyncStorage.setItem(localIdentityKey, JSON.stringify(identity))} saveFamily={async ({ name, phone }) => {
    const { guardians } = await loadRecords();
    const id = guardians.find(guardian => guardian.phone === phone)?.id ?? `onboarding:${phone}`;
    await updateRecords(records => ({ ...records, guardians: [...records.guardians.filter(guardian => guardian.id !== id), { id, name, phone }] }));
    await savePrimaryGuardian(id);
  }} saveCharacter={id => AsyncStorage.setItem(localFriendKey, id)} onDone={setCharacter}/>;
  return <SocialStartScreen busy={false} onBack={() => { setNotice(''); onBack(); }} notice={notice} demo={() => setSetup(true)}
    login={() => setNotice('이 미리보기에서는 소셜 로그인이 설정되어 있지 않아요.')}/>;
}

function AccountApp({ demoCharacter }: { demoCharacter?: CharacterId }) {
  const account = useAccount();
  return <ScheduleProvider key={account?.id ?? 'demo'} remote={account?.schedules} revision={account?.scheduleRevision}>
    <Allit demoCharacter={demoCharacter}/>
  </ScheduleProvider>;
}

const styles = StyleSheet.create({ app: { flex: 1 } });
