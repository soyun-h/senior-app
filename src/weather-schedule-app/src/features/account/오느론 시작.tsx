import { useCallback, useEffect, useId, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import {
  Animated, BackHandler, Easing, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle,
} from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { CharacterImage } from '../../components/home/CharacterImage';
import originalChar3Outline from '../../../assets/onboarding/char3-outline.json';
import { getCharacter } from '../avatar/characterConfig';
import type { CharacterId } from '../avatar/characterTypes';
import type { SocialProvider } from './oauthCallback';
import { applyBirthPart, birthOptions, validatedIdentity, type BirthPart, type BirthParts, type OnboardingIdentity } from './onboardingIdentity';
import { useReducedMotion } from '../../components/schedule/useReducedMotion';

import {
  BackMark, BrandArtwork, ButtonFace, ConfirmationSurface, DateFace, DateWheelSurface, FieldLabel, FieldOutline,
  OnboardingText, ProviderFace, ScreenHeading, SmallNote, SystemStrip, rect, useOnboardingFonts,
} from './onboardingVisuals';

const WIDTH = 360;
const HEIGHT = 780;
const INTRO_DURATION = 2800;
const INTRO_FADE_DURATION = 280;
const OUTRO_DURATION = 4000;
const CARD_STEP = 229;
const CENTER_CARD_WIDTH = 228;
const CENTER_CARD_HEIGHT = 325;
const SIDE_CARD_WIDTH = 208;
const SIDE_CARD_HEIGHT = 221;
const SIDE_PORTRAIT_SHIFT = 28;
const friendIds: CharacterId[] = ['char1', 'char2', 'char3', 'char4', 'char5'];
function Canvas({ children, footer, scrollRef, onLayout, onReady }: {
  children: ReactNode; footer?: ReactNode;
  scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
  onLayout?: (event: LayoutChangeEvent) => void;
  onReady?: () => void;
}) {
  const { width } = useWindowDimensions();
  const [fontsReady, fontError] = useOnboardingFonts();
  useEffect(() => {
    if (fontsReady || fontError) onReady?.();
  }, [fontsReady, fontError, onReady]);
  const page = <ScrollView ref={scrollRef} onLayout={onLayout} style={styles.scroller} keyboardShouldPersistTaps="handled"
    nestedScrollEnabled bounces={false} showsVerticalScrollIndicator={false}>
    <View style={styles.canvas}><SystemStrip/>{children}</View>
    {footer}
  </ScrollView>;
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {width < WIDTH ? <ScrollView horizontal bounces={false} keyboardShouldPersistTaps="handled">{page}</ScrollView> : page}
  </KeyboardAvoidingView>;
}

function Tap({ label, area, disabled, onPress, children }: {
  label: string; area: [number, number, number, number]; disabled?: boolean; onPress(): void; children?: ReactNode;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    onPress={onPress} disabled={disabled} style={rect(...area)}>{children}</Pressable>;
}

export function BrandScreen({ intro = false, onDone }: { intro?: boolean; onDone(): void }) {
  const [ready, setReady] = useState(false);
  const markReady = useCallback(() => setReady(true), []);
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
    <Canvas onReady={markReady}>
      <BrandArtwork/>
    </Canvas>
  </Animated.View>;
}

export function SocialStartScreen({ busy, waiting = false, notice, login, onBack, cancel, privacy }: {
  busy: boolean; waiting?: boolean; notice?: string; login(provider: SocialProvider): void;
  onBack(): void; cancel?(): void; privacy?(): void;
}) {
  return <Canvas footer={privacy && <Pressable accessibilityRole="link" onPress={privacy} style={styles.privacy}>
    <Text style={styles.link}>개인정보 처리방침</Text>
  </Pressable>}>
    <ScreenHeading step={1} title="회원가입" description={'복잡한 절차 없이\n버튼만 누르면 시작할 수 있어요!'}/>
    <Tap label="뒤로" area={[12, 45, 55, 55]} onPress={waiting && cancel ? cancel : onBack} disabled={busy}><BackMark/></Tap>
    <Tap label="카카오로 시작하기" area={[28, 373, 304, 52]} disabled={busy || waiting} onPress={() => login('kakao')}>
      <ProviderFace provider="kakao"/>
    </Tap>
    <Tap label="구글로 시작하기" area={[28, 440, 304, 52]} disabled={busy || waiting} onPress={() => login('google')}>
      <ProviderFace provider="google"/>
    </Tap>
    {(busy || waiting || notice) && <View style={rect(28, 510, 304, 105)}>
      {waiting && <Text style={styles.status}>브라우저에서 인증하면 앱으로 돌아와요.</Text>}
      {busy && <Text style={styles.status}>로그인을 연결하고 있어요.</Text>}
      {notice && <Text accessibilityRole="alert" style={styles.status}>{notice}</Text>}
      {waiting && cancel && <Pressable accessibilityRole="button" onPress={cancel} disabled={busy}>
        <Text style={styles.link}>로그인 취소</Text>
      </Pressable>}

    </View>}
    <Tap label="다음" area={[28, 625, 304, 52]} disabled onPress={() => {}}><ButtonFace label="다음" tone="disabled"/></Tap>
  </Canvas>;
}

export function OnboardingComplete() {
  return <Canvas>
    <View style={styles.completionCopy}>
      <Text accessibilityRole="header" style={styles.completionTitle}>시작 준비가 끝났어요</Text>
    </View>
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

const portraitFrames: Record<CharacterId, { x: number; y: number; width: number; height: number }> = {
  char1: { x: 100, y: 125, width: 610, height: 955 },
  char2: { x: 88, y: 125, width: 634, height: 955 },
  char3: { x: 58, y: 125, width: 696, height: 955 },
  char4: { x: 59, y: 125, width: 693, height: 955 },
  char5: { x: 0, y: 125, width: 810, height: 955 },
};
const originalChar3 = {
  source: require('../../../assets/onboarding/char3-idle.jpg'),
  outline: originalChar3Outline,
};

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

const FRIEND_GLOW_DURATION = 5800;
const FRIEND_BACKGROUND = '#fdfdfd';

function FriendBackdrop() {
  const progress = useRef(new Animated.Value(0)).current;
  const reducedMotion = useReducedMotion();
  const gradientId = useId().replace(/[^\w-]/g, '');
  const green = `${gradientId}-friend-green`;
  const edge = `${gradientId}-friend-edge`;

  useEffect(() => {
    if (reducedMotion) return;
    const orbit = Animated.loop(Animated.timing(progress, {
      toValue: 1,
      duration: FRIEND_GLOW_DURATION,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    }));
    orbit.start();
    return () => {
      orbit.stop();
      progress.setValue(0);
    };
  }, [progress, reducedMotion]);

  const angle = progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return <View pointerEvents="none" aria-hidden style={styles.friendBackdrop}>
    <Animated.View testID="friend-background-glow"
      style={[styles.friendGlow, { transform: [{ rotate: angle }] }]}>
      <Svg width={520} height={520} viewBox="0 0 520 520">
        <Defs>
          <RadialGradient id={green} cx="39%" cy="46%" rx="40%" ry="35%">
            <Stop offset="0" stopColor="#BDE3B7" stopOpacity={0.96}/>
            <Stop offset="0.34" stopColor="#BDE3B7" stopOpacity={0.84}/>
            <Stop offset="0.65" stopColor="#CFEACE" stopOpacity={0.44}/>
            <Stop offset="0.86" stopColor="#E2F2DF" stopOpacity={0.12}/>
            <Stop offset="1" stopColor="#F0F8EE" stopOpacity={0}/>
          </RadialGradient>
        </Defs>
        <Rect width={520} height={520} fill={`url(#${green})`}/>
      </Svg>
    </Animated.View>
    <Svg width={WIDTH} height={729} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={edge} cx="50%" cy="56.3%" rx="50%" ry="35%">
          <Stop offset="0.51" stopColor={FRIEND_BACKGROUND} stopOpacity={0}/>
          <Stop offset="0.8" stopColor={FRIEND_BACKGROUND} stopOpacity={0.54}/>
          <Stop offset="1" stopColor={FRIEND_BACKGROUND} stopOpacity={1}/>
        </RadialGradient>
      </Defs>
      <Rect width={WIDTH} height={729} fill={`url(#${edge})`}/>
    </Svg>
  </View>;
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
    <Animated.ScrollView horizontal ref={scroll} accessibilityLabel="함께할 친구를 골라주세요"
      accessibilityHint="좌우로 밀어서 가운데에 보이는 친구를 선택하세요"
      style={webScroller} contentContainerStyle={styles.cards} contentOffset={{ x: initial * CARD_STEP, y: 0 }}
      decelerationRate="fast" snapToInterval={CARD_STEP} disableIntervalMomentum
      showsHorizontalScrollIndicator={false} bounces={false} overScrollMode="never" scrollEventThrottle={16}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: offset } } }], {
        useNativeDriver: false, listener: trackScroll,
      })}>
      {friendIds.map((id, index) => {
        const center = index * CARD_STEP;
        const inputRange = [center - CARD_STEP, center, center + CARD_STEP];
        const width = offset.interpolate({
          inputRange, outputRange: [SIDE_CARD_WIDTH, CENTER_CARD_WIDTH, SIDE_CARD_WIDTH], extrapolate: 'clamp',
        });
        const height = offset.interpolate({
          inputRange, outputRange: [SIDE_CARD_HEIGHT, CENTER_CARD_HEIGHT, SIDE_CARD_HEIGHT], extrapolate: 'clamp',
        });
        const portraitShift = offset.interpolate({
          inputRange, outputRange: [-SIDE_PORTRAIT_SHIFT, 0, SIDE_PORTRAIT_SHIFT], extrapolate: 'clamp',
        });
        return <View key={id} accessible accessibilityRole="image" accessibilityLabel={getCharacter(id).name}
          accessibilityState={{ selected: selected === index }}
          style={[styles.cardSlot, webCard, index === friendIds.length - 1 && styles.lastCard]}>
          <Animated.View testID={`friend-frame-${id}`} style={[styles.card, { width, height }]}>
            <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.portrait}>
              <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: portraitShift }] }]}>
                <CharacterImage characterId={id} frame={portraitFrames[id]} artwork={id === 'char3' ? originalChar3 : undefined}/>
              </Animated.View>
            </View>
          </Animated.View>
        </View>;
      })}
    </Animated.ScrollView>
  </View>;
}

