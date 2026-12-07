import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Animated, AppState, BackHandler, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop, SvgXml } from 'react-native-svg';
import { BlurTargetView, BlurView } from 'expo-blur';
import { useFonts } from 'expo-font';
import { imageFor } from '../features/avatar/characterAssets';
import { getCharacter } from '../features/avatar/characterConfig';
import type { CharacterId } from '../features/avatar/characterTypes';
import type { AndroidBridge } from '../features/android/bridge';
import { classifyVideoCallAnswer, videoCallScript } from '../features/android/videoCall';
import { videoCallIcons } from './videoCallIcons';

type CallDetails = { character: CharacterId; time: string; title: string };
type Stage = 'incoming' | 'call' | 'ended';
type Icon = keyof typeof videoCallIcons | 'end';

export function alarmCharacter(value?: string | null): CharacterId {
  return value === 'char2' || value === 'char3' || value === 'char4' || value === 'char5' ? value : 'char1';
}

function CallIcon({ icon, size }: { icon: Icon; size: number }) {
  return icon === 'end'
    ? <Image source={require('../../assets/video-call/end.png')} style={{ width: size, height: size }} resizeMode="contain"/>
    : <SvgXml xml={videoCallIcons[icon]} width={size} height={size}/>;
}

function useCallScale() {
  const [size, setSize] = useState({ width: 360, height: 729 });
  const [loaded] = useFonts({
    CallBold: require('../../assets/fonts/pretendard/Pretendard-Bold.otf'),
    CallRegular: require('../../assets/fonts/pretendard/Pretendard-Regular.otf'),
  });
  return { size, setSize, scale: Math.min(size.width / 360, size.height / 729), loaded };
}

// Existing avatar portraits with only their neutral backdrop removed.
const callProfiles = {
  char1: require('../../assets/video-call/profile-char1.png'),
  char2: require('../../assets/video-call/profile-char2.png'),
  char3: require('../../assets/video-call/profile-char3.png'),
  char4: require('../../assets/video-call/profile-char4.png'),
  char5: require('../../assets/video-call/profile-char5.png'),
};

// Optical face centers measured on the existing 256px incoming portraits.
const profileFraming: Record<CharacterId, { x: number; y: number; zoom: number }> = {
  char1: { x: 127, y: 145, zoom: 1.12 },
  char2: { x: 98, y: 143, zoom: 1.18 },
  char3: { x: 134, y: 170, zoom: 1.04 },
  char4: { x: 118, y: 148, zoom: 1.08 },
  char5: { x: 114, y: 138, zoom: 1.09 },
};

const ripplePhases = [0, 1 / 3, 2 / 3];
function IncomingRipples({ u }: { u: number }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let mounted = true;
    let animation: Animated.CompositeAnimation | undefined;
    const media = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;
    const update = (reduced: boolean) => {
      if (!mounted) return;
      animation?.stop();
      progress.setValue(0);
      if (!reduced && !media?.matches) {
        animation = Animated.loop(Animated.timing(progress, {
          toValue: 1, duration: 5100, easing: Easing.linear, isInteraction: false,
          useNativeDriver: Platform.OS !== 'web',
        }));
        animation.start();
      }
    };
    const change = () => update(media?.matches ?? false);
    media?.addEventListener('change', change);
    void AccessibilityInfo.isReduceMotionEnabled().then(update, () => update(false));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => {
      mounted = false;
      media?.removeEventListener('change', change);
      subscription.remove();
      animation?.stop();
    };
  }, [progress]);
  return <View pointerEvents="none" style={{ position: 'absolute', left: 20 * u, top: 188 * u,
    width: 320 * u, height: 320 * u }}>
    {ripplePhases.map(phase => {
      const travel = Animated.modulo(Animated.add(progress, phase), 1);
      return <Animated.View key={phase} testID="incoming-ripple" style={[StyleSheet.absoluteFill, {
        borderRadius: 160 * u,
        opacity: travel.interpolate({ inputRange: [0, 0.18, 0.7, 1], outputRange: [0, 0.65, 0.36, 0] }),
        transform: [{ scale: travel.interpolate({ inputRange: [0, 1], outputRange: [0.37, 1.12] }) }],
      }]}>
        <Svg width="100%" height="100%">
          <Defs><RadialGradient id={`call-ripple-${phase}`}>
            <Stop offset="64%" stopColor="#68B77E" stopOpacity={0}/>
            <Stop offset="81%" stopColor="#68B77E" stopOpacity={0.34}/>
            <Stop offset="91%" stopColor="#C0ECD0" stopOpacity={0.42}/>
            <Stop offset="100%" stopColor="#C0ECD0" stopOpacity={0}/>
          </RadialGradient></Defs>
          <Rect width="100%" height="100%" fill={`url(#call-ripple-${phase})`}/>
        </Svg>
      </Animated.View>;
    })}
  </View>;
}

