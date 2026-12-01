import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_PREFERENCES, parsePreferences, PREFERENCES_KEY, type Preferences } from './preferences';

/*
 * 보기·듣기 설정을 앱 전체가 같이 쓰는 작은 저장소.
 * 설정 화면에서 저장하면 홈 대사창·목소리에 바로 반영된다.
 */
let current: Preferences = DEFAULT_PREFERENCES;
let loading: Promise<void> | undefined;
const listeners = new Set<(value: Preferences) => void>();

function load() {
  loading ??= AsyncStorage.getItem(PREFERENCES_KEY)
    .then(raw => { current = parsePreferences(raw); listeners.forEach(listener => listener(current)); })
    .catch(() => {});
  return loading;
}

export async function savePreferences(next: Preferences) {
  current = next;
  listeners.forEach(listener => listener(current));
  await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(next));
}

export function usePreferences() {
  const [value, setValue] = useState(current);
  useEffect(() => {
    listeners.add(setValue);
    setValue(current);
    void load();
    return () => { listeners.delete(setValue); };
  }, []);
  return value;
}
