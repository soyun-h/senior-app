/*
 * 설정 화면 (피그마 12주차 '설정' 묶음: 설정 · 회원정보 · 가족정보 + 캐릭터 · 보기·듣기 · 문의사항).
 * 화면 모양만 이 파일에서 그리고, 저장·보호자·로그아웃 같은 기능은 기존 코드(Account.tsx, AndroidCareScreen.tsx)를 그대로 부른다.
 * 피그마에 없는 기존 기능(사진 인증 기록, 캐릭터, 알람 설정, 동기화, 개인정보 처리방침, 회원 탈퇴 등)도 지우지 않고 같은 모양으로 이어 붙였다.
 */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useFonts } from 'expo-font';
import { useAudioPlayer } from 'expo-audio';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ScheduleText as Text } from '../../components/schedule/ScheduleText';
import { ScheduleAsset } from '../../components/schedule/ScheduleAsset';
import { CHARACTER_IMAGES } from '../avatar/characterAssets';
import { characterVoices } from '../avatar/characterVoices';
import { getCharacter } from '../avatar/characterConfig';
import type { CharacterId } from '../avatar/characterTypes';
import { privacyLink, useAccount } from '../account/Account';
import { birthDateFields, parseBirthDate, type BirthDateFields } from '../account/birthDate';
import { clampBirthDay, dayValues, MONTH_VALUES, yearValues } from './settingsFlow';
import { scaled, TEXT_SIZES, VOICE_SPEEDS, VOICE_VOLUMES, voiceRate, voiceVolume, type Preferences } from './preferences';
import { savePreferences, usePreferences } from './usePreferences';

export const SUPPORT_EMAIL = 'aitkdydwk2026@gmail.com';
const GREEN = '#4EA674';
const CHARACTERS: CharacterId[] = ['char1', 'char2', 'char3', 'char4', 'char5'];

/* ---------- 공통 틀 ---------- */

/** 연두색이 위에서 흰색으로 내려가는 배경 + 동그란 뒤로가기 + 큰 제목 (피그마 '설정' 상단) */
export function SettingsFrame({ title, onBack, children, footer, busy }: {
  title: string; onBack(): void; children: ReactNode; footer?: ReactNode; busy?: boolean;
}) {
  const insets = useSafeAreaInsets();
  // 일정 화면(ScheduleShell)과 같은 Pretendard 파일을 같은 이름으로 불러온다.
  useFonts({
    'SchedulePretendard-Regular': require('../../../assets/fonts/pretendard/Pretendard-Regular.otf'),
    'SchedulePretendard-Medium': require('../../../assets/fonts/pretendard/Pretendard-Medium.otf'),
    'SchedulePretendard-SemiBold': require('../../../assets/fonts/pretendard/Pretendard-SemiBold.otf'),
    'SchedulePretendard-Bold': require('../../../assets/fonts/pretendard/Pretendard-Bold.otf'),
  });
  return <View style={[s.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100" pointerEvents="none">
      <Defs>
        <LinearGradient id="settingsTop" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.023" stopColor="#C1E6BA"/>
          <Stop offset="0.194" stopColor="#FFFFFF"/>
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill="url(#settingsTop)"/>
    </Svg>
    <View style={s.column}>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기" disabled={busy} onPress={onBack} hitSlop={8} style={s.back}>
          <Svg width={47} height={47} viewBox="4 0 47 47">
            <Circle cx="27.5" cy="23.5" r="23.5" fill="#FFFFFF" fillOpacity={0.7}/>
            <Path fill="#757575" d="M30.9602 15.8673C31.5255 15.329 31.5243 14.4269 30.9574 13.8902C30.4305 13.3913 29.6051 13.3927 29.0798 13.8933L20.5199 22.0515C19.6927 22.8398 19.693 24.1598 20.5206 24.9477L29.0908 33.1074C29.6158 33.6073 30.4407 33.6073 30.9658 33.1074C31.5286 32.5716 31.5286 31.6739 30.9658 31.1381L22.9434 23.5L30.9602 15.8673Z"/>
          </Svg>
        </Pressable>
        <Text accessibilityRole="header" style={s.title}>{title}</Text>
      </View>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.column, s.body]}>{children}</ScrollView>
    {footer && <View style={[s.column, s.footer]}>{footer}</View>}
  </View>;
}