const birthFields = [
  { part: 'year', label: '년도', x: 28, fallback: 1968 },
  { part: 'month', label: '월', x: 134, fallback: 1 },
  { part: 'day', label: '일', x: 239, fallback: 1 },
] as const;
const BIRTH_ROW = 56;
const webBirthScroll = Platform.OS === 'web' ? { scrollSnapType: 'y mandatory' } as ViewStyle : undefined;
const webBirthRow = Platform.OS === 'web' ? { scrollSnapAlign: 'center' } as ViewStyle : undefined;

function BirthWheel({ part, birth, onPosition, onPick }: {
  part: BirthPart; birth: BirthParts; onPosition(value: number): void; onPick(value: number): void;
}) {
  const field = birthFields.find(item => item.part === part)!;
  const values = birthOptions(part, birth);
  const [initialIndex] = useState(() => Math.max(0, values.indexOf(birth[part] ?? field.fallback)));
  const initialY = initialIndex * BIRTH_ROW;
  const offset = useRef(new Animated.Value(initialY)).current;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      scroll.current?.scrollTo({ y: initialY, animated: false });
      onPosition(values[initialIndex]);
    });
    return () => cancelAnimationFrame(frame);
  // Each wheel remounts when its date field changes.
  }, [initialY]);

  return <Animated.ScrollView ref={scroll} style={[rect(0, 446, WIDTH, 280), webBirthScroll]}
    contentContainerStyle={styles.birthWheel} contentOffset={{ x: 0, y: initialY }}
    accessibilityLabel={`생년월일 ${field.label} 선택`} showsVerticalScrollIndicator={false}
    snapToInterval={BIRTH_ROW} decelerationRate="fast" bounces={false} nestedScrollEnabled keyboardShouldPersistTaps="handled"
    scrollEventThrottle={16} onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: offset } } }], {
      useNativeDriver: Platform.OS !== 'web',
      listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const index = Math.round(event.nativeEvent.contentOffset.y / BIRTH_ROW);
        onPosition(values[Math.max(0, Math.min(values.length - 1, index))]);
      },
    })}>
    {values.map((value, index) => {
      const y = index * BIRTH_ROW;
      const inputRange = [y - 2 * BIRTH_ROW, y - BIRTH_ROW, y, y + BIRTH_ROW, y + 2 * BIRTH_ROW];
      const pointFade = offset.interpolate({ inputRange, outputRange: [0.14, 0.52, 1, 0.52, 0.14], extrapolate: 'clamp' });
      const scale = offset.interpolate({ inputRange, outputRange: [0.67, 0.8, 1, 0.8, 0.67], extrapolate: 'clamp' });
      return <Pressable accessibilityRole="button" accessibilityLabel={`${value}${part === 'year' ? '년' : field.label}`}
        key={value} onPress={() => onPick(value)} style={[styles.birthRow, webBirthRow]}>
        <Animated.Text allowFontScaling={false} style={[styles.birthNumber, { opacity: pointFade, transform: [{ scale }] }]}>
          {value}
        </Animated.Text>
      </Pressable>;
    })}
  </Animated.ScrollView>;
}