export function VideoCallView({ details, stage, caption, elapsed, notice, busy, listening,
  onAccept, onDecline, onSkip, onHome }: {
  details: CallDetails; stage: Stage; caption?: string; elapsed?: number;
  notice?: string; busy?: boolean; listening?: boolean;
  onAccept?: () => void; onDecline?: () => void; onSkip?: () => void;
  onHome?: () => void;
}) {
  const { setSize, scale: u, loaded } = useCallScale();
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const [profileFailed, setProfileFailed] = useState(false);
  useEffect(() => setProfileFailed(false), [details.character]);
  const profile = callProfiles[details.character];
  const framing = profileFraming[details.character];
  const profileSize = 118 * u;
  const portraitBottom = 118 * (0.5 + (1 - framing.y / 256) * framing.zoom);
  const name = getCharacter(details.character).name;
  const portrait = details.character === 'char1'
    ? stage === 'ended' ? require('../../assets/video-call/char1-ok.png') : require('../../assets/video-call/char1-wave.png')
    : imageFor(details.character, stage === 'ended' ? 'ok' : 'wave');
  const box = (x: number, y: number, w: number, h: number) => ({
    position: 'absolute' as const, left: x * u, top: y * u, width: w * u, height: h * u,
  });
  const font = (size: number, bold = false) => ({
    fontSize: size * u, fontFamily: loaded ? bold ? 'CallBold' : 'CallRegular' : undefined,
    fontWeight: bold ? '700' as const : '500' as const, color: '#080d0c', textAlign: 'center' as const,
  });
  const clock = `${String(Math.floor((elapsed ?? 0) / 60)).padStart(2, '0')}:${String((elapsed ?? 0) % 60).padStart(2, '0')}`;
  const iconButton = (label: string, icon: Icon, x: number, y: number, size: number, color: string,
    iconSize: number, onPress?: () => void) =>
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!onPress || busy} onPress={onPress}
      style={[box(x, y, size, size), styles.center, styles.shadow, { borderRadius: size * u / 2, backgroundColor: color }]}>
      <CallIcon icon={icon} size={iconSize * u}/>
    </Pressable>;

  return <View testID={stage === 'incoming' ? 'ringing-alarm' : 'video-call-screen'} style={styles.root}
    onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width > 0 && layout.height > 0) setSize({ width: layout.width, height: layout.height });
    }}>
    <View style={{ width: 360 * u, height: 729 * u, overflow: 'hidden' }}>
      <BlurTargetView ref={blurTarget} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={require('../../assets/alarm/background.png')} resizeMode="stretch"
        style={[StyleSheet.absoluteFill, { width: '100%', height: '107%' }]}/>
      {stage !== 'incoming' && <Image source={portrait}
        resizeMode={stage === 'ended' ? 'contain' : 'cover'} style={[box(0, stage === 'ended' ? 270 : 273, 360, stage === 'ended' ? 405 : 456), { borderBottomLeftRadius: 20 * u, borderBottomRightRadius: 20 * u }]}/>}
      </BlurTargetView>
      {stage === 'incoming' && <>
        <Text style={[box(12, 50, 336, 45), font(30, true)]}>{name}의 전화가 왔어요!</Text>
        <Text numberOfLines={2} style={[box(25, 108, 310, 56), font(18), { color: '#657581' }]}>
          {details.time} {details.title}
        </Text>
        <IncomingRipples u={u}/>
        <Svg width={225 * u} height={225 * u} style={box(67.5, 235.5, 225, 225)}>
          <Defs><RadialGradient id="call-halo">
            <Stop offset="0%" stopColor="#74C073" stopOpacity={0.50}/>
            <Stop offset="51%" stopColor="#74C073" stopOpacity={0.38}/>
            <Stop offset="100%" stopColor="#74C073" stopOpacity={0}/>
          </RadialGradient></Defs>
          <Rect width="100%" height="100%" fill="url(#call-halo)"/>
        </Svg>
        <View style={[box(121, 289, 118, 118), styles.profile]}>
          {profile && !profileFailed
            ? <Image accessibilityLabel={name + ' 프로필'} source={profile} onError={() => setProfileFailed(true)}
              style={{
                position: 'absolute',
                width: profileSize * framing.zoom,
                height: profileSize * framing.zoom,
                left: profileSize * (0.5 - framing.x / 256 * framing.zoom),
                top: profileSize * (0.5 - framing.y / 256 * framing.zoom),
              }}/>
            : <Text accessibilityLabel="프로필 이미지 없음" style={font(22, true)}>{name.slice(0, 1)}</Text>}
          {profile && !profileFailed && portraitBottom < 118 &&
            <Svg pointerEvents="none" width={profileSize} height={16 * u}
              style={box(0, portraitBottom - 15, 118, 16)}>
              <Defs><LinearGradient id="profile-edge" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#FFF" stopOpacity={0}/>
                <Stop offset="100%" stopColor="#FFF"/>
              </LinearGradient></Defs>
              <Rect width="100%" height="100%" fill="url(#profile-edge)"/>
            </Svg>}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="받기" onPress={onAccept} style={box(22, 598, 104, 104)}>
          <Image source={require('../../assets/video-call/receive-accept.png')} style={styles.fill}/>
        </Pressable>
        <View style={[box(155, 637, 50, 18), styles.center, { flexDirection: 'row', gap: 11 * u }]}>
          {['#4AA174', '#93CAA9', '#D9EDE1'].map(color => <View key={color} style={{ width: 7 * u, height: 7 * u, borderRadius: 4 * u, backgroundColor: color }}/>)}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="거절" onPress={onDecline} style={box(220, 581, 129, 129)}>
          <Image source={require('../../assets/video-call/receive-decline.png')} style={styles.fill}/>
        </Pressable>
      </>}
      {stage === 'call' && <>
        <Text style={[box(0, 50, 360, 42), font(30, true)]}>{name}</Text>
        <Text style={[box(0, 106, 360, 28), font(18), { color: '#657581' }]}>{clock}</Text>
        <View accessibilityLabel="사용자 카메라 미리보기 사용 불가"
          style={[box(239, 138, 93, 124), styles.center, { backgroundColor: '#e7eee9', borderRadius: 10 * u }]}>
          <CallIcon icon="cameraOff" size={26 * u}/>
          <Text style={[font(11), { color: '#33493f', marginTop: 6 * u }]}>카메라 꺼짐</Text>
        </View>
        <View testID="call-glass" pointerEvents="none" style={[box(0, 533, 360, 196), styles.glass,
          { borderTopLeftRadius: 22 * u, borderTopRightRadius: 22 * u }]}>
          <BlurView blurTarget={blurTarget} blurMethod="dimezisBlurViewSdk31Plus"
            intensity={28} tint="light" style={StyleSheet.absoluteFill}/>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs><LinearGradient id="call-glass-tint" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.65}/>
              <Stop offset="100%" stopColor="#F0EDEF" stopOpacity={0.31}/>
            </LinearGradient></Defs>
            <Rect width="100%" height="100%" fill="url(#call-glass-tint)"/>
          </Svg>
        </View>
        <Text accessibilityLiveRegion="polite" numberOfLines={2}
          style={[box(20, 555, 320, 53), font(18), { lineHeight: 26 * u }]}>{caption}</Text>
        {iconButton('카메라 전환', 'switch', 28, 627, 64, '#535750', 33)}
        {iconButton('통화 종료', 'end', 153, 627, 64, 'transparent', 80, onSkip)}
        {iconButton('카메라 사용 불가', 'cameraOff', 268, 627, 64, '#535750', 35)}
        {(notice || listening) && <Text accessibilityLiveRegion="polite" numberOfLines={2}
          style={[box(12, 694, 336, 32), font(13, true)]}>{notice || '듣고 있어요…'}</Text>}
      </>}
      {stage === 'ended' && <>
        <Text style={[box(0, 47, 360, 94), font(30, true), { lineHeight: 44 * u }]}>다음에는 꼭{'\n'}사진 인증 해주세요!</Text>
        <Pressable accessibilityRole="button" onPress={onHome}
          style={[box(29, 625, 303, 52), styles.center, styles.homeShadow, { backgroundColor: '#4EA674', borderRadius: 26 * u }]}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs><LinearGradient id="call-home" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#4EA674"/><Stop offset="37%" stopColor="#4EA674"/><Stop offset="100%" stopColor="#72C17B"/>
            </LinearGradient></Defs>
            <Rect width="100%" height="100%" rx={26 * u} fill="url(#call-home)"/>
          </Svg>
          <Text style={[font(18, true), { color: '#fff', zIndex: 1 }]}>홈으로</Text>
        </Pressable>
      </>}
    </View>
  </View>;
}