/** 초록 그라데이션 '완료' 버튼 (303×52) */
export function DoneButton({ title = '완료', onPress, disabled }: { title?: string; onPress(): void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.done, disabled && { opacity: 0.45 }, pressed && { opacity: 0.85 }]}>
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 303 52">
      <Defs>
        <LinearGradient id="doneFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.385" stopColor="#4EA674"/>
          <Stop offset="1.375" stopColor="#8ED97F"/>
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="303" height="52" rx="26" fill="url(#doneFill)"/>
    </Svg>
    <Text style={s.doneText}>{title}</Text>
  </Pressable>;
}

function Chevron() {
  return <Svg width={8} height={13} viewBox="0 0 8 13">
    <Path fill={GREEN} d="M0.26502 1.45467C-0.0849504 1.12146 -0.0841641 0.562983 0.266742 0.230762C0.592936 -0.0780613 1.10388 -0.0772139 1.42905 0.23269L6.72808 5.28299C7.24015 5.77102 7.23994 6.58814 6.72763 7.07591L1.42228 12.1271C1.09725 12.4366 0.586585 12.4366 0.261556 12.1271C-0.0868359 11.7954 -0.0868363 11.2397 0.261555 10.908L5.22777 6.17969L0.26502 1.45467Z"/>
  </Svg>;
}

/** 설정 목록 한 줄: 글자 + 오른쪽 화살표, 아래 구분선 */
export function MenuRow({ label, detail, onPress, disabled, danger }: { label: string; detail?: string; onPress(): void; disabled?: boolean; danger?: boolean }) {
  const prefs = usePreferences();
  return <Pressable accessibilityRole="button" accessibilityLabel={detail ? `${label}, ${detail}` : label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.row, pressed && { backgroundColor: '#F4FAF3' }, disabled && { opacity: 0.45 }]}>
    <View style={{ flex: 1 }}>
      <Text style={[s.rowText, { fontSize: scaled(16, prefs), lineHeight: scaled(20, prefs) }, danger && { color: '#C2410C' }]}>{label}</Text>
      {!!detail && <Text style={[s.rowDetail, { fontSize: scaled(14, prefs), lineHeight: scaled(18, prefs) }]}>{detail}</Text>}
    </View>
    <Chevron/>
  </Pressable>;
}

export function SectionLabel({ children }: { children: string }) {
  return <Text style={s.section}>{children}</Text>;
}

export function Notice({ text }: { text: string }) {
  const prefs = usePreferences();
  return text ? <Text accessibilityRole="alert" style={[s.notice, { fontSize: scaled(15, prefs), lineHeight: scaled(22, prefs) }]}>{text}</Text> : null;
}

/* ---------- 설정 첫 화면 ---------- */

export interface MenuItem { label: string; detail?: string; onPress(): void; disabled?: boolean }

export function SettingsMenu({ onBack, open, extra, notice, busy, loginLabel, onLogout }: {
  onBack(): void; open(page: 'account' | 'avatar' | 'display' | 'guardians' | 'inquiry'): void;
  /** 피그마에 없는 기존 기능(사진 인증 기록, 캐릭터, 알람 설정 등) */
  extra: MenuItem[]; notice: string; busy: boolean;
  /** 예: '카카오 로그인'. 로그인하지 않은 체험 모드면 undefined */
  loginLabel?: string; onLogout?: () => void;
}) {
  return <SettingsFrame title="설정" onBack={onBack} busy={busy} footer={<View style={{ alignItems: 'center', gap: 14 }}>
    <Text style={s.login}>{loginLabel ?? '로그인하지 않은 체험 모드'}</Text>
    {onLogout && <Pressable accessibilityRole="button" accessibilityLabel="로그아웃" disabled={busy} onPress={onLogout} hitSlop={10}>
      <Text style={s.logout}>로그아웃</Text>
    </Pressable>}
  </View>}>
    <Notice text={notice}/>
    <MenuRow label="회원정보" onPress={() => open('account')}/>
    <MenuRow label="캐릭터" onPress={() => open('avatar')}/>
    <MenuRow label="보기·듣기" onPress={() => open('display')}/>
    <MenuRow label="가족정보" onPress={() => open('guardians')}/>
    <MenuRow label="문의사항" onPress={() => open('inquiry')}/>
    {extra.length > 0 && <SectionLabel>그 밖의 기능</SectionLabel>}
    {extra.map(item => <MenuRow key={item.label} {...item}/>)}
  </SettingsFrame>;
}

