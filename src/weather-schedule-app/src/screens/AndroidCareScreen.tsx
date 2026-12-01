import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ScheduleShell } from '../components/schedule/ScheduleShell';
import { ScheduleText as Text } from '../components/schedule/ScheduleText';
import { ScheduleAsset } from '../components/schedule/ScheduleAsset';
import { android, photoSource, type NativeStatus, type ProofPhoto } from '../features/android/bridge';
import { emptyRecords, loadPrimaryGuardian, loadRecords, savePrimaryGuardian, updateRecords, type Guardian, type Proof } from '../features/android/careStorage';
import { demoReply } from '../features/avatar/characterBrain';
import { getCharacter } from '../features/avatar/characterConfig';
import { recognizeKorean, speakKorean } from '../features/avatar/voiceIO';
import { dateKeyAt, formatDate, formatTime, type Schedule } from '../features/schedules/model';
import type { BottomTabId } from '../navigation/bottomTabs';
import { privacyLink, useAccount } from '../features/account/Account';
import { cloudOrigin, newId, supabase } from '../features/account/client';
import { AvatarSettings, DisplaySettings, MemorySettingsPage, FamilySettings, InquirySettings, ProfileSettings, SettingsMenu, type MenuItem } from '../features/settings/SettingsScreens';
import { loginLabel } from '../features/settings/settingsFlow';
import { memoryConsentLink, memoryMenuDetail } from '../features/settings/memoryConsent';
import type { Conversations } from '../features/account/conversations';
import { testScheduleId } from '../features/account/legacyData';

export type CarePage = 'settings' | 'guardians' | 'proof' | 'records' | 'voice' | 'upcoming' | 'account' | 'avatar' | 'display' | 'memory' | 'inquiry';
const titles: Record<CarePage, string> = {
  settings: '설정', guardians: '가족정보', proof: '인증하기', records: '사진 인증 기록', voice: '캐릭터', upcoming: '예정된 일정', account: '회원정보',
  avatar: '캐릭터', display: '보기·듣기', memory: '대화 기억', inquiry: '문의사항',
};
const alarmTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit',
});
const testTitle = '시험 사진 인증';

function Button({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} disabled={disabled}
    style={[styles.button, disabled && styles.disabled]}><Text style={styles.buttonText}>{title}</Text></Pressable>;
}
function Field({ title, value, onChange, phone = false, maxLength }: { title: string; value: string; onChange: (value: string) => void; phone?: boolean; maxLength?: number }) {
  return <TextInput accessibilityLabel={title} placeholder={title} placeholderTextColor="#687A73" style={styles.input}
    value={value} onChangeText={onChange} keyboardType={phone ? 'phone-pad' : 'default'} maxLength={maxLength}/>;
}
function Panel({ children }: { children: ReactNode }) { return <View style={styles.panel}>{children}</View>; }

