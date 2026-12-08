import { Pressable, StyleSheet, View } from 'react-native';
import { HomeIcon, type IconName } from './HomeIcon';
import { NavigationActiveArtwork } from './NavigationActiveArtwork';
import { HomeText } from './HomeText';
export function HomeButton({ icon, label, selected = false, navigationTab = false, navigationScale = 1, onPress }: { icon: IconName; label: string; selected?: boolean; navigationTab?: boolean; navigationScale?: number; onPress?: () => void }) {
  const home = icon === 'home';
  const active = navigationTab && selected;
  const alignment = navigationTab ? navigationIconAlignment[icon as NavigationIcon] : undefined;
  const scale = navigationScale;
  const glyphStyle = alignment ? { left: alignment.x * scale, top: alignment.y * scale } : undefined;
  return <Pressable accessibilityRole={navigationTab ? 'tab' : 'button'} accessibilityLabel={label} aria-selected={navigationTab ? selected : undefined} accessibilityState={{ selected, disabled: !onPress }} disabled={!onPress} onPress={onPress} style={[styles.button, navigationTab && { width: 48 * scale, minHeight: 48 * scale, height: 70 * scale, flexShrink: 0 }]}>
    <View style={[styles.circle, navigationTab && { width: 48 * scale, height: 48 * scale, borderRadius: 24 * scale }, active && styles.active]}>
      {active && <NavigationActiveArtwork scale={scale}/>}
      <View pointerEvents="none" style={glyphStyle}><HomeIcon name={icon} artworkScale={(alignment?.scale ?? 1) * scale} tint={active ? '#FFFFFF' : home ? '#4EA674' : undefined}/></View>
    </View>
    {icon !== 'settings' && <HomeText style={[styles.label,navigationTab && [styles.navigationLabel, { width: 48 * scale, height: 17 * scale, lineHeight: 17 * scale, fontSize: 12 * scale, marginTop: 5 * scale }],active&&styles.activeLabel]}>{label}</HomeText>}
  </Pressable>;
}
type NavigationIcon = 'alarm' | 'home' | 'calendar';
// Optical offsets in dp, measured from rendered SVG ink rather than its viewBox.
// Both states share one 48dp circle and the same SVG, size and optical offsets.
const navigationIconAlignment: Record<NavigationIcon, { x: number; y: number; scale: number }> = {
  alarm: { x: 0.1, y: 0.65, scale: 1 },
  home: { x: 0.75, y: -1.5, scale: 0.9 },
  calendar: { x: 0.15, y: 0.6, scale: 1 },
};
const styles = StyleSheet.create({
  button: { width: 48, minHeight: 48, alignItems: 'center' },
  navigationLabel: { textAlign:'center',includeFontPadding:false },
  circle: { width: 48, height: 48, flexShrink:0,overflow:'visible', borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.88)', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 2px 6px rgba(20,70,40,0.08)' },
  active: { backgroundColor: 'transparent', boxShadow: 'none' },
  label: { fontSize: 12, color: '#737373', marginTop: 5 },
  activeLabel: { color: '#4EA674', fontWeight: '700' },
});
