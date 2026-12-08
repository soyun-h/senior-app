import type { ReactNode } from 'react';
import { Asset } from 'expo-asset';
import { useFonts } from 'expo-font';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop, SvgUri } from 'react-native-svg';

const icons = {
  memo: [require('../../../assets/onboarding/memo-check.svg'), 27, 27],
  microphone: [require('../../../assets/onboarding/Microphone.svg'), 18, 23],
  conversation: [require('../../../assets/onboarding/Conversation.svg'), 21, 20],
  bell: [require('../../../assets/onboarding/bell.svg'), 19, 22],
  camera: [require('../../../assets/onboarding/camera.svg'), 20, 16],
} as const;

export function OnboardingIcon({ name }: { name: keyof typeof icons }) {
  const [asset, width, height] = icons[name];
  return <SvgUri uri={Asset.fromModule(asset).uri} width={width} height={height}/>;
}

export const onboardingColors = { green: '#4EA674', gray: '#F0F0F0' };
export const onboardingText = { regular: 'OnboardingRegular', semiBold: 'OnboardingSemiBold', bold: 'OnboardingBold' };
const fonts = {
  OnboardingRegular: require('../../../assets/fonts/pretendard/Pretendard-Regular.otf'),
  OnboardingSemiBold: require('../../../assets/fonts/pretendard/Pretendard-SemiBold.otf'),
  OnboardingBold: require('../../../assets/fonts/pretendard/Pretendard-Bold.otf'),
};

export function OnboardingFrame({ kind, children }: { kind: 'terms' | 'permissions'; children: ReactNode }) {
  const [ready, failure] = useFonts(fonts);
  const { top, bottom, left, right } = useSafeAreaInsets();
  const terms = kind === 'terms';
  const dialogInset = Math.max(top, bottom);
  return <View style={styles.frame} accessibilityViewIsModal accessibilityRole="dialog">
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, !terms && styles.dim]}>
      {terms && <Svg width="100%" height="100%" viewBox="0 0 360 729" preserveAspectRatio="none">
        <Defs><LinearGradient id="terms-background" gradientUnits="userSpaceOnUse" x1="360" y1="0" x2="200" y2="350">
          <Stop offset="0" stopColor="#808080"/><Stop offset="1" stopColor="#747B73"/>
        </LinearGradient></Defs>
        <Rect width="360" height="729" fill="url(#terms-background)"/>
      </Svg>}
    </View>
    <ScrollView style={styles.fill} contentContainerStyle={[
      styles.content, terms ? styles.bottom : styles.center,
      { paddingTop: terms ? top + 16 : dialogInset, paddingBottom: terms ? bottom : dialogInset,
        paddingLeft: left + (terms ? 0 : 28), paddingRight: right + (terms ? 0 : 28) },
    ]} keyboardShouldPersistTaps="handled" overScrollMode="never">
      {(ready || failure) && children}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  frame: { ...StyleSheet.absoluteFill, zIndex: 10 },
  dim: { backgroundColor: 'rgba(0,0,0,0.5)' },
  fill: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center' },
  bottom: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center' },
});
