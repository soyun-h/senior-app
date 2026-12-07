import { registerRootComponent } from 'expo';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { AccessPermissionDialog } from '../../src/components/onboarding/AccessPermissionDialog';
import { TermsConsentSheet } from '../../src/components/onboarding/TermsConsentSheet';
import { ScheduleProvider } from '../../src/features/schedules/ScheduleProvider';
import { HomeScreen } from '../../src/screens/HomeScreen';

// The isolated preview uses fixture weather and never opens a permission prompt.
const url = new URL(window.location.href);
Object.defineProperty(navigator, 'permissions', { value: { query: async () => ({ state: 'denied' }) } });
const fetchOriginal = globalThis.fetch;
globalThis.fetch = (input, init) => {
  if (!String(input).startsWith('https://onboarding-preview.invalid/weather?')) return fetchOriginal(input, init);
  const time = new Date().toISOString();
  return Promise.resolve(Response.json({
    snapshot: { condition: 'rain', temperatureCelsius: 13, observedAt: time, forecastIssuedAt: time, forecastValidAt: time,
      observedPrecipitation: 1, forecastPrecipitation: 1, sky: 4, lightning: 0, source: 'KMA' },
    grid: { x: 60, y: 127 }, refreshedAt: time, cacheStatus: 'fresh',
  }));
};

function Preview() {
  const [screen, setScreen] = useState(url.searchParams.get('screen') === 'permissions' ? 'permissions' : 'terms');
  const { bottom } = useSafeAreaInsets();
  const overlay = screen !== 'home';
  return <View style={styles.container}>
    {screen !== 'terms' && <View aria-hidden={overlay} pointerEvents={overlay ? 'none' : 'auto'} style={styles.container}>
      <ScheduleProvider><HomeScreen/></ScheduleProvider>
    </View>}
    {screen === 'terms' && <TermsConsentSheet onNext={() => setScreen('permissions')} onClose={() => setScreen('home')}/>}
    {screen === 'permissions' && <AccessPermissionDialog onConfirm={() => setScreen('home')}/>}
    <View aria-hidden style={[styles.system, { height: bottom }]}>
      <Svg width="100%" height={50} viewBox="0 0 360 50">
        <Path d="M73 17v15m7-15v15m7-15v15M280 17l-7 7.5 7 7.5"
          fill="none" stroke="#808080" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
        <Rect x={172} y={17} width={15} height={15} rx={5} fill="none" stroke="#808080" strokeWidth={2}/>
      </Svg>
    </View>
  </View>;
}

function App() {
  // Emulate the system bar in the reference capture. Device insets belong to the app's provider.
  return <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 51, left: 0 }}>
    <Preview/>
  </SafeAreaInsetsContext.Provider>;
}

registerRootComponent(App);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  system: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 11, backgroundColor: '#F0F0F0' },
});
