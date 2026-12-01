import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { OnboardingFrame, OnboardingIcon, onboardingColors, onboardingText } from './OnboardingFrame';

const items = [
  { id: 'terms', label: '[필수] 서비스 이용약관 동의' },
  { id: 'privacy', label: '[필수] 개인정보 수집 및 이용 동의' },
  { id: 'sensitive', label: '[선택] 건강정보 등 민감정보 처리 동의' },
  { id: 'conversation', label: '[선택] 서비스 내 대화 데이터 활용 동의' },
  { id: 'marketing', label: '[선택] 마케팅 정보 수신 동의' },
] as const;
type ItemId = typeof items[number]['id'];

function Check({ checked }: { checked: boolean }) {
  return <Svg width={16} height={12} viewBox="0 0 16 12">
    <Defs><LinearGradient id="onboarding-check" x1="0%" y1="100%" x2="100%" y2="0%">
      <Stop offset="0%" stopColor="#C4E4AD"/><Stop offset="52%" stopColor="#167A5B"/><Stop offset="100%" stopColor="#4EA674"/>
    </LinearGradient></Defs>
    <Path d="M2 5.5l4.3 4.1L14 2" fill="none" stroke={checked ? 'url(#onboarding-check)' : '#9CA3AF'}
      strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>;
}

export function TermsConsentSheet({ onNext, onClose }: { onNext: () => void; onClose: () => void }) {
  const [selected, setSelected] = useState<ItemId[]>([]);
  const all = selected.length === items.length;
  const canContinue = selected.includes('terms') && selected.includes('privacy');
  return <OnboardingFrame kind="terms">
    <View testID="terms-sheet" style={styles.sheet}>
      <View style={styles.titleRow}>
        <OnboardingIcon name="memo"/>
        <Text accessibilityRole="header" style={styles.title}>이용약관 동의가 필요해요</Text>
      </View>
      <Pressable testID="terms-select-all" accessibilityRole="checkbox" aria-checked={all} accessibilityState={{ checked: all }}
        onPress={() => setSelected(all ? [] : items.map(item => item.id))} style={[styles.row, styles.selectAll]}>
        <Check checked={all}/><Text style={[styles.text, styles.allText]}>전체 동의하기</Text>
      </Pressable>
      <View style={styles.items}>
        {items.map(({ id, label }) => {
          const checked = selected.includes(id);
          return <Pressable key={id} accessibilityRole="checkbox" aria-checked={checked} accessibilityState={{ checked }} style={styles.row}
            onPress={() => setSelected(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id])}>
            <Check checked={checked}/><Text style={styles.text}>{label}</Text>
          </Pressable>;
        })}
      </View>
      <Pressable testID="terms-next" accessibilityRole="button" accessibilityState={{ disabled: !canContinue }}
        disabled={!canContinue} onPress={onNext} style={styles.next}>
        <Text style={styles.nextText}>동의하고 다음</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}><Text style={styles.closeText}>닫기</Text></Pressable>
    </View>
  </OnboardingFrame>;
}

const styles = StyleSheet.create({
  sheet: { width: '100%', maxWidth: 440, backgroundColor: '#FFF', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 28, paddingTop: 49, paddingBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', columnGap: 13, marginLeft: 13, marginBottom: 23, minHeight: 27 },
  title: { flexShrink: 1, fontFamily: onboardingText.bold, fontSize: 20, lineHeight: 25, color: '#000' },
  row: { flexDirection: 'row', alignItems: 'center', columnGap: 12, paddingHorizontal: 13, paddingVertical: 4, minHeight: 30 },
  selectAll: { minHeight: 42, borderRadius: 10, backgroundColor: onboardingColors.gray },
  items: { marginTop: 16 },
  text: { flexShrink: 1, fontFamily: onboardingText.regular, fontSize: 16, lineHeight: 21, color: '#000' },
  allText: { fontFamily: onboardingText.semiBold },
  next: { minHeight: 49, marginTop: 23, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: onboardingColors.green },
  nextText: { fontFamily: onboardingText.semiBold, fontSize: 16, lineHeight: 22, color: '#FFF' },
  close: { minHeight: 44, marginTop: 13, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: onboardingText.semiBold, fontSize: 16, lineHeight: 21, color: '#808080' },
});
