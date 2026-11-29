import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import {
  Animated, BackHandler, Easing, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, useWindowDimensions, type ImageSourcePropType, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle,
} from 'react-native';
import { CHARACTER_IMAGES } from '../avatar/characterAssets';
import { getCharacter } from '../avatar/characterConfig';
import type { CharacterId } from '../avatar/characterTypes';
import type { SocialProvider } from './oauthCallback';
import { useReducedMotion } from '../../components/schedule/useReducedMotion';

const WIDTH = 360;
const HEIGHT = 780;
const INTRO_DURATION = 2800;
const INTRO_FADE_DURATION = 280;
const OUTRO_DURATION = 4000;
const CARD_STEP = 229;
const CARD_HEIGHT = 298;
const friendIds: CharacterId[] = ['char1', 'char2', 'char3', 'char4', 'char5'];
const art = {
  intro: require('../../../assets/onboarding/intro.png'),
  login: require('../../../assets/onboarding/login.png'),
  family: require('../../../assets/onboarding/contacts.png'),
  familyReady: require('../../../assets/onboarding/contacts-ready.png'),
  confirm: require('../../../assets/onboarding/confirm.png'),
  friends: require('../../../assets/onboarding/friends.png'),
  progress: require('../../../assets/onboarding/progress.png'),
  progressMask: require('../../../assets/onboarding/progress-mask.png'),
  carousel: require('../../../assets/onboarding/carousel.png'),
};

const rect = (left: number, top: number, width: number, height: number) =>
  ({ position: 'absolute' as const, left, top, width, height });

function Canvas({ children, footer, scrollRef, onLayout }: {
  children: ReactNode; footer?: ReactNode;
  scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
  onLayout?: (event: LayoutChangeEvent) => void;
}) {
  const { width } = useWindowDimensions();
  const page = <ScrollView ref={scrollRef} onLayout={onLayout} style={styles.scroller} keyboardShouldPersistTaps="handled"
    nestedScrollEnabled bounces={false} showsVerticalScrollIndicator={false}>
    <View style={styles.canvas}>{children}</View>
    {footer}
  </ScrollView>;
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {width < WIDTH ? <ScrollView horizontal bounces={false} keyboardShouldPersistTaps="handled">{page}</ScrollView> : page}
  </KeyboardAvoidingView>;
}

function Art({ source, x = 0, y = 0, width = WIDTH, height = HEIGHT, onReady }: {
  source: ImageSourcePropType; x?: number; y?: number; width?: number; height?: number; onReady?: () => void;
}) {
  return <Image source={source} style={rect(x, y, width, height)} resizeMode="contain" fadeDuration={0}
    accessible={false} pointerEvents="none" onLoadEnd={onReady}/>;
}

function Tap({ label, area, disabled, onPress, children }: {
  label: string; area: [number, number, number, number]; disabled?: boolean; onPress(): void; children?: ReactNode;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    onPress={onPress} disabled={disabled} style={rect(...area)}>{children}</Pressable>;
}

export function BrandScreen({ intro = false, onDone }: { intro?: boolean; onDone(): void }) {
  const [ready, setReady] = useState(false);
  const opacity = useRef(new Animated.Value(1)).current;
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      if (!intro || reducedMotion) {
        onDone();
        return;
      }
      Animated.timing(opacity, {
        toValue: 0, duration: INTRO_FADE_DURATION, easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start(({ finished }) => { if (finished) onDone(); });
    }, intro ? INTRO_DURATION : OUTRO_DURATION);
    return () => {
      clearTimeout(timer);
      opacity.stopAnimation();
    };
  }, [ready, intro, reducedMotion, onDone, opacity]);

  return <Animated.View style={[styles.brand, { opacity }]}>
    <Canvas>
      <Art source={art.intro} onReady={() => setReady(true)}/>
      <View style={rect(75, 306, 212, 139)} accessible
        accessibilityLabel="나의 일상을 챙기는 시니어 맞춤 일정 관리 서비스, 오느른"/>
    </Canvas>
  </Animated.View>;
}

