import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HOME_EVENT_FALLBACK_MS, type HomeEvent } from './homeEvents';

const STORAGE_KEY = 'homeEvent.lastShown';

/**
 * 첫 대사(날씨·인사)가 끝나면 오늘의 이벤트를 한 번 시작한다.
 * 이미 오늘 보여 준 이벤트면 다시 보여 주지 않는다(앱을 껐다 켜도 그대로).
 */
export function useHomeEvent(event: HomeEvent | undefined, firstLineDone: boolean) {
  const [shownKey, setShownKey] = useState<string | null | undefined>(undefined);
  const [active, setActive] = useState<HomeEvent>();

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY).then(value => { if (alive) setShownKey(value); }, () => { if (alive) setShownKey(null); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!event || active || shownKey === undefined || shownKey === event.key) return;
    const start = () => {
      setActive(event);
      setShownKey(event.key);
      void AsyncStorage.setItem(STORAGE_KEY, event.key).catch(() => {});
    };
    if (firstLineDone) { start(); return; }
    const timer = setTimeout(start, HOME_EVENT_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [event?.key, firstLineDone, shownKey, active]);

  return active;
}
