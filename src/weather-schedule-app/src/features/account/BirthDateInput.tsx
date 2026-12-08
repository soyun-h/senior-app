import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { BirthDateFields } from './birthDate';

const fields = [
  { key: 'year', label: '년', placeholder: '1950', length: 4 },
  { key: 'month', label: '월', placeholder: '3', length: 2 },
  { key: 'day', label: '일', placeholder: '15', length: 2 },
] as const;

export function BirthDateInput({ value, onChange, error, disabled }: {
  value: BirthDateFields; onChange(value: BirthDateFields): void; error: string; disabled: boolean;
}) {
  return <View style={styles.group}>
    <Text style={styles.title}>생년월일 (선택)</Text>
    <View style={styles.row}>
      {fields.map(({ key, label, placeholder, length }) => <View key={key} style={[styles.field, key === 'year' && styles.year]}>
        <Text style={styles.label}>{label}</Text>
        <TextInput accessibilityLabel={`생년월일 ${label}`} inputMode="numeric" maxLength={length}
          editable={!disabled} value={value[key]} placeholder={placeholder} placeholderTextColor="#58736C"
          onChangeText={text => onChange({ ...value, [key]: text.replace(/[^0-9]/g, '') })} style={styles.input}/>
      </View>)}
    </View>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  field: { flex: 1, gap: 4, minWidth: 0 },
  year: { flex: 1.5 },
  title: { fontSize: 21, fontWeight: '600', color: '#003C40' },
  label: { fontSize: 18, color: '#003C40' },
  input: { minHeight: 54, borderWidth: 1, borderColor: '#A4C6B3', borderRadius: 10,
    paddingHorizontal: 8, backgroundColor: '#FFFFFF', color: '#003C40', fontSize: 22 },
  error: { fontSize: 18, lineHeight: 26, color: '#8C241E' },
});