export function SocialStartScreen({ busy, waiting = false, notice, login, onBack, cancel, privacy, demo }: {
  busy: boolean; waiting?: boolean; notice?: string; login(provider: SocialProvider): void;
  onBack(): void; cancel?(): void; privacy?(): void; demo?(): void;
}) {
  return <Canvas footer={privacy && <Pressable accessibilityRole="link" onPress={privacy} style={styles.privacy}>
    <Text style={styles.link}>개인정보 처리방침</Text>
  </Pressable>}>
    <Art source={art.login}/>
    <Tap label="뒤로" area={[12, 45, 55, 55]} onPress={waiting && cancel ? cancel : onBack} disabled={busy}/>
    <View style={rect(28, 146, 304, 40)} accessible accessibilityRole="header" accessibilityLabel="회원가입"/>
    <View style={rect(28, 192, 304, 52)} accessible
      accessibilityLabel="복잡한 절차 없이 버튼만 누르면 시작할 수 있어요!"/>
    <Tap label="카카오로 3초만에 시작하기" area={[28, 373, 304, 52]} disabled={busy || waiting} onPress={() => login('kakao')}/>
    <Tap label="구글로 3초만에 시작하기" area={[28, 440, 304, 52]} disabled={busy || waiting} onPress={() => login('google')}/>
    {(busy || waiting || notice) && <View style={rect(28, 510, 304, 105)}>
      {waiting && <Text style={styles.status}>브라우저에서 인증하면 앱으로 돌아와요.</Text>}
      {busy && <Text style={styles.status}>로그인을 연결하고 있어요.</Text>}
      {notice && <Text accessibilityRole="alert" style={styles.status}>{notice}</Text>}
      {waiting && cancel && <Pressable accessibilityRole="button" onPress={cancel} disabled={busy}>
        <Text style={styles.link}>로그인 취소</Text>
      </Pressable>}
      {notice && demo && <Pressable accessibilityRole="button" onPress={demo}>
        <Text style={styles.link}>미리보기로 시작</Text>
      </Pressable>}
    </View>}
    <Tap label="다음" area={[28, 625, 304, 52]} disabled onPress={() => {}}/>
  </Canvas>;
}

export function OnboardingComplete() {
  return <Canvas>
    <View style={styles.permissionCopy}>
      <Text accessibilityRole="header" style={styles.permissionTitle}>시작 준비가 끝났어요</Text>
    </View>
  </Canvas>;
}

export function PostLoginGate({ children }: { children: ReactNode }) {
  const [continued, setContinued] = useState(false);
  return continued ? <>{children}</> : <PermissionGuide onContinue={() => setContinued(true)}/>;
}

function PermissionGuide({ onContinue }: { onContinue(): void }) {
  return <Canvas>
    <View style={styles.permissionCopy}>
      <Text accessibilityRole="header" style={styles.permissionTitle}>권한 요청 안내</Text>
      <Text style={styles.permissionDescription}>
        일정 알림, 음성 대화, 사진 인증, 현재 위치 날씨를 이용하려면 해당 기능의 권한이 필요해요.
      </Text>
    </View>
    <Tap label="계속하기" area={[28, 625, 304, 52]} onPress={onContinue}>
      <View style={styles.permissionButton}><Text style={styles.permissionButtonText}>계속하기</Text></View>
    </Tap>
  </Canvas>;
}

function formatPhone(input: string) {
  const digits = input.replace(/\D/g, '').slice(0, 11);
  const area = digits.startsWith('02') ? 2 : 3;
  if (digits.length <= area + 3) return [digits.slice(0, area), digits.slice(area)].filter(Boolean).join('-');
  const middle = digits.length > area + 7 ? 4 : 3;
  return [digits.slice(0, area), digits.slice(area, area + middle), digits.slice(area + middle)].join('-');
}
const validPhone = /^(?:010-\d{4}|01[16789]-\d{3,4}|02-\d{3,4}|0[3-6][1-5]-\d{3,4}|070-\d{4})-\d{4}$/;
type Family = { name: string; phone: string };

const friendIndexAt = (x: number) => Math.max(0, Math.min(friendIds.length - 1, Math.round(x / CARD_STEP)));
const webScroller = Platform.OS === 'web' ? { scrollSnapType: 'x mandatory' } as ViewStyle : undefined;
const webCard = Platform.OS === 'web' ? { scrollSnapAlign: 'center' } as ViewStyle : undefined;

