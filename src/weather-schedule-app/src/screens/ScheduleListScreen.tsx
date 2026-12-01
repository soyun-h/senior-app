import { ScheduleSkeleton } from '../components/schedule/ScheduleSkeleton';
import { ScheduleText as Text } from '../components/schedule/ScheduleText';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ScheduleShell } from '../components/schedule/ScheduleShell';
import { ScheduleAsset } from '../components/schedule/ScheduleAsset';
import { ScheduleDeleteDialog } from '../components/schedule/ScheduleDeleteDialog';
import Svg, { Path } from 'react-native-svg';
import { formatTime, schedulesForDate, type Schedule } from '../features/schedules/model';
import { useSchedules, useToday } from '../features/schedules/ScheduleProvider';
import type { BottomTabId } from '../navigation/bottomTabs';
export function ScheduleListScreen({ onAdd, onBack, onEdit, onNavigate, nativeNotice, onNativeSettings, registrationNotice=false, onRegistrationNoticeConsumed }: {
  onAdd: () => void; onBack: () => void; onEdit: (schedule: Schedule) => void; onNavigate: (tab: BottomTabId) => void;
  nativeNotice?: string; onNativeSettings?: () => void; registrationNotice?: boolean; onRegistrationNoticeConsumed?: () => void;
}) {
  const { items,loading,loadError,reload,repository,accept }=useSchedules();const today=useToday();
  const [error,setError]=useState<string>();const [busy,setBusy]=useState<string[]>([]);const locks=useRef(new Set<string>());
  const [completionNotice, setCompletionNotice] = useState('');
  const [registrationToastVisible,setRegistrationToastVisible]=useState(false);
  const registrationOpacity=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(registrationNotice){
      registrationOpacity.setValue(0);
      setRegistrationToastVisible(true);
      onRegistrationNoticeConsumed?.();
    }
  },[registrationNotice,onRegistrationNoticeConsumed,registrationOpacity]);
  useEffect(()=>{
    if(!registrationToastVisible)return;
    // Add 250ms fade-in; retain the existing 1600ms hold and 600ms fade-out.
    const animation=Animated.sequence([
      Animated.timing(registrationOpacity,{toValue:1,duration:250,easing:Easing.linear,useNativeDriver:Platform.OS!=='web'}),
      Animated.delay(1600),
      Animated.timing(registrationOpacity,{toValue:0,duration:600,easing:Easing.linear,useNativeDriver:Platform.OS!=='web'}),
    ]);
    animation.start(({finished})=>{if(finished)setRegistrationToastVisible(false);});
    return ()=>animation.stop();
  },[registrationToastVisible,registrationOpacity]);
  const [deleting,setDeleting]=useState<Schedule|null>(null);
  const [deleteBusy,setDeleteBusy]=useState(false);
  const [deleteError,setDeleteError]=useState<string>();
  const [toast,setToast]=useState(false);
  const deletingRef=useRef(false);
  const deletionOpacity=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(!toast)return;
    deletionOpacity.setValue(0);
    const animation=Animated.sequence([
      Animated.timing(deletionOpacity,{toValue:1,duration:250,easing:Easing.linear,useNativeDriver:Platform.OS!=='web'}),
      Animated.delay(1600),
      Animated.timing(deletionOpacity,{toValue:0,duration:600,easing:Easing.linear,useNativeDriver:Platform.OS!=='web'}),
    ]);
    animation.start(({finished})=>{if(finished)setToast(false);});
    return ()=>animation.stop();
  },[toast,deletionOpacity]);
  async function remove(){
    if(!deleting||deletingRef.current)return;
    deletingRef.current=true;setDeleteBusy(true);setDeleteError(undefined);
    try{
      accept(await repository.delete(deleting.id));setDeleting(null);setRegistrationToastVisible(false);deletionOpacity.stopAnimation();deletionOpacity.setValue(0);setToast(true);

    }catch{setDeleteError('삭제하지 못했어요. 다시 시도해 주세요.');}
    finally{deletingRef.current=false;setDeleteBusy(false);}
  }
  async function change(id:string,action:()=>Promise<typeof items>, notice = '') {
    if(locks.current.has(id))return;locks.current.add(id);setBusy([...locks.current]);setError(undefined);
    setCompletionNotice('');
    try{accept(await action());setCompletionNotice(notice);}catch{setError('변경 내용을 저장하지 못했어요. 다시 시도해 주세요.');}
    finally{locks.current.delete(id);setBusy([...locks.current]);}
  }
  useEffect(()=>{void reload();},[reload,today]);
  const schedules = schedulesForDate(items, today);
  const preview = !loading && !loadError
    ? schedules.find(schedule => !schedule.completedDates.includes(today)) ?? schedules[0]
    : undefined;
  return <ScheduleShell onNavigate={onNavigate} referenceList>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.heading}>
        <Pressable accessibilityRole="button" accessibilityLabel="홈으로 돌아가기" onPress={onBack} style={styles.back}>
          <Svg width={16} height={24} viewBox="0 0 16 24" accessible={false}>
            <Path d="M14 1 3 12l11 11" stroke="#080808" strokeWidth={3} fill="none"/>
          </Svg>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>일정</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={preview && `${preview.title} 일정 확인 및 수정`}
        disabled={!preview || busy.includes(preview.id)} onPress={() => { if (preview) onEdit(preview); }} style={styles.preview}>
        <Text style={styles.previewPrompt}>말씀해주신 일정이 맞나요?</Text>
        {preview ? <View style={styles.previewRow}>
          <Text numberOfLines={1} style={styles.previewTime}>{formatTime(preview.hour, preview.minute)}</Text>
          <Text numberOfLines={1} style={styles.previewTitle}>{preview.title}</Text>
        </View> : <Text style={styles.empty}>{loading ? '일정을 불러오고 있어요.' : loadError ? '일정을 확인해 주세요.' : '오늘 등록된 일정이 없어요.'}</Text>}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="일정 추가하기" onPress={onAdd} style={styles.add}>
        <Text style={styles.addLabel}>+ 일정 추가하기</Text>
      </Pressable>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>알람</Text>
        <Pressable accessibilityRole="button" onPress={() => onNavigate('calendar')} style={styles.calendar}>
          <ScheduleAsset name="small-calendar"/><Text style={styles.calendarLabel}>달력으로 보기</Text>
        </Pressable>
      </View>
      {loading && <ScheduleSkeleton/>}
      {loadError && <View style={styles.notice}>
        <Text accessibilityRole="alert">{loadError}</Text>
        <Pressable accessibilityRole="button" onPress={() => void reload()}><Text style={styles.retry}>다시 불러오기</Text></Pressable>
      </View>}
      {!loading && !loadError && schedules.map(schedule => {
        const complete = schedule.completedDates.includes(today);
        const disabled = busy.includes(schedule.id);
        const enabled = schedule.notificationsEnabled;
        return <View key={schedule.id} style={styles.card}>
          <Pressable accessibilityRole="checkbox" accessibilityLabel={`${schedule.title} 완료`}
            accessibilityState={{ checked: complete, disabled }} aria-checked={complete} disabled={disabled}
            onPress={() => void change(schedule.id, () => repository.toggleCompletion(schedule.id, today),
              onNativeSettings && enabled && !complete ? '완료로 표시했어요. 이 일정의 오늘 알람은 울리지 않아요.' : '')}
            style={styles.checkTouch}>
            <View style={[styles.check, complete && styles.checked]}>
              {complete && <Svg width={24} height={22} viewBox="0 0 24 22" accessible={false}>
                <Path d="m3 11 6 6L21 4" stroke="white" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
              </Svg>}
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${schedule.title} 일정 수정`} disabled={disabled}
            onPress={() => onEdit(schedule)} style={styles.cardText}>
            <Text numberOfLines={1} style={styles.cardTitle}>{schedule.title}</Text>
            <Text numberOfLines={1} style={styles.time}>{recurrenceLabel(schedule)} {formatTime(schedule.hour, schedule.minute)}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${schedule.title} 삭제`} disabled={disabled}
            onPress={() => { setDeleting(schedule); setDeleteError(undefined); setToast(false); }} style={styles.deleteTouch}>
            <View style={styles.delete}><Text style={styles.deleteLabel}>삭제</Text></View>
          </Pressable>
          <View style={styles.bell} pointerEvents="none">
            <Svg width={26} height={30} viewBox="0 0 26 30" accessible={false}>
              <Path fill="#BFC8BD" d="M13 0a2 2 0 0 1 2 2v1c4 1 7 5 7 10 0 4 1 6 3 8 2 2 1 4-1 4H2c-2 0-3-2-1-4 2-2 3-4 3-8 0-5 3-9 7-10V2a2 2 0 0 1 2-2Zm-4 27h8a4 4 0 0 1-8 0Z"/>
            </Svg>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel={`${schedule.title} 알림`} style={styles.toggle}>
            {[true, false].map(value => <Pressable key={String(value)} accessibilityRole="radio"
              accessibilityLabel={`${schedule.title} 알림 ${value ? '켜기' : '끄기'}`}
              accessibilityState={{ checked: enabled === value, disabled }} aria-checked={enabled === value} disabled={disabled}
              onPress={() => { if (enabled !== value) void change(schedule.id, () => repository.setNotifications(schedule.id, value)); }}
              style={[styles.toggleOption, enabled === value && styles.toggleSelected]}>
              <Text style={[styles.toggleLabel, enabled === value && styles.toggleSelectedLabel]}>{value ? '켜기' : '끄기'}</Text>
            </Pressable>)}
          </View>
        </View>;
      })}
      {nativeNotice && <View style={styles.notice}><Text accessibilityRole="alert" style={styles.note}>{nativeNotice}</Text>
        {onNativeSettings && <Pressable accessibilityRole="button" onPress={onNativeSettings}><Text style={styles.retry}>알람 권한 확인</Text></Pressable>}
      </View>}
    </ScrollView>
    {(error || completionNotice) && <View pointerEvents="none" style={styles.feedback}>
      <Text accessibilityRole="alert" style={styles.note}>{error || completionNotice}</Text>
    </View>}
    {registrationToastVisible && <Animated.View testID="schedule-registration-toast" pointerEvents="none" accessibilityRole="alert"
      style={[styles.toast, { opacity: registrationOpacity }]}><Text style={styles.toastText}>일정을 추가했습니다.</Text></Animated.View>}
    {toast && <Animated.View testID="schedule-deletion-toast" pointerEvents="none" accessibilityRole="alert"
      style={[styles.toast, { opacity: deletionOpacity }]}><Text style={styles.toastText}>삭제되었습니다</Text></Animated.View>}
    <ScheduleDeleteDialog schedule={deleting} busy={deleteBusy} error={deleteError} onCancel={() => setDeleting(null)} onDelete={() => void remove()}/>
  </ScheduleShell>;
}