const AVATAR_ROTATION_DURATION = 2571;
const AVATAR_MINIMUM_DURATION = AVATAR_ROTATION_DURATION + 350;
const AVATAR_PULSE_DURATION = 650;

function AvatarProgress({ saved }: { saved: boolean }) {
  const rotate = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const reducedMotion = useReducedMotion();
  const gradientId = useId().replace(/[^\w-]/g, '');
  const mint = `${gradientId}-mint`;
  const lime = `${gradientId}-lime`;
  const edge = `${gradientId}-edge`;

  useEffect(() => {
    if (reducedMotion) return;
    const useNativeDriver = Platform.OS !== 'web';
    const spin = Animated.loop(Animated.timing(rotate, {
      toValue: 1, duration: AVATAR_ROTATION_DURATION, easing: Easing.linear, useNativeDriver, isInteraction: false,
    }));
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(opacity, {
        toValue: 0.56, duration: AVATAR_PULSE_DURATION, easing: Easing.inOut(Easing.ease), useNativeDriver, isInteraction: false,
      }),
      Animated.timing(opacity, {
        toValue: 1, duration: AVATAR_PULSE_DURATION, easing: Easing.inOut(Easing.ease), useNativeDriver, isInteraction: false,
      }),
    ]));
    spin.start();
    pulse.start();
    return () => {
      spin.stop();
      pulse.stop();
      rotate.setValue(0);
      opacity.setValue(1);
    };
  }, [opacity, reducedMotion, rotate]);

  // 숫자가 0%부터 차오르고, 저장이 끝나면 100%가 된다(문한나).
  const [count, setCount] = useState(reducedMotion ? 99 : 0);
  useEffect(() => {
    if (reducedMotion) return;
    const started = Date.now();
    const timer = setInterval(() => {
      const t = Math.min(1, (Date.now() - started) / AVATAR_ROTATION_DURATION);
      setCount(Math.round(99 * (1 - Math.pow(1 - t, 2))));
      if (t >= 1) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [reducedMotion]);
  const percent = saved && count >= 99 ? 100 : count;

  // 배경 그라데이션이 숨 쉬듯 울렁거린다.
  const wobble = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(wobble, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web', isInteraction: false }),
      Animated.timing(wobble, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web', isInteraction: false }),
    ]));
    loop.start();
    return () => { loop.stop(); wobble.setValue(0); };
  }, [reducedMotion, wobble]);
  const stretchX = wobble.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] });
  const stretchY = wobble.interpolate({ inputRange: [0, 1], outputRange: [1.08, 0.9] });
  const driftX = wobble.interpolate({ inputRange: [0, 1], outputRange: [-18, 22] });

  const angle = rotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return <Canvas>
    <View style={StyleSheet.absoluteFill} accessible accessibilityRole="progressbar" accessibilityLabel="캐릭터 생성 중"
      accessibilityValue={{ min: 0, max: 100, now: percent }}>
      <View pointerEvents="none" style={styles.progressViewport}>
        <Animated.View testID="avatar-progress-gradient" style={[styles.progressGradient, { transform: [{ translateX: driftX }, { rotate: angle }, { scaleX: stretchX }, { scaleY: stretchY }] }]}>
          <Svg width={720} height={720} viewBox="0 0 720 720">
            <Defs>
              <RadialGradient id={mint} cx="38%" cy="43%" rx="35%" ry="38%">
                <Stop offset="0" stopColor="#9DDEC4" stopOpacity={0.78}/>
                <Stop offset="0.34" stopColor="#A9E3CD" stopOpacity={0.66}/>
                <Stop offset="0.67" stopColor="#C9EBDD" stopOpacity={0.32}/>
                <Stop offset="0.86" stopColor="#E1F2EB" stopOpacity={0.09}/>
                <Stop offset="1" stopColor="#EDF8F2" stopOpacity={0}/>
              </RadialGradient>
              <RadialGradient id={lime} cx="62%" cy="57%" rx="33%" ry="33%">
                <Stop offset="0" stopColor="#CCEDAD" stopOpacity={0.72}/>
                <Stop offset="0.33" stopColor="#D4EFB9" stopOpacity={0.59}/>
                <Stop offset="0.66" stopColor="#E3F3D3" stopOpacity={0.29}/>
                <Stop offset="0.86" stopColor="#F0F7E8" stopOpacity={0.08}/>
                <Stop offset="1" stopColor="#F6FBF1" stopOpacity={0}/>
              </RadialGradient>
            </Defs>
            <Rect width={720} height={720} fill={`url(#${mint})`}/>
            <Rect width={720} height={720} fill={`url(#${lime})`}/>
          </Svg>
        </Animated.View>
        <Svg width={WIDTH} height={729} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id={edge} cx="50%" cy="50%" rx="72%" ry="50%">
              <Stop offset="0.42" stopColor="#fdfdfd" stopOpacity={0}/>
              <Stop offset="0.73" stopColor="#fdfdfd" stopOpacity={0.27}/>
              <Stop offset="1" stopColor="#fdfdfd" stopOpacity={1}/>
            </RadialGradient>
          </Defs>
          <Rect width={WIDTH} height={729} fill={`url(#${edge})`}/>
        </Svg>
      </View>

      <Animated.Text testID="avatar-progress-message" allowFontScaling={false} style={[styles.progressMessage, { opacity }]}>
        캐릭터 생성 중..
      </Animated.Text>
      <OnboardingText weight="bold" style={styles.progress}>{`${percent}%`}</OnboardingText>
    </View>
  </Canvas>;
}

