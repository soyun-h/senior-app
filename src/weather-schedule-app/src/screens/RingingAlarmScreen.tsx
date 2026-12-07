import { useFonts } from 'expo-font';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export function RingingAlarmScreen({ time, title, onPhoto, onSkip }: {
  time: string;
  title: string;
  onPhoto: () => void;
  onSkip: () => void;
}) {
  const [fontsLoaded] = useFonts({
    AlarmRegular: require('../../assets/fonts/pretendard/Pretendard-Regular.otf'),
    AlarmBold: require('../../assets/fonts/pretendard/Pretendard-Bold.otf'),
  });
  const bold = fontsLoaded ? 'AlarmBold' : undefined;
  return <View testID="ringing-alarm" style={styles.screen}>
    <Image source={require('../../assets/alarm/background.png')} style={styles.background} resizeMode="stretch" accessibilityIgnoresInvertColors />
    <View style={styles.details}>
      <Text style={[styles.time, { fontFamily: bold }]} maxFontSizeMultiplier={1.15}>{time}</Text>
      <Text style={[styles.title, { fontFamily: bold }]} numberOfLines={3} maxFontSizeMultiplier={1.3}>{title}</Text>
    </View>
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" onPress={onSkip} style={styles.skip}>
        <Text style={[styles.skipText, fontsLoaded && { fontFamily: 'AlarmRegular' }]}>오늘은 건너뛰기</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onPhoto} style={styles.photo}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
          <Defs><LinearGradient id="alarm-button" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#489F72"/><Stop offset="44%" stopColor="#4DA274"/><Stop offset="100%" stopColor="#6BBB77"/>
          </LinearGradient></Defs>
          <Rect width="100%" height="100%" rx={26} fill="url(#alarm-button)"/>
        </Svg>
        <Text style={[styles.photoText, { fontFamily: bold }]}>완료 사진 기록하기</Text>
      </Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fafcfb', justifyContent: 'space-between', overflow: 'hidden' },
  background: { ...StyleSheet.absoluteFill, width: '100%', height: '107%' },
  details: { paddingTop: '11%', paddingHorizontal: 24, alignItems: 'center' },
  time: { color: '#167969', fontSize: 80, lineHeight: 91, fontWeight: '700', textAlign: 'center' },
  title: { marginTop: 16, color: '#00383e', fontSize: 30, lineHeight: 36, fontWeight: '700', textAlign: 'center' },
  actions: { paddingHorizontal: 29, paddingBottom: '14.4%', gap: 17 },
  skip: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  skipText: { color: '#5c5f60', fontSize: 17, textDecorationLine: 'underline' },
  photo: { height: 52, borderRadius: 26, backgroundColor: '#489f72', justifyContent: 'center', alignItems: 'center',
    shadowColor: '#378e5e', shadowOpacity: 0.4, shadowOffset: { width: 0, height: 3 }, shadowRadius: 5, elevation: 4 },
  photoText: { color: 'white', fontSize: 18, fontWeight: '700' },
});