function recurrenceLabel(schedule: Schedule) {
  if (schedule.recurrence.mode === 'once') return '오늘';
  if (schedule.recurrence.mode === 'range' || schedule.recurrence.weekdays.length === 7) return '매일';
  const days = ['월', '화', '수', '목', '금', '토', '일'];
  return [...schedule.recurrence.weekdays].sort().map(day => days[day - 1]).join('·');
}

const styles = StyleSheet.create({
  content: { minWidth: 360, paddingBottom: 51 },
  heading: { height: 94, alignItems: 'center', paddingTop: 34 },
  back: { position: 'absolute', left: 13, top: 29, width: 44, height: 48,
    alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  title: { color: '#080808', fontSize: 28, lineHeight: 36, fontWeight: '700' },
  preview: { marginHorizontal: 28, marginTop: 23, height: 124, borderRadius: 21, backgroundColor: '#C1E6BA',
    paddingHorizontal: 24, paddingTop: 25, boxShadow: '0px 4px 5px #87AD7920' },
  previewPrompt: { color: '#080808', fontSize: 18, lineHeight: 24, fontWeight: '500' },
  previewRow: { flexDirection: 'row', alignItems: 'baseline', gap: 15, marginTop: 9 },
  previewTime: { color: '#080808', fontSize: 36, lineHeight: 44, fontWeight: '700' },
  previewTitle: { flex: 1, color: '#080808', fontSize: 26, lineHeight: 35, fontWeight: '700' },
  empty: { color: '#354D3F', fontSize: 18, marginTop: 9 },
  add: { marginTop: 24, marginLeft: 29, marginRight: 28, height: 52, borderRadius: 26, backgroundColor: '#4EA674',
    alignItems: 'center', justifyContent: 'center' },
  addLabel: { fontSize: 18, lineHeight: 24, color: '#fff', fontWeight: '700' },
  section: { flexDirection: 'row', alignItems: 'center', marginTop: 28, marginBottom: 7, height: 44, marginHorizontal: 29, gap: 12 },
  sectionTitle: { fontSize: 20, lineHeight: 26, color: '#080808', fontWeight: '600' },
  calendar: { flexDirection: 'row', height: 34, width: 138, borderRadius: 17, backgroundColor: '#F5FAF3',
    alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: '0px 4px 6px #A3B19B30' },
  calendarLabel: { fontSize: 16, lineHeight: 22, color: '#080808', fontWeight: '500' },
  card: { height: 176, marginLeft: 28, marginRight: 29, marginBottom: 10, borderRadius: 20,
    backgroundColor: '#fff', boxShadow: '0px 4px 8px #89AB7F24' },
  checkTouch: { position: 'absolute', left: 13, top: 20, width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  check: { width: 38, height: 38, borderRadius: 8, borderWidth: 2, borderColor: '#4EA674',
    alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: '#4EA674' },
  cardText: { position: 'absolute', top: 30, left: 76, right: 82, gap: 7 },
  cardTitle: { fontSize: 26, lineHeight: 32, fontWeight: '700', color: '#080808' },
  time: { fontSize: 18, lineHeight: 24, color: '#080808', fontWeight: '500' },
  deleteTouch: { position: 'absolute', right: 13, top: 22, width: 68, height: 46, alignItems: 'center', justifyContent: 'center' },
  delete: { width: 56, height: 33, borderRadius: 17, backgroundColor: '#F1F2F0', justifyContent: 'center', alignItems: 'center' },
  deleteLabel: { color: '#666', fontSize: 14, lineHeight: 18 },
  bell: { position: 'absolute', left: 17, top: 113 },
  toggle: { position: 'absolute', left: 55, top: 106, height: 44, width: 138, padding: 4, borderRadius: 20,
    backgroundColor: '#F1F2F0', flexDirection: 'row' },
  toggleOption: { flex: 1, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  toggleSelected: { backgroundColor: '#C1E6BA' },
  toggleLabel: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: '#666' },
  toggleSelectedLabel: { color: '#003C40' },
  notice: { marginHorizontal: 28, padding: 8, backgroundColor: '#F5FAF3', borderRadius: 8 },
  feedback: { position: 'absolute', bottom: 12, left: 28, right: 29, padding: 8, backgroundColor: '#F5FAF3', borderRadius: 8 },
  note: { fontSize: 14, lineHeight: 18, color: '#305640' },
  retry: { color: '#006954', fontSize: 16, lineHeight: 26 },
  toast: { position: 'absolute', bottom: 98, alignSelf: 'center', width: 212, height: 38,
    borderRadius: 19, backgroundColor: '#4EA674', alignItems: 'center', justifyContent: 'center' },
  toastText: { fontSize: 14, lineHeight: 18, fontWeight: '600', color: '#fff' },
});