export function AndroidCareScreen({ page, status, onStatus, navigate, back, open, schedule, date, onComplete, onEdit, onDone, fromAlarm }: {
  page: CarePage; status?: NativeStatus; onStatus: (status: NativeStatus) => void;
  navigate: (tab: BottomTabId) => void; back: () => void; open: (screen: CarePage) => void;
  schedule?: Schedule; date?: string; onComplete: () => Promise<void>; onEdit: (schedule: Schedule) => void;
  onDone: () => Promise<void>; fromAlarm: boolean;
}) {
  const bridge = android;
  const account = useAccount();
  const accountId = account?.id;
  const accountCare = account?.care;
  const conversations = account?.conversations;
  const character = account?.profile.character ?? 'char1';
  const [records, setRecords] = useState(emptyRecords);
  const [guardiansKnown, setGuardiansKnown] = useState(false);
  const [primary, setPrimary] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [editing, setEditing] = useState<Guardian>();
  // 가족정보 화면: 이름·전화번호 입력 칸을 열었는지
  const [adding, setAdding] = useState(false);
  // 설정 아래쪽 '로그인 방식' 글자
  const [login, setLogin] = useState<string>();
  const [photo, setPhoto] = useState<ProofPhoto>();
  const [proof, setProof] = useState<Proof>();
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState<string>();
  const [transcript, setTranscript] = useState('');
  const [lastUtterance, setLastUtterance] = useState('');
  const [response, setResponse] = useState('');
  const [voicePhase, setVoicePhase] = useState<'listening' | 'speaking'>();
  const voiceJob = useRef<AbortController | undefined>(undefined);
  const cameraOpened = useRef(false);
  const retainedPhoto = useRef<string | undefined>(undefined);
  const proofCompletion = useRef<Promise<void> | undefined>(undefined);
  const [completionFailed, setCompletionFailed] = useState(false);
  const conversation = useRef<{ session: ReturnType<Conversations['open']>; started: boolean } | undefined>(undefined);
  const testPhoto = page === 'proof' && !schedule && status?.debug === true;
  const recipient = records.guardians.find(target => target.id === primary) ??
    (records.guardians.length === 1 ? records.guardians[0] : undefined);
  const body = message ?? (proof?.scheduleId === testScheduleId ? '올잇 사진 인증 테스트입니다.'
    : proof ? `${formatDate(proof.date)}${schedule ? ` ${formatTime(schedule.hour, schedule.minute)}` : ''} ${proof.title} 일정의 사진이에요.` : '');

  async function run(task: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setNotice('');
    try { await task(); }
    catch (error) { setNotice(error instanceof Error ? error.message : '휴대전화 기능을 실행하지 못했어요.'); }
    finally { working.current = false; setBusy(false); }
  }

  useEffect(() => {
    if (page !== 'settings' || !account || !supabase) return;
    let live = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (live) setLogin(loginLabel(data.session?.user.app_metadata.provider, data.session?.user.email));
    }).catch(() => {});
    return () => { live = false; };
  }, [page, accountId]);

  async function capture(selected: 'front' | 'back' = facing) {
    if (!bridge) return;
    const image = await bridge.takePhoto({ accountId, facing: selected });
    if (!image.id || !image.uri) return;
    const previous = photo;
    setPhoto({ id: image.id, uri: image.uri, capturedAt: image.capturedAt });
    if (previous && !proof && retainedPhoto.current !== previous.id) await bridge.removePhoto({ accountId, id: previous.id });
  }

  useEffect(() => {
    if (!['guardians', 'proof', 'records'].includes(page)) return;
    let live = true;
    if (accountCare) void accountCare.cachedRecords().then(value => { if (live) setRecords(value); }).catch(() => {});
    void loadPrimaryGuardian(accountId, cloudOrigin).then(value => { if (live) setPrimary(value); }).catch(() => {});
    void (accountCare ? accountCare.records() : loadRecords()).then(value => {
      if (live) { setRecords(value); setGuardiansKnown(true); }
    })
      .catch(error => { if (live) setNotice(error.message); });
    return () => { live = false; };
  }, [accountCare, accountId, page]);
  useEffect(() => {
    if (page !== 'voice') return;
    const current = conversations && { session: conversations.open(character), started: false };
    conversation.current = current;
    return () => {
      voiceJob.current?.abort();
      conversation.current = undefined;
      if (current?.started) void conversations?.close(current.session).then(() => conversations.flush()).catch(() => {});
    };
  }, [character, conversations, page]);
  useEffect(() => {
    const uri = photo?.uri;
    return () => { if (uri?.startsWith('blob:')) URL.revokeObjectURL(uri); };
  }, [photo?.uri]);
  useEffect(() => {
    if (page === 'proof' && (fromAlarm || testPhoto) && bridge && !cameraOpened.current) {
      cameraOpened.current = true;
      void run(() => capture());
    }
    // Auto-open once per proof screen and leave the shutter available for retry.
  }, [page, fromAlarm, testPhoto]);

  async function saveGuardian() {
    const digits = phone.replace(/[^\d+]/gu, '');
    if (!name.trim() || !/^\+?\d{8,15}$/.test(digits)) throw new Error('이름과 전화번호를 확인해 주세요.');
    if (name.trim().length > 80) throw new Error('보호자 이름을 80자까지 입력해 주세요.');
    const contact = { id: editing?.id ?? (accountCare ? newId() : `${Date.now()}-${Math.random()}`), name: name.trim(), phone: digits };
    const saved = accountCare ? await accountCare.saveGuardian(contact, !!editing) : await updateRecords(current => {
      if (current.guardians.some(item => item.id !== contact.id && item.phone === digits)) throw new Error('이미 등록된 전화번호예요.');
      const guardians = editing ? current.guardians.map(item => item.id === contact.id ? contact : item) : [...current.guardians, contact];
      return { ...current, guardians };
    });
    setRecords(saved);
    setGuardiansKnown(true);
    const first = saved.guardians.length === 1 ? saved.guardians[0] : records.guardians.length === 1 ? records.guardians[0] : undefined;
    if (first && !primary) await setPrimaryGuardian(first.id).catch(() => {});
    setEditing(undefined); setName(''); setPhone(''); setAdding(false);
    setNotice('보호자를 저장했어요.');
  }

  async function selectPhoneContact() {
    const picked = await bridge?.pickContact({ accountId });
    if (picked?.name !== undefined) setName(picked.name);
    if (picked?.phone !== undefined) setPhone(picked.phone);
  }

  async function setPrimaryGuardian(id: string) {
    await savePrimaryGuardian(id, accountId, cloudOrigin);
    setPrimary(id);
  }

  function guardianFields() {
    return <>
      {bridge && <Button title="휴대전화 연락처에서 선택" disabled={busy} onPress={() => void run(selectPhoneContact)}/>}
      <Field title="이름" value={name} onChange={setName} maxLength={80}/>
      <Field title="전화번호" value={phone} onChange={setPhone} phone/>
      <Button title={editing ? '보호자 수정 저장' : '보호자 등록'} disabled={busy} onPress={() => void run(saveGuardian)}/>
    </>;
  }

  async function registerProof() {
    if (!photo || (!schedule && !testPhoto)) return;
    const now = Date.now();
    const day = date ?? dateKeyAt(now);
    const scheduledAt = schedule ? new Date(`${day}T${String(schedule.hour).padStart(2, '0')}:${String(schedule.minute).padStart(2, '0')}:00+09:00`).toISOString() : undefined;
    const record: Proof = { id: photo.id, scheduleId: schedule?.id ?? testScheduleId,
      date: day, title: schedule?.title ?? testTitle, savedAt: photo.capturedAt ?? now, confirmedAt: now, scheduledAt };
    if (accountCare) setRecords(await accountCare.saveProof(record));
    else setRecords(await updateRecords(current => current.proofs.some(item => item.id === record.id)
      ? current : { ...current, proofs: [...current.proofs, record] }));
    if (!accountCare) setGuardiansKnown(true);
    retainedPhoto.current = photo.id;
    if (accountCare) completeProof();
    else { await onComplete(); await onDone(); }
    setProof(record);
    setNotice(accountCare && schedule ? '사진을 기기에 저장했어요. 연결되면 서버에도 저장돼요.' : '사진을 이 기기에 저장했어요.');
  }

  function completeProof() {
    setCompletionFailed(false);
    const complete = async () => {
      await onComplete();
      await onDone();
      void account?.retry().catch(() => {});
    };
    proofCompletion.current = complete();
    void proofCompletion.current.catch(() => {
      proofCompletion.current = undefined;
      setCompletionFailed(true);
      setNotice('사진은 기기에 보관했어요. 일정 완료는 다시 시도해 주세요.');
    });
  }

  function finishPage() {
    void run(async () => {
      if (page === 'proof' && photo && !proof && retainedPhoto.current !== photo.id) await bridge?.removePhoto({ accountId, id: photo.id });
      if (page === 'voice') await bridge?.stopVoice();
      if (page === 'proof') {
        if (completionFailed) { completeProof(); return; }
        if (proofCompletion.current) await proofCompletion.current;
        else await onDone();
      }
      back();
    });
  }

  function runVoice(task: (signal: AbortSignal) => Promise<void>) {
    void run(async () => {
      const job = new AbortController();
      voiceJob.current = job;
      try { await task(job.signal); }
      finally { voiceJob.current = undefined; setVoicePhase(undefined); }
    });
  }

  async function answer(text: string, signal: AbortSignal) {
    if (signal.aborted) return;
    const reply = demoReply(getCharacter(character), text).text;
    setLastUtterance(text);
    setResponse(reply);
    const current = conversation.current;
    if (conversations && current) {
      current.started = true;
      void conversations.record(current.session, newId(), text, reply).then(() => account?.retry())
        .catch(() => { if (!signal.aborted) setNotice('이 대화를 기기에 기록하지 못했어요.'); });
    }
    if (reply && account?.profile.speak !== false) {
      setVoicePhase('speaking');
      await speakKorean(reply, signal);
    }
  }

  // 설정·회원정보·캐릭터·가족정보·문의사항은 피그마 12주차 '설정' 디자인(SettingsScreens.tsx)으로 그린다.
  // 버튼이 하는 일(저장, 보호자, 알람 설정, 로그아웃 등)은 이 파일의 기존 함수를 그대로 쓴다.
  if (page === 'settings') {
    const extra: MenuItem[] = [
      { label: '사진 인증 기록', onPress: () => open('records') },
      // 예전 '말벗' 버튼은 위의 '캐릭터' 메뉴로 합쳤다.
    ];
    if (bridge) {
      extra.push(
        { label: '알림 권한 요청', detail: `알림 ${status?.notifications ? '허용' : '권한 확인 필요'} · 정확한 알람 ${status?.exact ? '허용' : '권한 확인 필요'}`,
          disabled: busy, onPress: () => void run(async () => { onStatus(await bridge.requestNotifications()); }) },
        { label: '알림 채널 설정', disabled: busy, onPress: () => void run(() => bridge.openSettings({ kind: 'notifications' })) },
        { label: '알람 및 리마인더 설정', detail: `전체 화면 ${status?.fullScreen ? '허용' : '알림으로 열기'} · 예약 ${status?.scheduled ?? 0}개`,
          disabled: busy, onPress: () => void run(() => bridge.openSettings({ kind: 'exact' })) },
      );
      if (!status?.fullScreen) extra.push({ label: '전체 화면 알람 설정', disabled: busy, onPress: () => void run(() => bridge.openSettings({ kind: 'fullScreen' })) });
      if (status?.debug) extra.push(
        { label: '시험 알람 예약', disabled: busy, onPress: () => void run(async () => {
          onStatus(await bridge.testAlarm({ cancel: false }));
          setNotice('30초 후 사전 알림이 오고 1분 후 알람이 울려요. 사진으로 인증하기를 눌러 계속 시험할 수 있어요.');
        }) },
        { label: '시험 알람 취소', disabled: busy, onPress: () => void run(async () => { onStatus(await bridge.testAlarm({ cancel: true })); }) },
        { label: '시험 카메라 열기', disabled: busy, onPress: () => open('proof') },
      );
    }
    const info = status?.nextAlarmAt ? `다음 알람 ${alarmTime.format(status.nextAlarmAt)}`
      : bridge ? '' : '휴대전화 알람과 카메라는 Android용 올잇에서 사용할 수 있어요.';
    return <SettingsMenu onBack={finishPage} busy={busy} notice={notice || info} extra={extra}
      open={target => { if (!account && (target === 'account' || target === 'avatar' || target === 'memory')) setNotice('로그인하면 회원정보, 캐릭터, 대화 기억을 바꿀 수 있어요.'); else open(target); }}
      loginLabel={login} onLogout={account ? () => void run(account.signOut) : undefined}
      memoryDetail={memoryConsentLink ? undefined : memoryMenuDetail('unavailable')}/>;
  }
  if (page === 'account' && account) return <ProfileSettings onBack={finishPage} run={run} busy={busy} notice={notice} setNotice={setNotice}/>;
  if (page === 'avatar' && account) return <AvatarSettings onBack={finishPage} run={run} busy={busy} notice={notice} setNotice={setNotice}/>;
  if (page === 'display') return <DisplaySettings onBack={finishPage}/>;
  if (page === 'memory' && account) return <MemorySettingsPage onBack={finishPage}/>;
  if (page === 'inquiry') return <InquirySettings onBack={finishPage}/>;
  if (page === 'guardians') return <FamilySettings onBack={finishPage} busy={busy} notice={notice} contacts={records.guardians} primary={primary}
    canPick={!!bridge} onPick={() => void run(async () => { setEditing(undefined); setName(''); setPhone(''); setAdding(true); await selectPhoneContact(); })}
    form={adding || editing ? <>
      {guardianFields()}
      <Button title="닫기" disabled={busy} onPress={() => { setEditing(undefined); setName(''); setPhone(''); setAdding(false); }}/>
    </> : undefined}
    onAdd={() => { setEditing(undefined); setName(''); setPhone(''); setAdding(true); }}
    onEdit={contact => { setEditing(contact); setName(contact.name); setPhone(contact.phone); setAdding(true); }}
    onMakePrimary={contact => void run(() => setPrimaryGuardian(contact.id))}/>;

  return <ScheduleShell onNavigate={tab => { if (!busy && (page !== 'proof' || proof)) navigate(tab); }} form>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기" disabled={busy} onPress={finishPage} style={styles.back}><ScheduleAsset name="back"/></Pressable>
        <Text accessibilityRole="header" style={styles.title}>{titles[page]}</Text>
      </View>
      {notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
      {page === 'upcoming' && <Panel>
        <Text style={styles.heading}>{schedule?.title ?? '올잇 시험 알림'}</Text>
        {schedule && date && <Text style={styles.text}>{formatDate(date)} · {formatTime(schedule.hour, schedule.minute)}</Text>}
        {schedule && <Button title="일정 수정" onPress={() => onEdit(schedule)}/>}
      </Panel>}
      {page === 'proof' && !proof && <Panel>
        <Text style={styles.heading}>{schedule?.title ?? testTitle}</Text>
        {!!photo && <Image accessibilityLabel="촬영한 사진 미리보기" source={{ uri: photoSource(photo.uri) }} style={styles.preview}/>}
        <Button title={facing === 'back' ? '전면 카메라로 전환' : '후면 카메라로 전환'} disabled={busy} onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}/>
        <Button title={photo ? '재촬영' : '사진 촬영'} disabled={busy || !bridge} onPress={() => void run(() => capture())}/>
        {(schedule || testPhoto) && <Button title="등록하기" disabled={busy || !photo} onPress={() => void run(registerProof)}/>}
        <Button title="촬영 취소" disabled={busy} onPress={finishPage}/>
      </Panel>}
      {page === 'records' && <>
        {!records.proofs.length && <Text style={styles.text}>등록된 사진 인증이 없어요.</Text>}
        {records.proofs.map(record => <Panel key={record.id}>
          <Text style={styles.heading}>{record.title}</Text><Text style={styles.text}>{formatDate(record.date)}</Text>
          {accountCare && record.scheduleId !== testScheduleId && <Text style={styles.text}>{record.uploadedAt ? '서버 저장 완료' : '업로드 대기'}</Text>}
          <Button title={`${record.title} 사진 보기`} disabled={(!bridge && !accountCare) || busy} onPress={() => void run(async () => {
            const image = accountCare ? await accountCare.photo(record.id) : await bridge?.photo({ accountId, id: record.id });
            if (image) {
              setPhoto(image); setProof(record); setMessage(undefined); setSharing(false);
            }
          })}/>
        </Panel>)}
        {accountCare?.hasMore && <Button title="사진 더 보기" disabled={busy} onPress={() => void run(async () => { setRecords(await accountCare.records(true)); })}/>}
      </>}
      {proof && photo && (page === 'records' || page === 'proof') && <Panel>
        <Text style={styles.heading}>{page === 'proof' ? '인증 완료!' : proof.title}</Text>
        {completionFailed && <Button title="일정 완료 다시 시도" disabled={busy} onPress={completeProof}/>}
        <Image accessibilityLabel="저장된 인증 사진" source={{ uri: photoSource(photo.uri) }} style={styles.preview}/>
        {bridge && !recipient && (records.guardians.length
          ? <><Text style={styles.text}>사진을 보낼 보호자를 선택해 주세요.</Text>
            {records.guardians.map(target => <Button key={target.id} title={`${target.name}님을 기본 보호자로 지정`} disabled={busy}
              onPress={() => void run(() => setPrimaryGuardian(target.id))}/>)}</>
          : guardiansKnown ? <><Text style={styles.text}>사진을 보낼 보호자를 등록해 주세요.</Text>{guardianFields()}</>
            : <Button title="보호자 연락처 불러오기" disabled={busy} onPress={() => void run(async () => {
              setRecords(await (accountCare ? accountCare.records() : loadRecords()));
              setGuardiansKnown(true);
            })}/>)}
        {recipient && bridge && <>
          <Text style={styles.text}>받는 사람 {recipient.name} · {recipient.phone}</Text>
          {status?.chooseSmsRecipient && <Text style={styles.text}>메시지 앱에서 이 번호를 선택해 주세요.</Text>}
          <Field title="메시지 본문" value={body} onChange={setMessage} maxLength={1000}/>
          <Button title="보호자에게 MMS 작성" disabled={busy} onPress={() => void run(async () => {
            const at = Date.now();
            let result: { opened: boolean };
            try { result = await bridge.compose({ accountId, id: proof.id, phone: recipient.phone, body }); }
            catch (error) {
              void accountCare?.noteDraft(proof, recipient, false, at).then(() => account?.retry()).catch(() => {});
              throw error;
            }
            void accountCare?.noteDraft(proof, recipient, result.opened, at).then(() => account?.retry()).catch(() => {});
            setSharing(!result.opened);
            setNotice(result.opened ? '받는 사람과 사진을 메시지 앱에서 확인해 주세요.' : '사진을 첨부할 메시지 앱을 열 수 없어요. 시스템 공유를 이용할 수 있어요.');
          })}/>
          {sharing && <Button title="시스템 공유로 사진 보내기" disabled={busy} onPress={() => void run(() => bridge.share({ accountId, id: proof.id, body }))}/>}
        </>}
      </Panel>}
      {page === 'voice' && <Panel>
        <Text style={styles.heading}>{getCharacter(character).name}에게 말 걸기</Text>
        {!!lastUtterance && <Text style={styles.text}>나 · {lastUtterance}</Text>}
        {!!response && <Text accessibilityLiveRegion="polite" style={styles.text}>{getCharacter(character).name} · {response}</Text>}
        {voicePhase === 'listening' && <Text accessibilityLiveRegion="polite" style={styles.text}>듣고 있어요.</Text>}
        <Button title={lastUtterance ? '계속 말하기' : '음성 인식 시작'} disabled={busy} onPress={() => runVoice(async signal => {
          setVoicePhase('listening');
          const text = await recognizeKorean(signal);
          if (signal.aborted) return;
          if (text) await answer(text.slice(0, 4096), signal);
          else setNotice('인식된 말이 없어요. 다시 말하거나 글로 입력해 주세요.');
        })}/>
        {voicePhase && (voicePhase === 'speaking' || !bridge) && <Button
          title={voicePhase === 'speaking' ? '재생 중지' : '듣기 중지'} onPress={() => voiceJob.current?.abort()}/>}
        <Field title="글로 입력" value={transcript} onChange={setTranscript} maxLength={4096}/>
        <Button title="글로 보내기" disabled={busy || !transcript.trim()} onPress={() => runVoice(async signal => {
          setTranscript('');
          await answer(transcript.trim(), signal);
        })}/>
      </Panel>}
    </ScrollView>
  </ScheduleShell>;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 28, paddingTop: 47, paddingBottom: 112, gap: 12 },
  header: { height: 48, justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  back: { position: 'absolute', left: 0, width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFFCC', justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 28, lineHeight: 38, fontWeight: '700', color: '#003C40' },
  heading: { fontSize: 21, fontWeight: '600', color: '#003C40' },
  text: { fontSize: 17, lineHeight: 26, color: '#003C40' },
  notice: { fontSize: 16, lineHeight: 24, color: '#165A49' },
  panel: { backgroundColor: '#FFFFFFDD', borderRadius: 14, padding: 16, gap: 9 },
  button: { backgroundColor: '#4EA674', borderRadius: 12, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13, paddingVertical: 8 },
  buttonText: { color: 'white', fontSize: 17, fontWeight: '600' }, disabled: { opacity: 0.45 },
  input: { backgroundColor: 'white', borderWidth: 1, borderColor: '#A4C6B3', padding: 12, borderRadius: 10, minHeight: 48, color: '#003C40', fontSize: 17 },
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12, resizeMode: 'contain', backgroundColor: '#EDF5EE' },
});
