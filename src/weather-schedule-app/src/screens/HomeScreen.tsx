import { useRef, useState, type ComponentRef } from 'react';
import { BlurTargetView } from 'expo-blur';
import { GlassBlurContext } from '../components/home/GlassSurface';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { selectWeatherMode } from '../../shared/mode';
import { WeatherBackground } from '../components/home/WeatherBackground';
import { DialogueAvatar } from '../components/home/DialogueAvatar';
import type { CharacterId } from '../features/avatar/characterTypes';
import { useHomeDialogue } from '../features/avatar/useHomeDialogue';
import { useHomeVoiceConversation } from '../features/avatar/useHomeVoiceConversation';
import { useHomeVoiceSettings } from '../features/avatar/useHomeVoiceSettings';
import { HomeText } from '../components/home/HomeText';
import { HomeButton } from '../components/home/HomeButton';
import { ScheduleCard } from '../components/home/ScheduleCard';
import { WeatherMessage } from '../components/home/WeatherMessage';
import { BottomNavigation, HOME_CANVAS_HEIGHT, HOME_CANVAS_WIDTH, homeCanvasScale } from '../components/home/BottomNavigation';
import { useWeather } from '../features/weather/useWeather';
import { homeSchedules } from '../features/schedules/home';
import { useSchedules, useToday } from '../features/schedules/ScheduleProvider';
import { schedulesForDate } from '../features/schedules/model';
import type { BottomTabId } from '../navigation/bottomTabs';

interface HomeScreenProps {
  characterId?: CharacterId;
  onNavigate?: (tab: BottomTabId) => void;
  onSettings?: () => void;
  voiceControlsOpen: boolean;
  onCloseVoiceControls: () => void;
}