function enableMouseSwipe(node: HTMLElement) {
  node.style.cursor = 'grab';
  const snapType = node.style.scrollSnapType;
  let drag: { pointer: number; x: number; start: number } | undefined;

  function begin(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    event.preventDefault();
    node.setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, x: event.clientX, start: node.scrollLeft };
    node.style.scrollSnapType = 'none';
  }
  function move(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointer) return;
    node.scrollLeft = drag.start + drag.x - event.clientX;
  }
  function end(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointer) return;
    const left = friendIndexAt(node.scrollLeft) * CARD_STEP;
    drag = undefined;
    node.style.scrollSnapType = snapType;
    // React Native Web overrides the node's scrollTo with its {x, y} API.
    const scrollTo: (this: Element, options: ScrollToOptions) => void = Element.prototype.scrollTo;
    scrollTo.call(node, {
      left, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  node.addEventListener('pointerdown', begin);
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
  node.addEventListener('lostpointercapture', end);
  return () => {
    node.removeEventListener('pointerdown', begin);
    node.removeEventListener('pointermove', move);
    node.removeEventListener('pointerup', end);
    node.removeEventListener('pointercancel', end);
    node.removeEventListener('lostpointercapture', end);
    node.style.removeProperty('cursor');
    node.style.scrollSnapType = snapType;
  };
}

function Friends({ initial, selected, onSelect, onMoving }: {
  initial: number; selected: number; onSelect(index: number): void; onMoving(moving: boolean): void;
}) {
  const offset = useRef(new Animated.Value(initial * CARD_STEP)).current;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isMoving = useRef(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => scroll.current?.scrollTo({ x: initial * CARD_STEP, animated: false }));
    const node: unknown = Platform.OS === 'web' ? scroll.current?.getScrollableNode() : undefined;
    const cleanup = Platform.OS === 'web' && node instanceof HTMLElement ? enableMouseSwipe(node) : undefined;
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle.current);
      cleanup?.();
    };
  }, [initial]);

  function trackScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const x = event.nativeEvent.contentOffset.x;
    if (!isMoving.current) {
      isMoving.current = true;
      onMoving(true);
    }
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      onSelect(friendIndexAt(x));
      isMoving.current = false;
      onMoving(false);
    }, 120);
  }

  return <View style={rect(0, 244, WIDTH, 366)}>
    <Art source={art.carousel} width={WIDTH} height={366}/>
    <Animated.ScrollView horizontal ref={scroll} accessibilityLabel="함께할 친구를 골라주세요"
      accessibilityHint="좌우로 밀어서 가운데에 보이는 친구를 선택하세요"
      style={webScroller} contentContainerStyle={styles.cards} contentOffset={{ x: initial * CARD_STEP, y: 0 }}
      decelerationRate="fast" snapToInterval={CARD_STEP} disableIntervalMomentum
      showsHorizontalScrollIndicator={false} bounces={false} overScrollMode="never" scrollEventThrottle={16}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: offset } } }], {
        useNativeDriver: Platform.OS !== 'web', listener: trackScroll,
      })}>
      {friendIds.map((id, index) => {
        const center = index * CARD_STEP;
        const scaleY = offset.interpolate({
          inputRange: [center - CARD_STEP, center, center + CARD_STEP],
          outputRange: [246 / CARD_HEIGHT, 1, 246 / CARD_HEIGHT], extrapolate: 'clamp',
        });
        return <View key={id} accessible accessibilityRole="image" accessibilityLabel={getCharacter(id).name}
          accessibilityState={{ selected: selected === index }}
          style={[styles.cardSlot, webCard, index === friendIds.length - 1 && styles.lastCard]}>
          <Animated.View style={[styles.card, { transform: [{ scaleY }] }]}>
            <Animated.Image source={CHARACTER_IMAGES[id].profile} resizeMode="cover" fadeDuration={0} accessible={false}
              style={[styles.portrait, { transform: [{ scaleY: Animated.divide(1, scaleY) }] }]}/>
          </Animated.View>
        </View>;
      })}
    </Animated.ScrollView>
  </View>;
}