export function FirstRun({ onBack, initialIdentity, saveIdentity, saveFamily, saveCharacter, onDone }: {
  onBack?(): void | Promise<void>; initialIdentity?: OnboardingIdentity;
  saveIdentity(identity: OnboardingIdentity): Promise<void>; saveFamily(family: Family): Promise<void>;
  saveCharacter(character: CharacterId): Promise<void>; onDone(character: CharacterId): void;
}) {
  const [stage, setStage] = useState<'identity' | 'family' | 'friends' | 'progress' | 'outro'>('identity');
  const [identityName, setIdentityName] = useState(initialIdentity?.name ?? '');
  const [birth, setBirth] = useState<BirthParts>(() => {
    if (!initialIdentity) return {};
    const [year, month, day] = initialIdentity.birthDate.split('-').map(Number);
    return { year, month, day };
  });
  const [birthPart, setBirthPart] = useState<BirthPart>();
  const centeredBirth = useRef<number | undefined>(undefined);
  const identity = validatedIdentity(identityName, birth);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [selected, setSelected] = useState(2);
  const [moving, setMoving] = useState(false);
  const [initial, setInitial] = useState(2);
  const [saved, setSaved] = useState(false);
  const [progressElapsed, setProgressElapsed] = useState(false);
  const [focusedBottom, setFocusedBottom] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(HEIGHT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const phoneInput = useRef<ComponentRef<typeof TextInput>>(null);
  const familyReady = !!name.trim() && validPhone.test(phone);

  useEffect(() => {
    if (stage !== 'progress') return;
    const timer = setTimeout(() => setProgressElapsed(true), AVATAR_MINIMUM_DURATION);
    return () => clearTimeout(timer);
  }, [stage]);
  useEffect(() => {
    if (stage === 'progress' && saved && progressElapsed) setStage('outro');
  }, [stage, saved, progressElapsed]);
  useEffect(() => {
    if (focusedBottom > viewportHeight) list.current?.scrollTo({ y: focusedBottom - viewportHeight + 12, animated: true });
  }, [focusedBottom, viewportHeight]);

  function change(next: typeof stage) {
    Keyboard.dismiss();
    list.current?.scrollTo({ y: 0, animated: false });
    setError('');
    setMoving(false);
    setFocusedBottom(0);
    setStage(next);
  }

  function back() {
    if (lock.current || stage === 'progress' || stage === 'outro') return true;
    if (confirm) { setConfirm(false); setError(''); return true; }
    if (birthPart) { setBirthPart(undefined); centeredBirth.current = undefined; return true; }
    if (stage === 'friends') { setInitial(selected); change('family'); return true; }
    if (stage === 'family') { change('identity'); return true; }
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

  function closeBirth(value = centeredBirth.current) {
    if (birthPart && value !== undefined) setBirth(current => applyBirthPart(current, birthPart, value));
    setBirthPart(undefined);
    centeredBirth.current = undefined;
  }

  function toggleBirth(part: BirthPart) {
    Keyboard.dismiss();
    if (birthPart) closeBirth();
    if (birthPart !== part) setBirthPart(part);
  }

  async function enterFamily() {
    if (!identity || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await saveIdentity(identity);
      change('family');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '이름과 생년월일을 저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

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
    setProgressElapsed(false);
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
  if (stage === 'progress') return <AvatarProgress saved={saved}/>;

  const nextDisabled = busy || moving || stage === 'identity' && !identity || stage === 'family' && !familyReady;
  return <Canvas scrollRef={list} onLayout={event => setViewportHeight(event.nativeEvent.layout.height)}>
    <View style={StyleSheet.absoluteFill} aria-hidden={confirm} accessibilityElementsHidden={confirm}
      importantForAccessibility={confirm ? 'no-hide-descendants' : 'auto'}>
      {stage === 'friends' && <FriendBackdrop/>}
      <ScreenHeading step={stage === 'identity' ? 2 : stage === 'family' ? 3 : 4}
        title={stage === 'identity' ? '이름, 생년월일을 알려주세요' :
          stage === 'family' ? '가족의 연락처를 정해주세요' : '함께할 친구를 골라주세요'}
        description={stage === 'identity' ? '오느른이 회원님의 생일을 기억해요.' :
          stage === 'family' ? '자신의 하루와 일정을 공유할 수 있어요.' : '당신을 도와드릴 수 있어요.'}/>
      <Tap label="뒤로" area={[12, 45, 55, 55]} onPress={back} disabled={busy}><BackMark/></Tap>
      {stage === 'identity' ? <>
        {birthPart ? <>
          <Tap label="생년월일 선택 닫기" area={[65, 90, 295, 245]} onPress={() => closeBirth()}/>
          <DateWheelSurface/>
        </> : <>
          <FieldLabel y={335} number={1}>이름</FieldLabel>
          <FieldOutline y={373}/>
          <TextInput accessibilityLabel="이름" value={identityName} onChangeText={setIdentityName} maxLength={80}
            placeholder="예: 허소윤" placeholderTextColor="#d2d2d2"
            autoCorrect={false} autoCapitalize="none" allowFontScaling={false} underlineColorAndroid="transparent"
            returnKeyType="next" onSubmitEditing={() => toggleBirth('year')} editable={!busy}
            onFocus={() => setFocusedBottom(425)} onBlur={() => setFocusedBottom(0)}
            style={[styles.entry, rect(37, 375, 286, 48)]}/>
          <SmallNote style={rect(28, 574, 304, 24)}>한 번 로그인하면 계속 유지돼요</SmallNote>
        </>}
        <FieldLabel y={birthPart ? 344 : 442} number={2}>생년월일</FieldLabel>
        {birthFields.map(({ part, label, x }) => {
          const active = birthPart === part;
          const value = birth[part];
          return <Pressable key={part} accessibilityRole="button" accessibilityLabel={value === undefined ? label : `${label} ${value}`}
            accessibilityState={{ expanded: active, disabled: busy }} disabled={busy}
            style={rect(x, birthPart ? 381 : 479, 93, 52)} onPress={() => toggleBirth(part)}>
            <DateFace active={active}>{String(value ?? label)}</DateFace>
          </Pressable>;
        })}
        {birthPart && <BirthWheel key={birthPart} part={birthPart} birth={birth}
          onPosition={value => { centeredBirth.current = value; }} onPick={closeBirth}/>}
      </> : stage === 'family' ? <>
        <FieldLabel y={335} number={1}>이름</FieldLabel>
        <FieldOutline y={373}/>
        <TextInput accessibilityLabel="가족 이름" value={name} onChangeText={setName} maxLength={32}
          placeholder="예: 가은이 (큰딸)" placeholderTextColor="#d2d2d2"
          autoCorrect={false} autoCapitalize="none" onFocus={() => setFocusedBottom(425)} onBlur={() => setFocusedBottom(0)}
          returnKeyType="next" onSubmitEditing={() => phoneInput.current?.focus()} allowFontScaling={false}
          underlineColorAndroid="transparent" style={[styles.entry, rect(37, 375, 286, 48)]}/>
        <FieldLabel y={442} number={2}>전화번호</FieldLabel>
        <FieldOutline y={479}/>
        <TextInput ref={phoneInput} accessibilityLabel="가족 전화번호" value={phone} maxLength={13}
          placeholder="예: 010-0000-0000" placeholderTextColor="#d2d2d2"
          onChangeText={value => setPhone(formatPhone(value))} keyboardType="phone-pad" onFocus={() => setFocusedBottom(531)}
          onBlur={() => setFocusedBottom(0)} allowFontScaling={false} underlineColorAndroid="transparent"
          style={[styles.entry, rect(37, 481, 286, 48)]}/>
        <Tap label="나중에 등록할게요" area={[90, 563, 180, 45]} onPress={() => void enterFriends()} disabled={busy}>
          <OnboardingText style={styles.skip}>나중에 등록할게요</OnboardingText>
        </Tap>
      </> : <Friends initial={initial} selected={selected} onSelect={setSelected} onMoving={setMoving}/>}
      {!birthPart && <Tap label="다음" area={[28, 625, 304, 52]} disabled={nextDisabled} onPress={() => {
        if (stage === 'identity') { void enterFamily(); return; }
        if (stage === 'friends') void finish();
        else { Keyboard.dismiss(); list.current?.scrollTo({ y: 0, animated: false }); setError(''); setConfirm(true); }
      }}>
        <ButtonFace label="다음" tone={nextDisabled ? 'disabled' : 'green'}/>
      </Tap>}
    </View>
    {confirm && <View role="dialog" aria-modal accessibilityViewIsModal style={StyleSheet.absoluteFill}>
      <ConfirmationSurface/>
      <OnboardingText weight="bold" style={styles.dialogPhone}>{phone}</OnboardingText>
      <OnboardingText style={styles.dialogQuestion}>해당 연락처로 등록할까요?</OnboardingText>
      <Tap label="취소" area={[46, 452, 127, 40]} disabled={busy} onPress={back}>
        <ButtonFace label="취소" tone="quiet"/>
      </Tap>
      <Tap label="등록" area={[186, 452, 127, 40]} disabled={busy}
        onPress={() => void enterFriends({ name: name.trim(), phone: phone.replace(/-/g, '') })}>
        <ButtonFace label="등록" tone="dialogGreen"/>
      </Tap>
    </View>}
    {!!error && <Text accessibilityRole="alert" style={[styles.error, rect(28, confirm ? 525 : 685, 304, 42)]}>{error}</Text>}
  </Canvas>;
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: '#fff' },
  scroller: { width: WIDTH, flexGrow: 0 },
  canvas: { width: WIDTH, height: HEIGHT, backgroundColor: '#fdfdfd' },
  brand: { flex: 1 },
  completionCopy: { ...rect(28, 149, 304, 184), gap: 16, alignItems: 'center' },
  completionTitle: { color: '#171717', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  privacy: { minHeight: 52, justifyContent: 'center' },
  status: { color: '#383130', fontSize: 14, textAlign: 'center', marginTop: 5 },
  link: { color: '#404040', textAlign: 'center', lineHeight: 52, textDecorationLine: 'underline' },
  entry: { paddingHorizontal: 5, paddingVertical: 0, outlineWidth: 0, fontSize: 16,
    fontFamily: 'OnboardingSemibold', color: '#797979' },
  birthWheel: { paddingVertical: BIRTH_ROW * 2 },
  birthRow: { height: BIRTH_ROW, alignItems: 'center', justifyContent: 'center' },
  birthNumber: { fontFamily: 'OnboardingMedium', fontSize: 45, color: '#000', includeFontPadding: false },
  skip: { color: '#555', fontSize: 16, lineHeight: 45, textAlign: 'center', textDecorationLine: 'underline' },
  dialogPhone: { ...rect(69, 360, 222, 35), textAlign: 'center', lineHeight: 35, color: '#00383d', fontSize: 20 },
  dialogQuestion: { ...rect(45, 396, 270, 26), textAlign: 'center', lineHeight: 24, color: '#777', fontSize: 18 },
  progressViewport: { ...rect(0, 0, WIDTH, 729), overflow: 'hidden', backgroundColor: '#fdfdfd' },
  progressGradient: rect(-180, 3, 720, 720),
  progressMessage: { ...rect(0, 339, WIDTH, 31), textAlign: 'center', lineHeight: 31, includeFontPadding: false,
    fontSize: 23, fontFamily: 'OnboardingBold', color: '#18211C' },
  progress: { ...rect(147, 379, 66, 28), textAlign: 'center', lineHeight: 25, includeFontPadding: false,
    color: '#fff', fontSize: 20 },
  error: { color: '#8B2525', fontSize: 14, textAlign: 'center', backgroundColor: '#FFF8EE', borderRadius: 6 },
  friendBackdrop: { ...rect(0, 0, WIDTH, 729), overflow: 'hidden', backgroundColor: FRIEND_BACKGROUND },
  friendGlow: rect(-80, 150.5, 520, 520),
  cards: { paddingHorizontal: (WIDTH - CENTER_CARD_WIDTH) / 2, paddingTop: 4, height: 366 },
  cardSlot: { width: CENTER_CARD_WIDTH, height: CENTER_CARD_HEIGHT, marginRight: CARD_STEP - CENTER_CARD_WIDTH,
    alignItems: 'center', justifyContent: 'center' },
  lastCard: { marginRight: 0 },
  card: { borderRadius: 20, backgroundColor: '#fdfdfd', boxShadow: '0px 4px 20px #20402F17' },
  portrait: { flex: 1, borderRadius: 20, overflow: 'hidden' },
});