export function HomeScreen({ characterId, onNavigate, onSettings, voiceControlsOpen, onCloseVoiceControls }: HomeScreenProps) {
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const { items, loading, loadError } = useSchedules();
  const today = useToday();
  const schedules = homeSchedules(items, today);
  const allToday = schedulesForDate(items, today).map(schedule => ({
    time: `${schedule.hour}:${String(schedule.minute).padStart(2, '0')}`,
    completed: schedule.completedDates.includes(today),
  }));
  const openSchedules = () => onNavigate?.('schedule');
  const demo = selectWeatherMode(__DEV__, process.env.EXPO_PUBLIC_WEATHER_MODE) === 'demo';
  const { weather, notice, credit } = useWeather();
  const { character, situation, text, pose } = useHomeDialogue(characterId, { schedules: allToday, condition: notice ? undefined : weather?.condition }, demo);
  const avatar = useRef<{ stop(): void }>(null);
  const [greeting, setGreeting] = useState(false);
  const [draft, setDraft] = useState('');
  const preferences = useHomeVoiceSettings();
  const voice = useHomeVoiceConversation(character, () => avatar.current?.stop(),
    preferences.enabled && !voiceControlsOpen, preferences.foreground, () => setGreeting(false));
  const dialogue = voice.error ?? (greeting ? text : voice.text);
  const conversationActive = voice.phase === 'listening' || voice.phase === 'processing' || voice.phase === 'speaking';
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const availableHeight = height - insets.top - insets.bottom;
  const scale = homeCanvasScale(width, availableHeight);
  return <GlassBlurContext.Provider value={blurTarget}><View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
    <View style={{ width: HOME_CANVAS_WIDTH * scale, height: HOME_CANVAS_HEIGHT * scale, overflow: 'hidden' }}>
      <View style={{ width: HOME_CANVAS_WIDTH, height: HOME_CANVAS_HEIGHT, transform: [{ scale }], transformOrigin: 'top left' }}>
        <BlurTargetView ref={blurTarget} style={StyleSheet.absoluteFill}>
          <WeatherBackground condition={weather?.condition ?? 'unknown'}/>
          <DialogueAvatar key={`${character.id}:${situation}`} character={character} situation={situation} pose={pose} ref={avatar} onGreeting={() => setGreeting(true)}
            conversationActive={conversationActive || voiceControlsOpen || (preferences.enabled && voice.phase !== 'error')} replySpeaking={!!voice.speech}/>
        </BlurTargetView>
        <View style={styles.settings}><HomeButton icon="settings" label="설정" onPress={onSettings}/></View>
        <View style={styles.scheduleSection}>
          <Pressable accessibilityRole="button" accessibilityLabel="오늘의 할 일 목록 보기" onPress={openSchedules}>
            <HomeText style={styles.heading}>오늘의 할 일</HomeText>
          </Pressable>
          <View testID="home-schedules" style={styles.cards}>
            {!loading && !loadError && schedules.map(schedule => <ScheduleCard key={schedule.id} schedule={schedule} onPress={openSchedules}/>)}
            {(loading || loadError || schedules.length === 0) && <View style={styles.emptyCard}>
              <HomeText accessibilityRole={loadError ? 'alert' : undefined} style={styles.emptyText}>
                {loading ? '일정을 불러오고 있어요.' : loadError ? '일정을 불러오지 못했어요.' : '오늘 일정이 없어요.'}
              </HomeText>
            </View>}
          </View>
          <HomeText style={styles.credit}>{credit}</HomeText>
        </View>
        <WeatherMessage weather={weather} notice={notice} displayScale={scale}
          dialogue={voice.recordError && dialogue ? `${dialogue}\n대화 기록을 저장하지 못했어요.` : dialogue}
          utterance={greeting || voice.error ? undefined : voice.utterance} speech={voice.speech} listening={voice.phase === 'listening'}
          answerRevision={voice.answerRevision}/>
      </View>
    </View>
    <BottomNavigation activeTab="home" onNavigate={onNavigate}/>
    <Modal visible={voiceControlsOpen} transparent animationType="fade" onRequestClose={() => { if (!preferences.busy) onCloseVoiceControls(); }}>
      <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View accessibilityViewIsModal style={styles.composer}>
          <HomeText accessibilityRole="header" style={styles.heading}>말벗</HomeText>
          <HomeText>{preferences.supported
            ? '자동 대화를 켜면 홈 화면에서 마이크를 사용해요. 휴대전화의 음성 인식 서비스가 음성을 처리하며, 여기에서 언제든 끌 수 있어요.'
            : '이 환경에서는 자동 음성 인식을 사용할 수 없어요. 글로 대화할 수 있어요.'}</HomeText>
          {preferences.supported && <Pressable accessibilityRole="switch" accessibilityState={{ checked: preferences.enabled }}
            accessibilityLabel="자동 음성 대화" disabled={!preferences.ready || preferences.busy} style={styles.composerButton}
            onPress={() => void preferences.configure(!preferences.enabled)}>
            <HomeText>자동 음성 대화 {preferences.enabled ? '끄기' : '켜기'}</HomeText>
          </Pressable>}
          {preferences.notice && <HomeText accessibilityLiveRegion="polite">{preferences.notice}</HomeText>}
          <HomeText style={styles.heading}>글로 입력</HomeText>
          <TextInput accessibilityLabel="말벗에게 보낼 글" value={draft} onChangeText={setDraft} multiline
            maxLength={4096} style={styles.input}/>
          <View style={styles.composerActions}>
            <Pressable accessibilityRole="button" disabled={preferences.busy} onPress={onCloseVoiceControls} style={styles.composerButton}>
              <HomeText>닫기</HomeText>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={!draft.trim() || preferences.busy}
              accessibilityState={{ disabled: !draft.trim() || preferences.busy }} style={styles.composerButton}
              onPress={() => {
                setGreeting(false);
                voice.submit(draft); setDraft(''); onCloseVoiceControls();
              }}>
              <HomeText style={{ color: !draft.trim() || preferences.busy ? '#66786D' : '#006954' }}>글로 보내기</HomeText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </View></GlassBlurContext.Provider>;
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#E8EDF1', alignItems: 'center', justifyContent: 'center' },
  settings: { position: 'absolute', top: 46, right: 23 },
  scheduleSection: { position: 'absolute', top: 108, left: 28, right: 28 },
  heading: { fontSize: 17, fontWeight: '700', marginLeft: 8, marginBottom: 7 },
  cards: { flexDirection: 'row', gap: 6 },
  emptyCard: { flex: 1, height: 74, justifyContent: 'center', paddingHorizontal: 18 },
  emptyText: { color: '#5C6260', fontSize: 14, textAlign: 'center' },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#0005' },
  composer: { alignSelf: 'center', width: '100%', maxWidth: 380, padding: 16, borderRadius: 21, backgroundColor: '#FFFFFF' },
  input: { minHeight: 88, maxHeight: 200, marginTop: 8, padding: 10, borderWidth: 1, borderColor: '#A6B2AA', borderRadius: 10,
    color: '#111', fontSize: 17, textAlignVertical: 'top' },
  composerActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  composerButton: { paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' },
  credit: { color: '#FFF', fontSize: 10, marginTop: 7, marginLeft: 8 },
});