/* ---------- 연·월·일 휠 (피그마 '회원정보' 날짜 고르기) ---------- */

const WHEEL_ROW = 50;
function Wheel({ label, values, value, fallback, onChange }: { label: string; values: string[]; value: string; fallback: string; onChange(value: string): void }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = Math.max(0, values.indexOf(value || fallback));
  const [index, setIndex] = useState(start);
  useEffect(() => () => clearTimeout(settle.current), []);
  // 처음 열 때 값이 비어 있으면 기본값(예: 1955년)을 고른 것으로 한다.
  useEffect(() => { if (!value) onChange(values[start]); }, []);
  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = Math.max(0, Math.min(values.length - 1, Math.round(event.nativeEvent.contentOffset.y / WHEEL_ROW)));
    if (next !== index) { setIndex(next); onChange(values[next]); }
    if (Platform.OS !== 'web') return;
    clearTimeout(settle.current);
    settle.current = setTimeout(() => scroll.current?.scrollTo({ y: next * WHEEL_ROW, animated: true }), 140);
  }
  return <View style={s.wheel}>
    <View pointerEvents="none" style={s.wheelSelection}/>
    <ScrollView ref={scroll} showsVerticalScrollIndicator={false} snapToInterval={WHEEL_ROW} decelerationRate="fast" scrollEventThrottle={16}
      accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: values[index] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => {
        const next = Math.max(0, Math.min(values.length - 1, index + (event.nativeEvent.actionName === 'increment' ? 1 : -1)));
        setIndex(next); onChange(values[next]); scroll.current?.scrollTo({ y: next * WHEEL_ROW, animated: false });
      }}
      onLayout={() => scroll.current?.scrollTo({ y: start * WHEEL_ROW, animated: false })}
      onScroll={onScroll} contentContainerStyle={{ paddingVertical: WHEEL_ROW * 2 }}>
      {values.map((item, i) => {
        const distance = Math.abs(i - index);
        return <Pressable key={item} onPress={() => { setIndex(i); onChange(item); scroll.current?.scrollTo({ y: i * WHEEL_ROW, animated: true }); }}
          style={{ height: WHEEL_ROW, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={[s.wheelText, distance === 0 ? s.wheelCurrent : distance === 1 ? s.wheelNear : s.wheelFar]}>{item}</Text>
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}

function Select({ label, placeholder, value, active, onPress }: { label: string; placeholder: string; value: string; active: boolean; onPress(): void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${value || '선택 안 함'}`} onPress={onPress} style={[s.select, active && s.selectActive]}>
    <Text style={s.selectText}>{value ? (label === '태어난 해' ? value : value.padStart(2, '0')) : placeholder}</Text>
    <Svg width={14} height={8} viewBox="0 0 14 8"><Path fill={active ? GREEN : '#797979'} d="M1.18 0L0 1.18667L6.6 7.78L13.2 1.18L12.02 0L6.6 5.42L1.18 0Z"/></Svg>
  </Pressable>;
}

/* ---------- 회원정보 ---------- */

export function ProfileSettings({ onBack, run, busy, notice, setNotice }: {
  onBack(): void; run(task: () => Promise<void>): Promise<void>; busy: boolean; notice: string; setNotice(value: string): void;
}) {
  const account = useAccount()!;
  const [name, setName] = useState(account.profile.displayName);
  const [title, setTitle] = useState(account.profile.preferredTitle);
  const [birth, setBirth] = useState<BirthDateFields>(() => birthDateFields(account.profile.birthDate));
  const [open, setOpen] = useState<keyof BirthDateFields>();
  const [confirm, setConfirm] = useState<'import' | 'delete'>();
  useEffect(() => {
    setName(account.profile.displayName); setTitle(account.profile.preferredTitle); setBirth(birthDateFields(account.profile.birthDate));
  }, [account.profile]);

  function save() {
    const result = parseBirthDate(birth);
    setNotice(result.error ?? '');
    if (result.value === undefined) return;
    const birthDate = result.value;
    void run(async () => {
      await account.saveProfile({ ...account.profile, displayName: name.trim(), preferredTitle: title.trim(), birthDate });
      setOpen(undefined);
      setNotice('회원정보를 저장했어요.');
    });
  }
  const pick = (field: keyof BirthDateFields) => (value: string) => setBirth(current => clampBirthDay({ ...current, [field]: value }));
  return <SettingsFrame title="회원정보" onBack={onBack} busy={busy} footer={<DoneButton onPress={save} disabled={busy}/>}>
    <Notice text={notice}/>
    <Text style={s.label}>이름</Text>
    <TextInput accessibilityLabel="이름" placeholder="예 : 허소윤" placeholderTextColor="#878787" value={name} onChangeText={setName} maxLength={80} style={s.input}/>
    <Text style={s.label}>부를 이름</Text>
    <TextInput accessibilityLabel="부를 이름" placeholder="예 : 할머니" placeholderTextColor="#878787" value={title} onChangeText={setTitle} maxLength={50} style={s.input}/>
    <Text style={s.label}>생년월일</Text>
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Select label="태어난 해" placeholder="년도" value={birth.year} active={open === 'year'} onPress={() => setOpen(open === 'year' ? undefined : 'year')}/>
      <Select label="태어난 달" placeholder="월" value={birth.month} active={open === 'month'} onPress={() => setOpen(open === 'month' ? undefined : 'month')}/>
      <Select label="태어난 날" placeholder="일" value={birth.day} active={open === 'day'} onPress={() => setOpen(open === 'day' ? undefined : 'day')}/>
    </View>
    {open === 'year' && <Wheel key="year" label="태어난 해" values={yearValues()} value={birth.year} fallback="1955" onChange={pick('year')}/>}
    {open === 'month' && <Wheel key="month" label="태어난 달" values={MONTH_VALUES} value={birth.month} fallback="1" onChange={pick('month')}/>}
    {open === 'day' && <Wheel key={`day-${birth.year}-${birth.month}`} label="태어난 날" values={dayValues(birth.year, birth.month)} value={birth.day} fallback="1" onChange={pick('day')}/>}
    {(birth.year || birth.month || birth.day) && <Pressable accessibilityRole="button" onPress={() => { setBirth({ year: '', month: '', day: '' }); setOpen(undefined); }} style={{ alignSelf: 'flex-end' }}>
      <Text style={s.small}>생년월일 지우기</Text>
    </Pressable>}

    {/* 피그마에 없는 기존 계정 기능 */}
    <SectionLabel>계정 관리</SectionLabel>
    {!!account.pending && <Text style={s.small}>동기화를 기다리는 기록 {account.pending}개</Text>}
    <MenuRow label="동기화 다시 시도" disabled={busy} onPress={() => void run(async () => { await account.schedules.list(); await account.retry(); })}/>
    {account.hasLegacy && <MenuRow label="이 기기의 기존 자료 가져오기" disabled={busy} onPress={() => setConfirm('import')}/>}
    {confirm === 'import' && <View style={s.card}>
      <Text style={s.cardText}>이 기기의 본인 일정, 보호자와 인증 사진을 현재 계정에 복사할까요? 기기 원본은 보존돼요.</Text>
      <DoneButton title="현재 계정으로 가져오기" disabled={busy} onPress={() => void run(async () => { setNotice(await account.legacy()); setConfirm(undefined); })}/>
      <Pressable accessibilityRole="button" onPress={() => setConfirm(undefined)}><Text style={s.cancel}>취소</Text></Pressable>
    </View>}
    <MenuRow label="개인정보 처리방침" onPress={privacyLink}/>
    <MenuRow label="회원 탈퇴" danger disabled={busy} onPress={() => setConfirm('delete')}/>
    {confirm === 'delete' && <View style={s.card}>
      <Text style={s.cardText}>계정, 프로필, 보호자, 일정, 대화와 올잇에 저장된 사진이 삭제돼요. 삭제한 기록은 복구할 수 없어요. 이미 보낸 사진은 수신자의 메시지 앱에 남을 수 있어요.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="계정과 데이터 최종 삭제" disabled={busy} onPress={() => void run(account.remove)} style={s.dangerButton}>
        <Text style={s.dangerText}>계정과 데이터 최종 삭제</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => setConfirm(undefined)}><Text style={s.cancel}>취소</Text></Pressable>
    </View>}
  </SettingsFrame>;
}

/* ---------- 캐릭터 ---------- */

export function AvatarSettings({ onBack, run, busy, notice, setNotice }: {
  onBack(): void; run(task: () => Promise<void>): Promise<void>; busy: boolean; notice: string; setNotice(value: string): void;
}) {
  const account = useAccount()!;
  const [character, setCharacter] = useState<CharacterId>(account.profile.character);
  const [speak, setSpeak] = useState(account.profile.speak);
  useEffect(() => { setCharacter(account.profile.character); setSpeak(account.profile.speak); }, [account.profile]);
  const save = () => void run(async () => {
    await account.saveProfile({ ...account.profile, character, speak });
    setNotice(`${getCharacter(character).name}(으)로 저장했어요.`);
  });
  return <SettingsFrame title="캐릭터" onBack={onBack} busy={busy} footer={<DoneButton onPress={save} disabled={busy}/>}>
    <Notice text={notice}/>
    <Text style={s.label}>함께할 캐릭터</Text>
    <View style={s.grid}>
      {CHARACTERS.map(id => {
        const def = getCharacter(id);
        const selected = id === character;
        return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={`${def.name}, ${def.tagline}`}
          onPress={() => setCharacter(id)} style={[s.friend, selected && s.friendSelected]}>
          <Image source={CHARACTER_IMAGES[id].profile!} style={s.friendPhoto} resizeMode="contain" accessible={false}/>
          <Text style={s.friendName}>{def.name}</Text>
          <Text style={s.friendTag}>{def.tagline}</Text>
        </Pressable>;
      })}
    </View>
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: speak }} accessibilityLabel="캐릭터 대답 소리로 듣기"
      onPress={() => setSpeak(!speak)} style={s.toggleRow}>
      <Text style={s.rowText}>캐릭터 대답 소리로 듣기</Text>
      <ScheduleAsset name={speak ? 'toggle-on' : 'toggle-off'} width={48} height={24}/>
    </Pressable>
  </SettingsFrame>;
}

/* ---------- 보기·듣기 (글자 크기 · 캐릭터 목소리) ---------- */

function Choice({ label, selected, onPress, children }: { label: string; selected: boolean; onPress(): void; children?: ReactNode }) {
  return <Pressable accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [s.choice, selected && s.choiceSelected, pressed && { opacity: 0.85 }]}>
    {children}
    <Text style={[s.choiceText, selected && s.choiceTextSelected]}>{label}</Text>
  </Pressable>;
}

/** 이 휴대폰에만 저장한다. 로그인하지 않아도 쓸 수 있다. */
export function DisplaySettings({ onBack }: { onBack(): void }) {
  const saved = usePreferences();
  const [draft, setDraft] = useState<Preferences>(saved);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setDraft(saved); }, [saved]);
  const character = getCharacter(useAccount()?.profile.character);
  const player = useAudioPlayer(characterVoices[character.id].greeting);
  const update = (patch: Partial<Preferences>) => { setNotice(''); setDraft({ ...draft, ...patch }); };
  const listen = () => {
    try {
      player.volume = voiceVolume(draft);
      player.setPlaybackRate(voiceRate(draft));
      void player.seekTo(0).then(() => player.play()).catch(() => setNotice('목소리를 재생하지 못했어요.'));
    } catch { setNotice('목소리를 재생하지 못했어요.'); }
  };
  const save = async () => {
    setBusy(true);
    try {
      await savePreferences(draft);
      setNotice('저장했어요. 홈 화면 대사와 캐릭터 목소리에 바로 적용돼요.');
    } catch { setNotice('저장하지 못했어요. 다시 눌러 주세요.'); }
    finally { setBusy(false); }
  };
  return <SettingsFrame title="보기·듣기" onBack={onBack} busy={busy} footer={<DoneButton onPress={() => void save()} disabled={busy}/>}>
    <Notice text={notice}/>
    <Text style={s.label}>글자 크기</Text>
    <View accessibilityRole="radiogroup" style={s.choices}>
      {TEXT_SIZES.map(size => <Choice key={size.value} label={size.label} selected={draft.textSize === size.value} onPress={() => update({ textSize: size.value })}>
        <Text style={[s.choiceSample, { fontSize: Math.round(22 * size.scale), lineHeight: Math.round(30 * size.scale) }]}>가</Text>
      </Choice>)}
    </View>
    <View style={s.card}>
      <Text style={s.previewLabel}>미리 보기</Text>
      <Text style={[s.cardText, { fontSize: scaled(17, draft), lineHeight: scaled(25, draft) }]}>오늘 오후 2시에 약 드실 시간이에요. 잊지 마세요!</Text>
    </View>
    <Text style={s.label}>캐릭터 목소리 빠르기</Text>
    <View accessibilityRole="radiogroup" style={s.choices}>
      {VOICE_SPEEDS.map(speed => <Choice key={speed.value} label={speed.label} selected={draft.voiceSpeed === speed.value} onPress={() => update({ voiceSpeed: speed.value })}/>)}
    </View>
    <Text style={s.label}>캐릭터 목소리 크기</Text>
    <View accessibilityRole="radiogroup" style={s.choices}>
      {VOICE_VOLUMES.map(volume => <Choice key={volume.value} label={volume.label} selected={draft.voiceVolume === volume.value} onPress={() => update({ voiceVolume: volume.value })}/>)}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`${character.name} 목소리 들어 보기`} onPress={listen}
      style={({ pressed }) => [s.listen, pressed && { opacity: 0.85 }]}>
      <Text style={s.listenText}>{`${character.name} 목소리 들어 보기`}</Text>
    </Pressable>
    <Text style={s.hint}>휴대폰 전체 소리는 옆의 음량 버튼으로 조절해요.</Text>
  </SettingsFrame>;
}

/* ---------- 가족정보 ---------- */

export interface Contact { id: string; name: string; phone: string }

function PlusCircle() {
  return <Svg width={25} height={25} viewBox="0 0 25 25">
    <Circle cx="12.5" cy="12.5" r="11.6" stroke={GREEN} strokeWidth={1.8} fill="none"/>
    <Path d="M12.5 7.5V17.5" stroke={GREEN} strokeWidth={1.8} strokeLinecap="round"/>
    <Path d="M7.5 12.5L17.5 12.5" stroke={GREEN} strokeWidth={1.8} strokeLinecap="round"/>
  </Svg>;
}

export function FamilySettings({ onBack, busy, notice, contacts, primary, canPick, onPick, form, onEdit, onAdd, onMakePrimary }: {
  onBack(): void; busy: boolean; notice: string; contacts: Contact[]; primary: string | null;
  canPick: boolean; onPick(): void;
  /** 이름·전화번호 입력 칸(기존 AndroidCareScreen 입력 칸). 추가하거나 수정할 때만 보인다. */
  form?: ReactNode;
  onEdit(contact: Contact): void; onAdd(): void; onMakePrimary(contact: Contact): void;
}) {
  return <SettingsFrame title="가족정보" onBack={onBack} busy={busy} footer={<DoneButton onPress={onBack} disabled={busy}/>}>
    <Notice text={notice}/>
    {canPick ? <Pressable accessibilityRole="button" accessibilityLabel="전화번호부에서 고르기" disabled={busy} onPress={onPick} style={s.pick}>
      <PlusCircle/><Text style={s.pickText}>전화번호부에서 고르기</Text>
    </Pressable> : <Pressable accessibilityRole="button" accessibilityLabel="가족 연락처 직접 입력하기" disabled={busy} onPress={onAdd} style={s.pick}>
      <PlusCircle/><Text style={s.pickText}>직접 입력하기</Text>
    </Pressable>}
    {form && <View style={s.card}>{form}</View>}
    {contacts.map(contact => {
      const isPrimary = primary === contact.id || contacts.length === 1;
      return <View key={contact.id} style={s.contact}>
        <View style={s.initial}><Text style={s.initialText}>{contact.name.trim().charAt(0) || '?'}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={s.contactName}>{contact.name}</Text>
          <Text style={s.contactPhone}>{contact.phone}{isPrimary ? '  ·  기본 보호자' : ''}</Text>
          {!isPrimary && <Pressable accessibilityRole="button" disabled={busy} onPress={() => onMakePrimary(contact)} hitSlop={6}>
            <Text style={s.primaryLink}>기본 보호자로 지정</Text>
          </Pressable>}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${contact.name} 수정`} disabled={busy} onPress={() => onEdit(contact)} hitSlop={10}>
          <ScheduleAsset name="edit" width={17} height={17}/>
        </Pressable>
      </View>;
    })}
    {canPick && <Pressable accessibilityRole="button" onPress={onAdd} style={{ alignSelf: 'center', marginTop: 6 }}><Text style={s.small}>직접 입력하기</Text></Pressable>}
  </SettingsFrame>;
}

/* ---------- 문의사항 ---------- */

export function InquirySettings({ onBack }: { onBack(): void }) {
  const [notice, setNotice] = useState('');
  return <SettingsFrame title="문의사항" onBack={onBack} footer={<DoneButton title="메일 보내기" onPress={() => {
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('[올잇] 문의')}`).catch(() => setNotice(`메일 앱을 열지 못했어요. ${SUPPORT_EMAIL} 로 보내 주세요.`));
  }}/>}>
    <Notice text={notice}/>
    <View style={s.card}>
      <Text style={s.cardTitle}>궁금한 점이 있으신가요?</Text>
      <Text style={s.cardText}>사용하시다가 불편한 점이나 궁금한 점이 있으면 아래 메일로 보내 주세요. 확인하고 답장 드릴게요.</Text>
      <Text selectable style={s.email}>{SUPPORT_EMAIL}</Text>
    </View>
  </SettingsFrame>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  column: { width: '100%', maxWidth: 420, alignSelf: 'center', paddingHorizontal: 28 },
  header: { height: 47, marginTop: 47, marginBottom: 28, justifyContent: 'center', alignItems: 'center' },
  back: { position: 'absolute', left: 1, top: 0, width: 47, height: 47, borderRadius: 23.5,
    shadowColor: '#D0E2CD', shadowOpacity: 1, shadowRadius: 4, shadowOffset: { width: 0, height: 4 }, elevation: 3, backgroundColor: 'transparent' },
  title: { fontSize: 30, lineHeight: 35, fontWeight: '600', color: '#000000' },
  body: { paddingBottom: 32, gap: 0 },
  footer: { paddingTop: 12, paddingBottom: 51, alignItems: 'center' },
  done: { width: '100%', maxWidth: 303, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', overflow: 'visible',
    shadowColor: '#4AA372', shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  doneText: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  row: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#E2E2E2', paddingVertical: 10 },
  rowText: { fontSize: 16, lineHeight: 20, color: '#000000' },
  rowDetail: { marginTop: 3, fontSize: 14, lineHeight: 18, color: '#5F5F5F' },
  section: { marginTop: 30, marginBottom: 2, fontSize: 14, fontWeight: '600', color: '#5F5F5F' },
  notice: { marginBottom: 12, fontSize: 15, lineHeight: 22, color: '#165A49' },
  login: { fontSize: 16, color: '#3A3A37' },
  logout: { fontSize: 16, fontWeight: '700', color: '#3A3A37' },
  label: { marginTop: 18, marginBottom: 12, fontSize: 16, fontWeight: '700', color: '#000000' },
  input: { height: 52, borderRadius: 10, backgroundColor: '#FFFFFF', paddingHorizontal: 16, fontSize: 16, color: '#3A3A37',
    shadowColor: '#CBD9C8', shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 2, fontFamily: 'SchedulePretendard-SemiBold' },
  select: { flex: 1, height: 52, borderRadius: 10, backgroundColor: '#FFFFFF', paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1.5, borderColor: 'transparent', shadowColor: '#CBD9C8', shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 2 },
  selectActive: { borderColor: GREEN },
  selectText: { fontSize: 16, fontWeight: '600', color: '#797979' },
  wheel: { marginTop: 16, height: WHEEL_ROW * 5, borderRadius: 20, backgroundColor: '#FAFAFA', overflow: 'hidden' },
  wheelSelection: { position: 'absolute', left: 0, right: 0, top: WHEEL_ROW * 2, height: WHEEL_ROW, borderRadius: 10, backgroundColor: '#F1F1F1' },
  wheelText: { textAlign: 'center' },
  wheelCurrent: { fontSize: 34, lineHeight: 40, fontWeight: '500', color: '#000000' },
  wheelNear: { fontSize: 26, lineHeight: 32, color: '#7A7A7A' },
  wheelFar: { fontSize: 22, lineHeight: 28, color: '#C6C6C6' },
  small: { marginTop: 10, fontSize: 14, color: '#5F5F5F', textDecorationLine: 'underline' },
  card: { marginTop: 14, padding: 18, gap: 12, borderRadius: 20, backgroundColor: '#FFFFFF',
    shadowColor: '#C3D7C0', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 3 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#000000' },
  cardText: { fontSize: 16, lineHeight: 24, color: '#3A3A37' },
  email: { fontSize: 18, fontWeight: '700', color: GREEN },
  cancel: { textAlign: 'center', fontSize: 15, color: '#5F5F5F', textDecorationLine: 'underline' },
  dangerButton: { height: 48, borderRadius: 12, backgroundColor: '#C2410C', alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 8, rowGap: 12 },
  friend: { width: '31%', paddingHorizontal: 6, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: 'transparent', alignItems: 'center',
    shadowColor: '#C3D7C0', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 3 },
  friendSelected: { borderColor: GREEN },
  friendPhoto: { width: '100%', maxWidth: 72, height: 72, borderRadius: 10 },
  friendName: { marginTop: 6, fontSize: 18, fontWeight: '700', color: '#000000' },
  friendTag: { marginTop: 2, minHeight: 34, fontSize: 13, lineHeight: 17, color: '#5F5F5F', textAlign: 'center' },
  toggleRow: { marginTop: 22, minHeight: 55, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#E2E2E2' },
  pick: { height: 68, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: GREEN, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  pickText: { fontSize: 16, fontWeight: '700', color: GREEN },
  contact: { marginTop: 25, minHeight: 75, borderRadius: 20, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 13, paddingVertical: 12,
    shadowColor: '#C3D7C0', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 3 },
  initial: { width: 49, height: 49, borderRadius: 24.5, backgroundColor: '#C1E6BA', alignItems: 'center', justifyContent: 'center' },
  initialText: { fontSize: 25, fontWeight: '700', color: GREEN },
  contactName: { fontSize: 18, fontWeight: '700', color: '#000000' },
  contactPhone: { marginTop: 2, fontSize: 14, color: '#5F5F5F' },
  primaryLink: { marginTop: 4, fontSize: 14, color: GREEN, textDecorationLine: 'underline' },
  choices: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, minHeight: 56, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 6, paddingVertical: 10, shadowColor: '#C3D7C0', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 3 },
  choiceSelected: { borderColor: GREEN, backgroundColor: '#F4FAF3' },
  choiceSample: { fontWeight: '700', color: '#000000' },
  choiceText: { fontSize: 16, fontWeight: '600', color: '#5F5F5F' },
  choiceTextSelected: { color: GREEN, fontWeight: '700' },
  previewLabel: { fontSize: 14, fontWeight: '600', color: '#5F5F5F' },
  listen: { marginTop: 24, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  listenText: { fontSize: 16, fontWeight: '700', color: GREEN },
  hint: { marginTop: 12, textAlign: 'center', fontSize: 14, lineHeight: 20, color: '#5F5F5F' },
});
