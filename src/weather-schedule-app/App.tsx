import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Platform, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ActiveVideoCall, VideoCallView, alarmCharacter } from './src/screens/VideoCallAlarm';
import { RingingAlarmScreen } from './src/screens/RingingAlarmScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ScheduleListScreen } from './src/screens/ScheduleListScreen';
import { ScheduleAddScreen } from './src/screens/ScheduleAddScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { ScheduleProvider, useSchedules } from './src/features/schedules/ScheduleProvider';
import { AndroidCareScreen, type CarePage } from './src/screens/AndroidCareScreen';
import { createAlarmSync, reservationOutcome } from './src/features/android/alarmSync';
import { android, type AlarmAction, type NativeStatus } from './src/features/android/bridge';
import { dateKeyAt, formatTime, onDate, type Schedule } from './src/features/schedules/model';
import type { BottomTabId } from './src/navigation/bottomTabs';
import { AccountGate, useAccount } from './src/features/account/Account';
import { BrandScreen, FirstRun, OnboardingComplete, SocialStartScreen } from './src/features/account/오느론 시작';
import { cloudRequested } from './src/features/account/client';
import { startForegroundAlarms, webAlarmsFor, webDeviceAvailable } from './src/features/web/webDevice';
import { WebVideoCall } from './src/features/web/WebVideoCall';
import { loadRecords, savePrimaryGuardian, updateRecords } from './src/features/android/careStorage';
import type { CharacterId } from './src/features/avatar/characterTypes';


// 웹 화면 다듬기(문한나): 한글이 낱자 단위로 끊기지 않게 단어 단위로 줄을 바꾸고,
// 입력칸을 누를 때 브라우저 기본 검은 테두리가 디자인 테두리 안쪽에 겹쳐 보이지 않게 한다.
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('allit-web-text')) {
  const style = document.createElement('style');
  style.id = 'allit-web-text';
  style.textContent = 'div,span{word-break:keep-all}input:focus,textarea:focus{outline:none}';
  document.head.appendChild(style);
}

type Screen = BottomTabId | 'video-call' | 'schedule-add' | CarePage;

// Compatibility with the existing settings row until the settings redesign is integrated.
function ignoreRetiredVoiceMenu() {}

