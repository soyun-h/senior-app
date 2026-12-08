import { useEffect, useId, useRef, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo, Animated, BackHandler, Easing, Image, Pressable, ScrollView,
  StyleSheet, Text, useWindowDimensions, View, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';

function LinearGradient({ colors, locations, start, end, style, children }: {
  children?: ReactNode; colors: string[]; locations?: number[]; start?: { x: number; y: number };
  end?: { x: number; y: number }; style?: ViewStyle | ViewStyle[];
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return <View pointerEvents="none" style={[style, { overflow: 'hidden' }]}>
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs><SvgGradient id={id} x1={`${(start?.x ?? 0.5) * 100}%`} y1={`${(start?.y ?? 0) * 100}%`}
        x2={`${(end?.x ?? 0.5) * 100}%`} y2={`${(end?.y ?? 1) * 100}%`}>
        {colors.map((color, index) => <Stop key={color} offset={locations?.[index] ?? index / (colors.length - 1)} stopColor={color}/>)}
      </SvgGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`}/>
    </Svg>
    {children && <View style={{ zIndex: 1 }}>{children}</View>}
  </View>;
}

const iconPaths = {
  back: 'm15 5-7 7 7 7',
  close: 'm5 5 14 14M19 5 5 19',
  flash: 'm13 2-9 12h7l-1 8 10-12h-7z',
  switch: 'M3 7h4l2-3h6l2 3h4v13H3zM8 13a4 4 0 0 1 7-2m1-2v3h-3M16 15a4 4 0 0 1-7 2m-1 2v-3h3',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0Z',
  check: 'm5 12 4 4 10-10',
  share: 'M12 20V4m-6 6 6-6 6 6',
  sparkle: 'M12 0c0 7 3 10 12 12-9 2-12 5-12 12 0-7-3-10-12-12C9 10 12 7 12 0Z',
};

const box = (u: number, x: number, y: number, width: number, height: number) => ({
  position: 'absolute' as const, left: x * u, top: y * u, width: width * u, height: height * u,
});

function Icon({ name, size, color, stroke = 1.8 }: { name: keyof typeof iconPaths; size: number; color: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d={iconPaths[name]} fill={name === 'sparkle' ? color : 'none'} stroke={name === 'sparkle' ? 'none' : color}
        strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function Label({ u, size, weight = '500', color = '#111', style, children, ...props }: TextProps & { u: number; size: number; weight?: '500' | '600' | '700' | '800'; color?: string; children: ReactNode }) {
  return <Text allowFontScaling={false} style={[{ fontSize: size * u, color, fontWeight: weight, includeFontPadding: false }, style]} {...props}>{children}</Text>;
}

function CameraStage({ u, capture, onClose, switchCamera, busy, available, error }: {
  u: number; capture: () => void; onClose: () => void; switchCamera: () => void;
  busy: boolean; available: boolean; error: string;
}) {
  const guideColor = 'rgba(255,255,255,.75)';
  const corner = { borderColor: guideColor };
  return (
    <View style={[styles.camera, { height: 729 * u }]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,.24)' }]} />
      {([
        ['switch', '카메라 전환', 18, 43, switchCamera],
        ['flash', '플래시', 157, 43, undefined],
        ['close', '닫기', 295, 39, onClose],
      ] as const).map(([icon, label, x, y, action]) => (
        <Pressable key={icon} accessibilityRole="button" accessibilityLabel={label}
          disabled={!action || busy} onPress={action} style={[box(u, x, y, 54, 48), styles.center]}>
          <Icon name={icon} size={33 * u} color="white" />
        </Pressable>
      ))}
      <Label u={u} size={29} weight="700" color="white" style={[box(u, 0, 153, 360, 44), styles.textCenter]}>사진 기록 촬영</Label>
      <View pointerEvents="none" style={[box(u, 39, 249, 285, 275), styles.center]}>
        <View style={[box(u, 0, 0, 33, 33), corner, { borderTopWidth: 4 * u, borderLeftWidth: 4 * u }]} />
        <View style={[box(u, 252, 0, 33, 33), corner, { borderTopWidth: 4 * u, borderRightWidth: 4 * u }]} />
        <View style={[box(u, 0, 242, 33, 33), corner, { borderBottomWidth: 4 * u, borderLeftWidth: 4 * u }]} />
        <View style={[box(u, 252, 242, 33, 33), corner, { borderBottomWidth: 4 * u, borderRightWidth: 4 * u }]} />
        <Label u={u} size={23} weight="700" color={guideColor}>네모 안에 맞춰주세요</Label>
      </View>
      {error ? <Label u={u} size={14} color="white" style={[box(u, 20, 580, 320, 46), styles.textCenter]}>{error}</Label> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="사진 촬영" disabled={!available || busy}
        onPress={capture} style={[box(u, 135.5, 593, 89, 89), styles.center]}>
        <LinearGradient colors={['#289367', '#63ac7a', '#c5edbf']} style={[StyleSheet.absoluteFill, { borderRadius: 45 * u }]} />
        <View style={[styles.center, { width: 75 * u, height: 75 * u, borderRadius: 38 * u, backgroundColor: 'white' }]}>
          <Icon name="camera" size={47 * u} color="#43a570" />
        </View>
      </Pressable>
    </View>
  );
}

function ReviewStage({ u, uri, mission, retake, register, busy, error, retained }: {
  u: number; uri: string; mission: Mission; retake: () => void; register: () => void;
  busy: boolean; error: string; retained: boolean;
}) {
  return (
    <View style={{ height: 934 * u }}>
      <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기" disabled={busy || retained} onPress={retake}
        style={[box(u, 29, 47, 47, 47), styles.center, styles.surface, { borderRadius: 24 * u, zIndex: 1 }]}>
        <Icon name="back" size={29 * u} color="#777b78" />
      </Pressable>
      <View pointerEvents="none" style={[box(u, 76, 47, 208, 48), styles.center]}>
        <Label u={u} size={29} weight="700">기록하기</Label>
      </View>
      <View style={[box(u, 29, 168, 303, 301), { borderRadius: 10 * u, overflow: 'hidden', backgroundColor: '#eef3ee' }]}>
        <Image source={{ uri }} accessibilityLabel="기록할 사진" resizeMode="cover" style={StyleSheet.absoluteFill} />
        <Pressable accessibilityRole="button" disabled={busy || retained} onPress={retake} style={[box(u, 16, 16, 106, 29), styles.row, styles.center,
          { borderRadius: 16 * u, backgroundColor: 'rgba(255,255,255,.8)', gap: 5 * u }]}>
          <Icon name="camera" size={17 * u} color="#555" />
          <Label u={u} size={15} color="#555">재촬영</Label>
        </Pressable>
      </View>
      <View style={[box(u, 29, 502, 304, 24), styles.row, { gap: 6 * u }]}>
        <Icon name="check" size={17 * u} color="#348a65" stroke={4} />
        <Label u={u} size={17} weight="700">무엇을 수행했나요?</Label>
      </View>
      <View accessibilityLabel={mission.name + ' ' + mission.time + ' 선택됨'}
        style={[box(u, 29, 542, 304, 52), styles.row, { borderRadius: 10 * u, overflow: 'hidden', paddingHorizontal: 19 * u }]}>
        <LinearGradient colors={['#c6e8c2', '#a8d9a3']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.center, { width: 24 * u, height: 24 * u, borderRadius: 12 * u, borderWidth: 1.5 * u,
          borderColor: '#47a172', backgroundColor: '#47a172' }]}>
          <Icon name="check" size={17 * u} color="white" stroke={3.5} />
        </View>
        <Label u={u} size={17} weight="700" color="#05483d" numberOfLines={2} style={{ marginLeft: 24 * u, flex: 1 }}>{mission.name}</Label>
        <Label u={u} size={15.5} color="#328867">{mission.time}</Label>
      </View>
      {!!error && <Label accessibilityRole="alert" u={u} size={14} color="#92342b" style={[box(u, 29, 608, 303, 49), styles.textCenter]}>{error}</Label>}
      <Pressable accessibilityRole="button" disabled={busy} onPress={register}
        style={[box(u, 29, 824, 303, 53), styles.center, styles.surface, { borderRadius: 27 * u, opacity: busy ? .48 : 1 }]}>
        <LinearGradient colors={['#459f72', '#75c37a']} locations={[.35, 1]} style={[StyleSheet.absoluteFill, { borderRadius: 27 * u }]} />
        <Label u={u} size={17} weight="700" color="white">등록하기</Label>
      </Pressable>
    </View>
  );
}

const sparkles = [[266, 296, 16, 22], [281, 284, 6, 6], [296, 269, 5, 5],
  [50, 379, 16, 22], [79, 361, 10, 10], [67, 355, 5, 5]];

function useCompletionMotion(u: number) {
  const arrival = useRef(new Animated.Value(0)).current;
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let active = true;
    let loop: Animated.CompositeAnimation | undefined;
    const animate = (reduced: boolean) => {
      if (!active) return;
      arrival.stopAnimation();
      loop?.stop();
      if (reduced) {
        arrival.setValue(1);
        shimmer.setValue(0);
        return;
      }
      arrival.setValue(0);
      Animated.timing(arrival, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }).start();
      shimmer.setValue(0);
      loop = Animated.loop(Animated.timing(shimmer, { toValue: 1, duration: 1650, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
      loop.start();
    };
    AccessibilityInfo.isReduceMotionEnabled().then(animate, () => animate(false));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', animate);
    return () => { active = false; subscription.remove(); arrival.stopAnimation(); loop?.stop(); };
  }, [arrival, shimmer]);

  const map = <T extends number | string>(times: number[], values: T[]) => arrival.interpolate({ inputRange: times, outputRange: values });
  const beat = [0, .06, .18, .42, .61, .79, 1];
  const bounce = (distance: number) => ({
    opacity: map(beat, [0, 0, .85, 1, 1, 1, 1]),
    transform: [
      { translateY: map(beat, [22, 22, 18, -12, 4, -3, 0].map((n) => n * u * distance)) },
      { scaleX: map(beat, [.58, .58, .83, .98, 1.045, .99, 1]) },
      { scaleY: map(beat, [.38, .38, .62, 1.1, .955, 1.021, 1]) },
    ],
  });
  const paper = (start: number, x: number, angle: number, opacity: number) => {
    const times = [0, start, .52, .72, 1];
    return {
      opacity: map(times, [0, 0, opacity, opacity, opacity]),
      transform: [
        { translateX: map(times, [0, 0, x * .42, x * 1.12, x].map((n) => n * u)) },
        { translateY: map(times, [14, 14, -7, 2, 0].map((n) => n * u)) },
        { rotate: map(times, [0, 0, angle * .55, angle * 1.45, angle].map((n) => n + 'deg')) },
      ],
    };
  };
  const sparkleScale = (index: number) => {
    const offset = index / 6;
    const value = (t: number) => .55 + .85 * (.5 - .5 * Math.cos(2 * Math.PI * (t + offset)));
    const points = [0, .25, .5, .75, 1];
    return shimmer.interpolate({ inputRange: points, outputRange: points.map(value) });
  };
  return { bounce, paper, sparkleScale };
}

function CompleteStage({ u, uri, mission, recipient, hasGuardians, share, close, busy, note }: {
  u: number; uri: string; mission: Mission; recipient?: string; hasGuardians: boolean; share: () => void;
  close: () => void; busy: boolean; note: string;
}) {
  const { bounce, paper, sparkleScale } = useCompletionMotion(u);
  const message = [mission.time, mission.name, '완료했어요!'].filter(Boolean).join(' ');
  const card = box(u, 104, 233, 151, 197);
  return (
    <View style={{ height: 729 * u }}>
      <Animated.View style={[card, { borderRadius: 11 * u, backgroundColor: '#f0f6ef' }, paper(.3, -24, -14, .7)]} />
      <Animated.View style={[card, { borderRadius: 11 * u, backgroundColor: '#e7f2e5' }, paper(.24, -12, -8, 1)]} />
      <Animated.Image source={{ uri }} accessibilityLabel="기록 완료 사진" resizeMode="cover"
        style={[card, { borderRadius: 9 * u }, bounce(1)]} />
      {sparkles.map(([x, y, width, height], index) => (
        <Animated.View key={x} pointerEvents="none" style={[box(u, x, y, width, height), styles.center,
          { transform: [{ scale: sparkleScale(index) }] }]}>
          {width === 16 ? <Icon name="sparkle" size={width * u} color="#7ec492" />
            : <View style={[StyleSheet.absoluteFill, { borderRadius: height * u, backgroundColor: '#b8e2b4' }]} />}
        </Animated.View>
      ))}
      <Animated.View style={[box(u, 0, 459, 360, 32), styles.center, bounce(.58)]}>
        <Label u={u} size={24} weight="800" color="#006957">기록 완료!</Label>
      </Animated.View>
      <View style={[box(u, 28, 517, 304, 157), styles.surface, { borderRadius: 22 * u }]}>
        <Label u={u} size={16} weight="700" style={[box(u, 16, 24, 272, 24), styles.textCenter]}>{recipient ? recipient + '님에게 공유해보아요' : hasGuardians ? '기본 보호자를 선택해 주세요' : '등록된 보호자가 없어요'}</Label>
        <Label u={u} size={11.5} color="#727773" numberOfLines={1} style={[box(u, 16, 56, 272, 18), styles.textCenter]}>{note}</Label>
        <Pressable accessibilityRole="button" accessibilityLabel="가족 공유" disabled={!recipient || busy} onPress={share}
          style={[box(u, 16, 89, 272, 35), styles.row, { gap: 8 * u }, !recipient && styles.shareUnavailable]}>
          <View style={[styles.center, { flex: 1, height: 35 * u, borderRadius: 25 * u, backgroundColor: '#f0f0f0' }]}>
            <Label u={u} size={14.5} weight="600" numberOfLines={1}>{message}</Label>
          </View>
          <LinearGradient colors={['#3CAA75', '#CCEBC5']} style={[styles.center, { width: 34 * u, height: 34 * u, borderRadius: 17 * u }]}>
            <Icon name="share" size={20 * u} color="white" />
          </LinearGradient>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" disabled={busy} onPress={close}
        style={[box(u, 29, 680, 302, 44), styles.center]}>
        <Label u={u} size={16} color="#006957">홈으로</Label>
      </Pressable>
    </View>
  );
}

type Mission = { name: string; time: string };
type Props = {
  mission: Mission; photoUri?: string; complete: boolean; retained: boolean; busy: boolean;
  available: boolean; notice: string; recipient?: string; hasGuardians: boolean; onCapture: () => void;
  onSwitch: () => void; onRetake: () => void; onRegister: () => void;
  onShare: () => void; onClose: () => void;
};

export function AlarmPhotoStages(props: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const u = Math.min(Math.max(1, width - insets.left - insets.right), 430) / 360;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const stage = props.complete ? 'complete' : props.photoUri ? 'review' : 'camera';
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [stage]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!props.busy) {
        if (stage === 'review' && !props.retained) props.onRetake();
        else props.onClose();
      }
      return true;
    });
    return () => subscription.remove();
  }, [stage, props.busy, props.retained, props.onClose, props.onRetake]);
  return <View style={[styles.page, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
    <ScrollView ref={scroll} style={{ width: 360 * u }} showsVerticalScrollIndicator={false}>
      {stage === 'camera' && <CameraStage u={u} available={props.available} busy={props.busy}
        capture={props.onCapture} onClose={props.onClose} switchCamera={props.onSwitch}
        error={props.notice || (props.available ? '' : '설치형 Android 앱에서 사진을 찍을 수 있어요.')}/>}
      {stage === 'review' && props.photoUri && <ReviewStage u={u} uri={props.photoUri} mission={props.mission}
        retake={props.onRetake} register={props.onRegister} busy={props.busy} retained={props.retained} error={props.notice}/>}
      {stage === 'complete' && props.photoUri && <CompleteStage u={u} uri={props.photoUri} mission={props.mission}
        recipient={props.recipient} hasGuardians={props.hasGuardians} share={props.onShare} close={props.onClose} busy={props.busy}
        note={props.notice || (props.recipient ? '오늘의 기록을 가족과 공유해보세요.' : props.hasGuardians ? '설정에서 가족 공유 대상을 정할 수 있어요.' : '보호자는 설정에서 등록할 수 있어요.')}/>}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', backgroundColor: '#fdfdfd' },
  center: { alignItems: 'center', justifyContent: 'center' },
  textCenter: { textAlign: 'center' },
  shareUnavailable: { opacity: 0.55 },
  row: { flexDirection: 'row', alignItems: 'center' },
  camera: { backgroundColor: '#252d28' },
  surface: { backgroundColor: '#fff', elevation: 2, shadowColor: '#293f32', shadowOpacity: .12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
});