export function ActiveVideoCall({ details, callKey, bridge, onDecision, onHome }: {
  details: CallDetails; callKey: string; bridge: AndroidBridge;
  onDecision: (decision: 'photo' | 'skip') => Promise<void>; onHome: () => void;
}) {
  const [stage, setStage] = useState<'call' | 'ended'>('call');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [notice, setNotice] = useState('');
  const operation = useRef(0);
  const deciding = useRef(false);
  const speechKey = `video-speech:${callKey}`;
  const inputKey = `video-input:${callKey}`;

  async function stopMedia() {
    await Promise.allSettled([bridge.stopVoice({ key: speechKey }), bridge.stopHomeRecognition({ key: inputKey })]);
  }

  useEffect(() => {
    const revision = ++operation.current;
    const lines = videoCallScript(details.title, details.time);
    const active = () => revision === operation.current;
    let requestingPermission = false;
    let cancelWait: (() => void) | undefined;
    const interrupt = () => {
      if (!active() || requestingPermission) return;
      operation.current++;
      cancelWait?.();
      setListening(false);
      void stopMedia();
      if (!deciding.current) setNotice('음성 응답이 중단됐어요. 통화 종료를 눌러 주세요.');
    };
    const subscription = AppState.addEventListener('change', state => { if (state === 'background') interrupt(); });
    const hide = () => { if (document.hidden) interrupt(); };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', hide);
    const start = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    async function say(line: string) {
      if (!active()) return;
      setCaption(line);
      try { await bridge.speak({ key: speechKey, text: line }); }
      catch { if (active()) setNotice('음성을 재생할 수 없어 자막으로 안내해요.'); }
    }
    async function recognize() {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        setListening(true);
        return await Promise.race([
          bridge.recognizeOnHome({ key: inputKey }).catch(() => ({})),
          new Promise<{ text?: string }>(resolve => {
            cancelWait = () => resolve({});
            timeout = setTimeout(cancelWait, 9000);
          }),
        ]);
      } finally {
        clearTimeout(timeout);
        cancelWait = undefined;
        if (active()) setListening(false);
      }
    }
    void (async () => {
      try {
        for (const line of lines) {
          if (!active()) return;
          await say(line);
        }
        if (!active()) return;
        requestingPermission = true;
        const allowed = await bridge.homeMicrophoneStatus();
        const granted = active() && (allowed.granted || (await bridge.requestHomeMicrophone()).granted);
        requestingPermission = false;
        if (!active()) return;
        if (!granted) { setNotice('마이크 권한이 없어요. 통화 종료를 눌러 주세요.'); return; }
        if (typeof document !== 'undefined' && document.hidden) { interrupt(); return; }
        for (let attempt = 0; attempt < 3 && active(); attempt++) {
          const result = await recognize();
          if (!active()) return;
          const decision = classifyVideoCallAnswer('text' in result ? result.text : undefined);
          if (decision) { await decide(decision); return; }
          await bridge.stopHomeRecognition({ key: inputKey });
          if (!active()) return;
          if (attempt < 2) await say('다시 여쭐게요. 사진으로 기록하시겠어요?');
        }
        if (active()) setNotice('응답을 확인하지 못했어요. 통화 종료를 눌러 주세요.');
      } catch {
        if (active()) setNotice('음성 인식을 사용할 수 없어요. 통화 종료를 눌러 주세요.');
      }
    })();
    return () => {
      operation.current++;
      cancelWait?.();
      subscription.remove();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', hide);
      clearInterval(timer);
      void stopMedia();
    };
  }, [bridge, callKey, details.title, details.time]);

  async function decide(decision: 'photo' | 'skip') {
    if (deciding.current || stage === 'ended') return;
    deciding.current = true;
    operation.current++;
    setListening(false);
    setBusy(true);
    try {
      await stopMedia();
      await onDecision(decision);
      if (decision === 'skip') setStage('ended');
    } catch {
      setNotice('선택을 저장하지 못했어요. 다시 눌러 주세요.');
    } finally {
      deciding.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stage === 'ended') onHome(); else void decide('skip');
      return true;
    });
    return () => sub.remove();
  });

  return <VideoCallView details={details} stage={stage} caption={caption}
    elapsed={elapsed} notice={notice} busy={busy} listening={listening}
    onSkip={() => void decide('skip')} onHome={onHome}/>;
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fafcfb' },
  center: { alignItems: 'center', justifyContent: 'center' },
  fill: { width: '100%', height: '100%' },
  profile: { borderRadius: 999, overflow: 'hidden', backgroundColor: 'white', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#76be71', shadowOpacity: 0.6, shadowRadius: 20, shadowOffset: { width: 0, height: 0 } },
  shadow: { shadowColor: '#274638', shadowOpacity: 0.16, shadowRadius: 5, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  glass: { overflow: 'hidden', borderWidth: 1, borderColor: '#ffffff83' },
  homeShadow: { shadowColor: '#4EA674', shadowOpacity: 0.43, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
});
