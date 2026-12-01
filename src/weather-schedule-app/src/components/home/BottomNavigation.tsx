import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { HomeButton } from './HomeButton';
import { bottomTabs, type BottomNavigationProps } from '../../navigation/bottomTabs';

export const HOME_CANVAS_WIDTH = 360;
export const HOME_CANVAS_HEIGHT = 730;

export function homeCanvasScale(width: number, availableHeight: number) {
  return Math.min(width / HOME_CANVAS_WIDTH, availableHeight / HOME_CANVAS_HEIGHT);
}

export function useBottomNavigationLayout() {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const availableHeight = height - top - bottom;
  const scale = homeCanvasScale(width, availableHeight);
  return { scale, bottomInset: bottom, lift: (availableHeight - HOME_CANVAS_HEIGHT * scale) / 2 };
}

/** Parent controls the active route. */
export function BottomNavigation({ activeTab, onNavigate, enabledTabs }: BottomNavigationProps) {
  const { scale, bottomInset, lift } = useBottomNavigationLayout();
  return <View pointerEvents="box-none" testID="bottom-navigation" style={[styles.bar, {
    bottom: bottomInset + lift,
    width: HOME_CANVAS_WIDTH * scale, height: 80 * scale,
  }]} accessibilityLabel="하단 내비게이션">
    {/* 흰 바탕을 화면 맨 아래까지 잇는다(화면 비율이 360×730과 달라 생기는 아래 띠를 덮음, 문한나) */}
    <View pointerEvents="none" style={[styles.background, { height: 66 * scale + lift + bottomInset, bottom: -(lift + bottomInset) }]}/>
    <View pointerEvents="box-none" style={[styles.items, { paddingHorizontal: 43 * scale }]}>
      {bottomTabs.map(tab => <HomeButton
        key={tab.id}
        icon={tab.icon}
        label={tab.label}
        selected={activeTab === tab.id}
        navigationTab
        navigationScale={scale}
        onPress={onNavigate && (!enabledTabs || enabledTabs.includes(tab.id)) ? () => onNavigate(tab.id) : undefined}
      />)}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  bar: { position: 'absolute', alignSelf: 'center' },
  background: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'white' },
  items: { flexDirection: 'row', justifyContent: 'space-between' },
});
