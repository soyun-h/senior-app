import { useId, type ComponentProps } from 'react';
import { useFonts } from 'expo-font';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

const WIDTH = 360;
const PAPER = '#fdfdfd';
const GREEN = '#4ca376';

export const rect = (left: number, top: number, width: number, height: number) =>
  ({ position: 'absolute' as const, left, top, width, height });

const fonts = {
  OnboardingMedium: require('../../../assets/fonts/pretendard/Pretendard-Medium.otf'),
  OnboardingSemibold: require('../../../assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  OnboardingBold: require('../../../assets/fonts/pretendard/Pretendard-Bold.otf'),
};

export function useOnboardingFonts() {
  return useFonts(fonts);
}

type TextProps = ComponentProps<typeof Text>;
type Ink = 'medium' | 'semibold' | 'bold';
const fontFaces: Record<Ink, string> = {
  medium: 'OnboardingMedium', semibold: 'OnboardingSemibold', bold: 'OnboardingBold',
};

export function OnboardingText({ weight = 'medium', style, ...props }: TextProps & { weight?: Ink }) {
  return <Text {...props} allowFontScaling={false}
    style={[styles.text, { fontFamily: fontFaces[weight] }, style]}/>;
}

export function SystemStrip() {
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants" style={styles.systemStrip}>
    <Svg width={WIDTH} height={51} viewBox="0 0 360 51">
      <Path d="M73 17v15m7-15v15m7-15v15M280 17l-7 7.5 7 7.5"
        fill="none" stroke="#7c7c7c" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
      <Rect x={172} y={17} width={15} height={15} rx={5} fill="none" stroke="#7c7c7c" strokeWidth={2}/>
    </Svg>
  </View>;
}

export function BrandArtwork() {
  const gradientId = useId().replace(/[^\w-]/g, '') + '-brand';
  return <View accessible accessibilityLabel="오느른. 나의 일상을 챙기는 일정 관리 서비스" style={StyleSheet.absoluteFill}>
    <Svg width={WIDTH} height={729} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={gradientId} x1="87%" y1="0%" x2="8%" y2="100%">
          <Stop offset="0" stopColor="#fff"/>
          <Stop offset="0.49" stopColor="#ecf6eb"/>
          <Stop offset="1" stopColor="#c7e6c4"/>
        </LinearGradient>
      </Defs>
      <Rect width={WIDTH} height={729} fill={`url(#${gradientId})`}/>
    </Svg>
    <Svg width={212} height={82} style={rect(74, 306, 212, 82)} viewBox="0 0 212 82"
      fill="none" stroke="#489b70" strokeWidth={8.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M24 5.3h19L24.1 18.2a29.6 29.6 0 1 1-16 14.9L32 52l23-24"/>
      <Circle cx={106} cy={47.4} r={29.4}/>
      <Path d="M103 19.5v30.2h31.9"/>
      <Circle cx={178} cy={47.4} r={29.4}/>
      <Path d="M150.8 39.8h30m-8 17.1h31.6"/>
    </Svg>
    <OnboardingText weight="bold" style={styles.brandCaption}>나의 일상을 챙기는 일정 관리 서비스</OnboardingText>
  </View>;
}

export function BackMark() {
  return <Svg width={17} height={30} viewBox="0 0 17 30" style={styles.backMark}>
    <Path d="M14 2 3 15l11 13" fill="none" stroke="#080808" strokeWidth={3.6} strokeLinecap="square"/>
  </Svg>;
}

export function ScreenHeading({ step, title, description, dots = 4 }: {
  step: number; title: string; description: string; dots?: number;
}) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <View aria-hidden style={styles.dots}>
      {Array.from({ length: dots }, (_, index) => <View key={index}
        style={[styles.dot, index + 1 === step && styles.currentDot]}/>)}
    </View>
    <OnboardingText accessibilityRole="header" weight="bold" style={styles.heading}>{title}</OnboardingText>
    <OnboardingText weight="semibold" style={styles.description}>{description}</OnboardingText>
  </View>;
}

export function ProviderFace({ provider }: { provider: 'kakao' | 'google' }) {
  return <View pointerEvents="none" aria-hidden style={styles.provider}>
    <Svg width={21} height={21} viewBox="0 0 21 21">
      {provider === 'kakao'
        ? <Path fill={GREEN} d="M10.5 2C5 2 .5 5.5.5 9.7c0 2.7 1.8 5 4.6 6.3l-.9 3.6 4.4-2.7c.6.1 1.2.2 1.9.2 5.5 0 10-3.3 10-7.4S16 2 10.5 2Z"/>
        : <Path fill={GREEN} d="M10.5 1a9.5 9.5 0 1 0 0 19c5.5 0 9.1-3.9 9.1-9.3V9.2h-9.1v3.3h5.6a5.7 5.7 0 0 1-5.6 4 6 6 0 1 1 0-12c1.6 0 2.8.6 3.8 1.5l2.4-2.4A9.3 9.3 0 0 0 10.5 1Z"/>}
    </Svg>
    <OnboardingText weight="bold" style={styles.providerLabel}>
      {provider === 'kakao' ? '카카오로 시작하기' : '구글로 시작하기'}
    </OnboardingText>
  </View>;
}

export function ButtonFace({ label, tone = 'green' }: {
  label: string; tone?: 'green' | 'disabled' | 'quiet' | 'dialogGreen';
}) {
  const gradientId = useId().replace(/[^\w-]/g, '') + '-button';
  const isGreen = tone === 'green' || tone === 'dialogGreen';
  return <View pointerEvents="none" aria-hidden style={[styles.button,
    tone === 'green' && styles.nextActive, tone === 'disabled' && styles.nextDisabled,
    tone === 'quiet' && styles.quietButton, tone === 'dialogGreen' && styles.dialogGreen]}>
    {isGreen && <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={gradientId} x1={tone === 'green' ? '50%' : '0%'} y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor={tone === 'green' ? '#4ba375' : '#79c973'}/>
          <Stop offset="1" stopColor={tone === 'green' ? '#73bc73' : '#469d72'}/>
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" rx={tone === 'green' ? 26 : 10} fill={`url(#${gradientId})`}/>
    </Svg>}
    <OnboardingText weight="bold" style={[styles.buttonLabel, (tone === 'dialogGreen' || tone === 'quiet') && styles.dialogButtonLabel,
      tone === 'quiet' && styles.quietLabel]}>{label}</OnboardingText>
  </View>;
}

export function FieldLabel({ y, children, number }: { y: number; children: string; number: number }) {
  return <View aria-hidden pointerEvents="none" style={[rect(28, y, 304, 22), styles.fieldLabel]}>
    <OnboardingText weight="bold" style={styles.fieldName}>{children}</OnboardingText>
    <View style={styles.fieldNumber}><OnboardingText weight="bold" style={styles.numberLabel}>{number}</OnboardingText></View>
  </View>;
}

export function FieldOutline({ y }: { y: number }) {
  return <View aria-hidden pointerEvents="none" style={[rect(28, y, 304, 52), styles.fieldOutline]}/>;
}

export function DateFace({ active, children }: { active: boolean; children: string }) {
  return <View pointerEvents="none" aria-hidden style={[styles.fieldOutline, styles.dateFace, active && styles.activeDate]}>
    <OnboardingText weight="semibold" style={styles.dateText}>{children}</OnboardingText>
    <Svg width={15} height={10} viewBox="0 0 15 10">
      <Path d="m2 2 5.5 5.5L13 2" fill="none" stroke={active ? GREEN : '#7a7a7a'}
        strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"/>
    </Svg>
  </View>;
}

export function DateWheelSurface() {
  const id = useId().replace(/[^\w-]/g, '') + '-wheel';
  return <View pointerEvents="none" aria-hidden style={styles.dateSurface}>
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#f4f4f4"/><Stop offset="0.67" stopColor={PAPER}/>
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" rx={21} fill={`url(#${id})`}/>
    </Svg>
    <View style={styles.wheelHighlight}/>
  </View>;
}

export function ConfirmationSurface() {
  const circleId = useId().replace(/[^\w-]/g, '') + '-confirm';
  return <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
    <View style={styles.scrim}/>
    <View style={styles.confirmCard}>
      <Svg width={50} height={50} style={styles.confirmIcon} viewBox="0 0 50 50">
        <Defs><RadialGradient id={circleId}>
          <Stop offset="0" stopColor="#fff"/><Stop offset="1" stopColor="#eef6ed"/>
        </RadialGradient></Defs>
        <Circle cx={25} cy={25} r={25} fill={`url(#${circleId})`}/>
        <Path d="M24 37h-6.5a2.7 2.7 0 0 1-2.7-2.7V17a2.7 2.7 0 0 1 2.7-2.7h12a3 3 0 0 1 3 3v6.6M19.5 21h6m-6 5H24m-4.5 5h2.8"
          stroke={GREEN} strokeWidth={1.55} fill="none" strokeLinecap="round"/>
        <Circle cx={34} cy={31} r={6} stroke={GREEN} strokeWidth={1.55} fill="white"/>
        <Path d="m31.7 31 1.55 1.55 3-3.15" stroke={GREEN} strokeWidth={1.4} fill="none" strokeLinecap="round"/>
      </Svg>
    </View>
  </View>;
}

export function SmallNote({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  return <OnboardingText style={[styles.smallNote, style]}>{children}</OnboardingText>;
}

const styles = StyleSheet.create({
  text: { color: '#080808', includeFontPadding: false },
  systemStrip: { ...rect(0, 729, WIDTH, 51), backgroundColor: '#efefef' },
  brandCaption: { ...rect(40, 409, 280, 22), textAlign: 'center', color: '#00634d', fontSize: 13, lineHeight: 22 },
  backMark: { position: 'absolute', left: 15, top: 11 },
  dots: { ...rect(0, 52, WIDTH, 7), flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#d6d6d6' },
  currentDot: { backgroundColor: GREEN },
  heading: { ...rect(18, 149, 324, 34), fontSize: 24, lineHeight: 32, textAlign: 'center' },
  description: { ...rect(24, 195, 312, 51), color: '#636363', fontSize: 16, lineHeight: 24, textAlign: 'center' },
  provider: { ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: '#d6d6d6', borderRadius: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  providerLabel: { fontSize: 14, lineHeight: 18 },
  button: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  nextActive: { left: 1, borderRadius: 26, boxShadow: '0px 4px 8px #39996a44' },
  nextDisabled: { left: 1, borderRadius: 26, backgroundColor: '#d8d8d8' },
  quietButton: { borderRadius: 10, backgroundColor: '#f0f1f2' },
  dialogGreen: { borderRadius: 10 },
  buttonLabel: { color: '#fff', fontSize: 17, lineHeight: 22 },
  dialogButtonLabel: { fontSize: 15, lineHeight: 20 },
  quietLabel: { color: '#777' },
  fieldLabel: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  fieldName: { fontSize: 16, lineHeight: 20 },
  fieldNumber: { width: 16, height: 16, borderRadius: 8, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  numberLabel: { color: 'white', fontSize: 12, lineHeight: 15 },
  fieldOutline: { borderWidth: 1, borderColor: '#d6d6d6', borderRadius: 10, backgroundColor: PAPER },
  dateFace: { ...StyleSheet.absoluteFill, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  activeDate: { borderColor: GREEN },
  dateText: { color: '#797979', fontSize: 16, lineHeight: 23 },
  dateSurface: { ...rect(1, 445, 358, 284), overflow: 'hidden', borderTopLeftRadius: 21, borderTopRightRadius: 21 },
  wheelHighlight: { ...rect(29, 108, 303, 65), borderRadius: 10, backgroundColor: '#f0f0f0' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#0006' },
  confirmCard: { ...rect(28, 270, 304, 240), borderRadius: 20, backgroundColor: PAPER, boxShadow: '0px 4px 9px #0005' },
  confirmIcon: rect(127, 23, 50, 50),
  smallNote: { color: '#ccc', fontSize: 16, lineHeight: 22, textAlign: 'center' },
});