export function FirstRun({ onBack, saveFamily, saveCharacter, onDone }: {
  onBack?(): void | Promise<void>; saveFamily(family: Family): Promise<void>;
  saveCharacter(character: CharacterId): Promise<void>; onDone(character: CharacterId): void;
}) {
  const [stage, setStage] = useState<'family' | 'friends' | 'progress' | 'outro'>('family');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [selected, setSelected] = useState(2);
  const [moving, setMoving] = useState(false);
  const [initial, setInitial] = useState(2);
  const [saved, setSaved] = useState(false);
  const [progressReady, setProgressReady] = useState(false);
  const [focusedBottom, setFocusedBottom] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(HEIGHT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const phoneInput = useRef<ComponentRef<typeof TextInput>>(null);
  const familyReady = !!name.trim() && validPhone.test(phone);

  useEffect(() => {
    if (stage !== 'progress' || !saved || !progressReady) return;
    const timer = setTimeout(() => setStage('outro'), 850);
    return () => clearTimeout(timer);
  }, [stage, saved, progressReady]);
  useEffect(() => {
    if (focusedBottom > viewportHeight) list.current?.scrollTo({ y: focusedBottom - viewportHeight + 12, animated: true });
  }, [focusedBottom, viewportHeight]);

  function change(next: typeof stage) {
    Keyboard.dismiss();
    list.current?.scrollTo({ y: 0, animated: false });
    setError('');
    setMoving(false);
    setStage(next);
  }

  function back() {
    if (lock.current || stage === 'progress' || stage === 'outro') return true;
    if (confirm) { setConfirm(false); setError(''); return true; }
    if (stage === 'friends') { setInitial(selected); change('family'); return true; }
    if (!onBack) return false;
    lock.current = true;
    setBusy(true);
    void Promise.resolve().then(onBack).catch(() => setError('이전 화면으로 돌아가지 못했어요. 다시 시도해 주세요.'))
      .finally(() => { lock.current = false; setBusy(false); });
    return true;
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);
    return () => subscription.remove();
  });

  async function enterFriends(family?: Family) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (family) await saveFamily(family);
      setConfirm(false);
      setInitial(selected);
      change('friends');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '연락처를 저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function finish() {
    if (lock.current) return;
    lock.current = true;
    setSaved(false);
    setProgressReady(false);
    change('progress');
    try {
      await saveCharacter(friendIds[selected]);
      setSaved(true);
    } catch {
      setInitial(selected);
      change('friends');
      setError('친구를 저장하지 못했어요. 다시 시도해 주세요.');
      lock.current = false;
    }
  }

  if (stage === 'outro') return <BrandScreen onDone={() => onDone(friendIds[selected])}/>;
  if (stage === 'progress') return <Canvas>
    <View style={StyleSheet.absoluteFill} accessible accessibilityRole="progressbar" accessibilityLabel="아바타 생성 중"
      accessibilityValue={{ min: 0, max: 100, now: saved ? 100 : 76 }}>
      <Art source={art.progress} onReady={() => setProgressReady(true)}/>
      {saved && <>
        <Art source={art.progressMask} x={147} y={379} width={66} height={28}/>
        <Text allowFontScaling={false} style={styles.progress}>100%</Text>
      </>}
    </View>
  </Canvas>;

  return <Canvas scrollRef={list} onLayout={event => setViewportHeight(event.nativeEvent.layout.height)}>
    <View style={StyleSheet.absoluteFill} accessibilityElementsHidden={confirm}
      importantForAccessibility={confirm ? 'no-hide-descendants' : 'auto'}>
      <Art source={stage === 'friends' ? art.friends : familyReady ? art.familyReady : art.family}/>
      <Tap label="뒤로" area={[12, 45, 55, 55]} onPress={back} disabled={busy}/>
      {stage === 'family' ? <>
        <TextInput accessibilityLabel="가족 이름" value={name} onChangeText={setName} maxLength={32}
          autoCorrect={false} autoCapitalize="none" onFocus={() => setFocusedBottom(425)} onBlur={() => setFocusedBottom(0)} returnKeyType="next" onSubmitEditing={() => phoneInput.current?.focus()}
          allowFontScaling={false} underlineColorAndroid="transparent" style={[styles.entry, rect(37, 375, 286, 48), !!name && styles.paper]}/>
        <TextInput ref={phoneInput} accessibilityLabel="가족 전화번호" value={phone} maxLength={13}
          onChangeText={value => setPhone(formatPhone(value))} keyboardType="phone-pad" onFocus={() => setFocusedBottom(531)} onBlur={() => setFocusedBottom(0)} allowFontScaling={false}
          underlineColorAndroid="transparent" style={[styles.entry, rect(37, 481, 286, 48), !!phone && styles.paper]}/>
        <Tap label="나중에 등록할게요" area={[90, 563, 180, 45]} onPress={() => void enterFriends()} disabled={busy}/>
      </> : <Friends initial={initial} selected={selected} onSelect={setSelected} onMoving={setMoving}/>}
      <Tap label="다음" area={[28, 625, 304, 52]} disabled={busy || moving || stage === 'family' && !familyReady} onPress={() => {
        if (stage === 'friends') void finish();
        else { Keyboard.dismiss(); list.current?.scrollTo({ y: 0, animated: false }); setError(''); setConfirm(true); }
      }}/>
    </View>
    {confirm && <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.scrim]}>
      <View pointerEvents="none" style={[rect(19, 265, 322, 253), styles.clipped]}>
        <Art source={art.confirm} x={-19} y={-265}/>
      </View>
      <Text allowFontScaling={false} style={styles.dialogPhone}>{phone}</Text>
      <Text accessibilityLabel="해당 연락처로 등록할까요?" style={rect(70, 397, 220, 22)}/>
      <Tap label="취소" area={[46, 452, 127, 40]} disabled={busy} onPress={back}/>
      <Tap label="등록" area={[186, 452, 127, 40]} disabled={busy}
        onPress={() => void enterFriends({ name: name.trim(), phone: phone.replace(/-/g, '') })}/>
    </View>}
    {!!error && <Text accessibilityRole="alert" style={[styles.error, rect(28, confirm ? 525 : 685, 304, 42)]}>{error}</Text>}
  </Canvas>;
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: '#fff' },
  scroller: { width: WIDTH, flexGrow: 0 },
  canvas: { width: WIDTH, height: HEIGHT, backgroundColor: '#fff' },
  brand: { flex: 1 },
  permissionCopy: { ...rect(28, 149, 304, 184), gap: 16, alignItems: 'center' },
  permissionTitle: { color: '#171717', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  permissionDescription: { color: '#555', fontSize: 17, lineHeight: 26, textAlign: 'center' },
  permissionButton: {
    height: 52, borderRadius: 26, backgroundColor: '#2D7951', alignItems: 'center', justifyContent: 'center',
  },
  permissionButtonText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  privacy: { minHeight: 52, justifyContent: 'center' },
  status: { color: '#383130', fontSize: 14, textAlign: 'center', marginTop: 5 },
  link: { color: '#404040', textAlign: 'center', lineHeight: 52, textDecorationLine: 'underline' },
  entry: { paddingHorizontal: 5, paddingVertical: 0, outlineWidth: 0, fontSize: 16, fontWeight: '600', color: '#797979' },
  paper: { backgroundColor: '#fff' },
  clipped: { overflow: 'hidden' },
  scrim: { backgroundColor: '#0006' },
  dialogPhone: { ...rect(69, 360, 222, 35), textAlign: 'center', lineHeight: 35, includeFontPadding: false,
    backgroundColor: '#fff', color: '#00383d', fontSize: 20, fontWeight: '700' },
  progress: { ...rect(147, 379, 66, 28), textAlign: 'center', lineHeight: 25, includeFontPadding: false,
    color: '#fff', fontSize: 20, fontWeight: '700' },
  error: { color: '#8B2525', fontSize: 14, textAlign: 'center', backgroundColor: '#FFF8EE', borderRadius: 6 },
  cards: { paddingHorizontal: 76, paddingTop: 18, paddingBottom: 50, height: 366 },
  cardSlot: { width: 208, height: CARD_HEIGHT, marginRight: CARD_STEP - 208 },
  lastCard: { marginRight: 0 },
  card: { flex: 1, borderRadius: 20, overflow: 'hidden', backgroundColor: '#fff' },
  portrait: { width: 208, height: CARD_HEIGHT },
});
