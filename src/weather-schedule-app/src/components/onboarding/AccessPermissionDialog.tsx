import { Pressable, StyleSheet, Text, View } from 'react-native';
import { OnboardingFrame, OnboardingIcon, onboardingColors, onboardingText } from './OnboardingFrame';

const permissions = [
  { icon: 'microphone', title: '마이크 권한', description: '음성 인식과 아바타와 대화' },
  { icon: 'conversation', title: '음성 대화 동의', description: '홈 화면에서 바로 음성 대화 시작' },
  { icon: 'bell', title: '알람 권한', description: '일정 알림 받기' },
  { icon: 'camera', title: '카메라 접근 권한', description: '사진 인증 시 사진 촬영' },
] as const;

export function AccessPermissionDialog({ onConfirm, busy = false }: { onConfirm: () => void; busy?: boolean }) {
  return <OnboardingFrame kind="permissions">
    <View testID="access-dialog" style={styles.dialog}>
      <View style={styles.body}>
        <OnboardingIcon name="memo"/>
        <Text accessibilityRole="header" style={styles.title}>접근 권한 허용이 필요해요</Text>
        <View style={styles.items}>
          {permissions.map(({ icon, title, description }) => <View key={icon} style={styles.row}>
            <View style={styles.circle}><OnboardingIcon name={icon}/></View>
            <View style={styles.copy}>
              <Text style={styles.label}><Text style={styles.optional}>[선택]</Text> {title}</Text>
              <Text style={styles.description}>{description}</Text>
            </View>
          </View>)}
        </View>
      </View>
      <Pressable testID="access-confirm" accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={onConfirm} style={styles.confirm}>
        <Text style={styles.confirmText}>확인</Text>
      </Pressable>
    </View>
  </OnboardingFrame>;
}

const styles = StyleSheet.create({
  dialog: { width: '100%', maxWidth: 304, borderRadius: 20, overflow: 'hidden', backgroundColor: '#FFF' },
  body: { paddingHorizontal: 49, paddingTop: 45, minHeight: 431, paddingBottom: 35 },
  title: { marginTop: 5, fontFamily: onboardingText.bold, fontSize: 20, lineHeight: 25, color: '#000' },
  items: { marginTop: 33 },
  row: { flexDirection: 'row', alignItems: 'center', columnGap: 11, minHeight: 60 },
  circle: { width: 41, height: 41, borderRadius: 21, borderWidth: 1, borderColor: '#CBCBCB', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, marginRight: -18 },
  label: { fontFamily: onboardingText.bold, fontSize: 16, lineHeight: 21, color: '#000' },
  optional: { color: onboardingColors.green },
  description: { color: '#BCBCBC', fontFamily: onboardingText.regular, fontSize: 12, lineHeight: 16, marginTop: 3 },
  confirm: { minHeight: 49, alignItems: 'center', justifyContent: 'center', backgroundColor: onboardingColors.green },
  confirmText: { fontFamily: onboardingText.semiBold, fontSize: 16, lineHeight: 22, color: '#FFF' },
});