function Allit({ demoCharacter }: { demoCharacter?: CharacterId }) {
  const account = useAccount();
  const accountId = account?.id;
  const characterId = account?.profile.character ?? demoCharacter;
  const { items, loading, loadError, repository, accept } = useSchedules();
  const [registrationNotice,setRegistrationNotice]=useState(false);
  const [saving,setSaving]=useState(false);
  const [screen,setScreen]=useState<Screen>('home');
  const [existing, setExisting] = useState<Schedule>();
  const [calendarDate, setCalendarDate] = useState(dateKeyAt);
  const [editReturn, setEditReturn] = useState<'schedule' | 'calendar'>('schedule');
  const [target, setTarget] = useState<{ schedule?: Schedule; date: string; action?: AlarmAction }>();
  const [status, setStatus] = useState<NativeStatus>();
  const [nativeError, setNativeError] = useState('');
  const askedForPermissions = useRef(false);
  const [alarmError, setAlarmError] = useState('');
  const alarmSync = useRef<ReturnType<typeof createAlarmSync> | null>(null);
  const statusRevision = useRef(0);
  const alarmPermission = useRef<boolean | undefined>(undefined);
  const actionRun = useRef<Promise<void>>(Promise.resolve());
  const activePhoto = useRef<string | undefined>(undefined);

  const applyNativeStatus = useCallback((next: NativeStatus) => {
    const allowed = next.notifications && next.exact;
    const restore = allowed && alarmPermission.current === false;
    alarmPermission.current = allowed;
    setStatus(next);
    if (restore) void alarmSync.current?.request(true);
  }, []);

  const cloudSchedules = account?.schedules;
  useLayoutEffect(() => {
    const bridge = android;
    if (!bridge) return;
    const controller = createAlarmSync(async () => {
      if (!cloudSchedules) return repository.list();
      const cached = await cloudSchedules.cached();
      if (cached === null) throw new Error('No current schedule snapshot');
      return cached;
    }, (schedules, force) => bridge.sync({ accountId, schedules, force, characterId }), result => {
      statusRevision.current++;
      if (result) applyNativeStatus(result);
      setAlarmError(result ? '' : 'Android 알람 예약 상태를 확인하지 못했어요.');
    });
    alarmSync.current = controller;
    return () => { controller.dispose(); alarmSync.current = null; };
  }, [accountId, applyNativeStatus, characterId, cloudSchedules, repository]);

  const sync = useCallback((force = false) => alarmSync.current?.request(force) ?? Promise.resolve(undefined), []);

  useLayoutEffect(() => {
    if (!loading && !loadError) void sync();
  }, [items, loading, loadError, sync]);

  useEffect(() => {
    if (loading || loadError || !android) return;
    const foreground = AppState.addEventListener('change', state => { if (state === 'active') void sync(); });
    const listening = android.addListener('changed', () => void sync());
    return () => { foreground.remove(); void listening.then(subscription => subscription.remove()).catch(() => {}); };
  }, [loading, loadError, sync]);

  useEffect(() => {
    if (!android) return;
    const bridge = android;
    let active = true;
    const refresh = async () => {
      const revision = ++statusRevision.current;
      try {
        const result = await bridge.status();
        if (active && revision === statusRevision.current) {
          applyNativeStatus(result);
          setNativeError('');
        }
      } catch (error) {
        if (active && revision === statusRevision.current) setNativeError(error instanceof Error ? error.message : 'Android 상태를 확인하지 못했어요.');
      }
    };
    void refresh();
    const foreground = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    const nativeResume = bridge.addListener('changed', refresh);
    void nativeResume.catch(() => {});
    return () => {
      active = false;
      foreground.remove();
      void nativeResume.then(listener => listener.remove()).catch(() => {});
    };
  }, [applyNativeStatus]);

  useEffect(() => {
    const bridge = android;
    if (!bridge || !status || (status.notifications && status.exact) || askedForPermissions.current) return;
    askedForPermissions.current = true;
    Alert.alert('Android 알람 설정', '설정한 시각에 알람을 받으려면 알림 및 정확한 알람 권한이 필요해요.', [
      { text: '나중에', style: 'cancel' },
      { text: '권한 확인', onPress: () => {
        setScreen('settings');
        if (!status.notifications) void bridge.requestNotifications().then(next => {
          statusRevision.current++;
          applyNativeStatus(next);
        }).catch(error => {
          setNativeError(error instanceof Error ? error.message : '알림 권한을 요청하지 못했어요.');
        });
      } },
    ]);
  }, [applyNativeStatus, status]);

  const consume = useCallback(() => {
    const bridge = android;
    if (!bridge) return;
    actionRun.current = actionRun.current.then(async () => {
      if (activePhoto.current) return;
      const { items: actions } = await bridge.actions({ accountId });
      if (!actions.length) return;
      let schedules: Schedule[] | undefined;
      for (const action of actions) {
        // Older installations can still have a queued pre-alert tap.
        if (action.action === 'before') {
          await bridge.acknowledge({ accountId, key: action.key });
          continue;
        }
        if (action.action === 'skip') {
          await bridge.acknowledge({ accountId, key: action.key });
          setScreen('home');
          continue;
        }
        schedules ??= account ? await account.schedules.cached() ?? await repository.list() : await repository.list();
        const schedule = schedules.find(item => item.id === action.id && onDate(item, action.date));
        if (action.action === 'call' && schedule) {
          activePhoto.current = action.key;
          setTarget({ schedule, date: action.date, action });
          setScreen('video-call');
          return;
        }
        if (action.action === 'photo' && schedule) {
          activePhoto.current = action.key;
          setTarget({ schedule, date: action.date, action });
          setScreen('proof');
          return;
        }
        if (action.action === 'confirm' && schedule) {
          accept(await repository.complete(schedule.id, action.date));
          setScreen('schedule');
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

  // 웹 알람(문한나, features/web/webDevice.ts): Android 앱이 아닌 브라우저에서는 이 화면을 열어 둔 동안
  // 일정 시각에 캐릭터 영상통화 화면을 띄운다. 받으면 사진 인증, 거절하면 홈으로 간다.
  // 로그인하지 않은 체험: 가입 때 고른 생년월일로 생일 축하를 보여 준다(문한나).
  const [localBirthday, setLocalBirthday] = useState<string>();
  useEffect(() => {
    if (account) return;
    void AsyncStorage.getItem(localIdentityKey).then(saved => {
      const birthDate = saved ? (JSON.parse(saved) as { birthDate?: string }).birthDate : undefined;
      if (birthDate) setLocalBirthday(birthDate);
    }).catch(() => {});
  }, [account]);
  const webRung = useRef(new Set<string>());
  useEffect(() => {
    if (android || !webDeviceAvailable() || loading || loadError) return;
    const today = dateKeyAt();
    const tomorrow = dateKeyAt(Date.parse(`${today}T12:00:00+09:00`) + 86_400_000);
    const alarms = webAlarmsFor(items, [today, tomorrow], onDate);
    return startForegroundAlarms(alarms.filter(alarm => !webRung.current.has(alarm.key)), key => {
      const alarm = alarms.find(item => item.key === key);
      if (!alarm || activePhoto.current) return;
      // 일정 목록이 바뀌어 알람을 다시 맞춰도 이미 울린 알람은 다시 울리지 않는다.
      webRung.current.add(key);
      activePhoto.current = key;
      setTarget({ schedule: alarm.schedule, date: alarm.date,
        action: { key, id: alarm.schedule.id, date: alarm.date, due: alarm.at, character: characterId, action: 'call' } });
      setScreen('video-call');
    });
  }, [characterId, items, loading, loadError]);

  const back = useCallback(() => {
    if (saving || screen === 'proof' && activePhoto.current) return;
    setScreen(screen === 'schedule-add' ? editReturn
      : screen === 'guardians' || screen === 'records' || screen === 'account' || screen === 'avatar' || screen === 'display' || screen === 'memory' || screen === 'inquiry' ? 'settings' : 'home');
  }, [editReturn, saving, screen]);
  function navigate(tab: BottomTabId) { if (!saving) setScreen(tab); }
  useEffect(()=>{
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(screen==='home'||screen==='video-call')return false;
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
  const nativeNotice = nativeError || alarmError || (upcoming && android && status && (!status.notifications || !status.exact)
    ? '휴대전화 알림과 정확한 알람을 허용하면 예약할 수 있어요.' : upcoming && !android && !webDeviceAvailable() ? '정각 알람은 설치형 안드로이드 앱에서 울려요.' : undefined);

  switch (screen) {
    case 'video-call': {
      const action = target?.action;
      if (!action || !target?.schedule) return null;
      const schedule = target.schedule;
      const time = action.due
        ? new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: 'numeric', minute: '2-digit', hour12: true }).format(action.due)
        : formatTime(schedule.hour, schedule.minute);
      const callDetails = { character: alarmCharacter(action.character ?? characterId), time, title: schedule.title };
      if (!android) {
        // 웹: 받으면 캐릭터가 먼저 챙길 일을 말하고, 사진 기록으로 넘어갈지 물은 뒤 사진 인증으로 간다.
        return <WebVideoCall details={callDetails}
          onPhoto={() => { setTarget({ ...target, action: { ...action, action: 'photo' } }); setScreen('proof'); }}
          onDecline={() => { activePhoto.current = undefined; setTarget(undefined); setScreen('home'); }}/>;
      }
      const bridge = android;
      return <ActiveVideoCall key={action.key} callKey={action.key} bridge={bridge}
        details={callDetails}
        onDecision={async decision => {
          await bridge.resolveVideoCall({ accountId, key: action.key, decision });
          if (decision === 'photo') {
            setTarget({ ...target, action: { ...action, action: 'photo' } });
            setScreen('proof');
          }
        }}
        onHome={() => { activePhoto.current = undefined; setTarget(undefined); setScreen('home'); consume(); }}/>;
    }
    case 'home': return <HomeScreen characterId={account?.profile.character ?? demoCharacter} birthday={account?.profile.birthDate ?? localBirthday} onNavigate={navigate}
      onSettings={() => open('settings')}/>;
    case 'schedule': return <ScheduleListScreen registrationNotice={registrationNotice} onRegistrationNoticeConsumed={() => setRegistrationNotice(false)}
      onAdd={() => edit()} onEdit={edit} onNavigate={navigate} nativeNotice={nativeNotice} onNativeSettings={android ? () => open('settings') : undefined}/>;
    case 'calendar': return <CalendarScreen date={calendarDate} onSelect={setCalendarDate} onAdd={() => edit()} onEdit={edit} onNavigate={navigate}/>;
    case 'schedule-add': return <ScheduleAddScreen key={existing?.id ?? 'new'} existing={existing} onSavingChange={setSaving} onBack={back}
      activeTab={editReturn} initialDate={editReturn === 'calendar' ? calendarDate : undefined}
      onSaved={async saved => {
        if (android) {
          const outcome = reservationOutcome(saved, await sync());
          if (outcome === 'blocked' || outcome === 'failed' || outcome === 'unconfirmed') {
            Alert.alert('일정을 저장했어요', outcome === 'blocked'
              ? '권한이 부족해 Android 알람은 예약되지 않았어요. 설정에서 권한을 확인해 주세요.'
              : outcome === 'failed' ? '이 일정의 Android 알람을 예약하지 못했어요.'
                : '이 일정의 Android 알람은 예약 확인이 필요해요.');
          }
        }
        setRegistrationNotice(!existing && editReturn === 'schedule');
        setScreen(editReturn);
      }} onNavigate={navigate}/>;
    default: return <AndroidCareScreen key={screen + (target?.action?.key ?? '')} page={screen} status={status} characterId={demoCharacter}
      onStatus={next => { statusRevision.current++; applyNativeStatus(next); }} nativeError={nativeError} navigate={navigate} open={open} onHomeVoice={ignoreRetiredVoiceMenu} back={back} schedule={target?.schedule} date={target?.date}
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
  // 알람 화면 전용 웹 주소(허소윤 님): 시작 화면보다 먼저 알람을 보여 준다.
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.origin === 'https://alarm.allit.invalid') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('kind') === 'video-call') {
      const time = params.get('time') ?? '';
      const [hour, minute] = time.split(':').map(Number);
      return <VideoCallView stage="incoming"
        details={{ character: alarmCharacter(params.get('character')), time: Number.isFinite(hour) && Number.isFinite(minute) ? formatTime(hour, minute) : time, title: params.get('title') ?? '' }}
        onAccept={() => window.location.assign('/alarm-action/accept')}
        onDecline={() => window.location.assign('/alarm-action/skip')}/>;
    }
    return <RingingAlarmScreen time={params.get('time') ?? ''} title={params.get('title') ?? ''}
      onPhoto={() => window.location.assign('/alarm-action/photo')}
      onSkip={() => window.location.assign('/alarm-action/skip')} />;
  }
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
  if (character) return <AccountApp demoCharacter={character}/>;
  if (setup) return <FirstRun onBack={() => setSetup(false)}
    saveIdentity={identity => AsyncStorage.setItem(localIdentityKey, JSON.stringify(identity))} saveFamily={async ({ name, phone }) => {
    const { guardians } = await loadRecords();
    const id = guardians.find(guardian => guardian.phone === phone)?.id ?? `onboarding:${phone}`;
    await updateRecords(records => ({ ...records, guardians: [...records.guardians.filter(guardian => guardian.id !== id), { id, name, phone }] }));
    await savePrimaryGuardian(id);
  }} saveCharacter={id => AsyncStorage.setItem(localFriendKey, id)} onDone={setCharacter}/>;
  return <SocialStartScreen busy={false} onBack={onBack} login={() => setSetup(true)}/>;
}

function AccountApp({ demoCharacter }: { demoCharacter?: CharacterId }) {
  const account = useAccount();
  return <ScheduleProvider key={account?.id ?? 'demo'} remote={account?.schedules} revision={account?.scheduleRevision}>
    <Allit demoCharacter={demoCharacter}/>
  </ScheduleProvider>;
}

const styles = StyleSheet.create({ app: { flex: 1 } });
