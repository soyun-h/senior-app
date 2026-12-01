/*
 * 보기·듣기 설정 (글자 크기, 캐릭터 목소리 빠르기, 소리 크기).
 * 이 휴대폰 안에만 저장한다(서버·데이터베이스를 쓰지 않음).
 * 화면과 무관한 순수 데이터·함수라 앱과 테스트가 함께 쓴다.
 */

export type TextSize = 'normal' | 'large' | 'xlarge';
export type VoiceSpeed = 'slow' | 'normal';
export type VoiceVolume = 'low' | 'normal';

export interface Preferences {
  textSize: TextSize;
  voiceSpeed: VoiceSpeed;
  voiceVolume: VoiceVolume;
}

export const DEFAULT_PREFERENCES: Preferences = { textSize: 'normal', voiceSpeed: 'normal', voiceVolume: 'normal' };

export const TEXT_SIZES: { value: TextSize; label: string; scale: number }[] = [
  { value: 'normal', label: '보통', scale: 1 },
  { value: 'large', label: '크게', scale: 1.15 },
  { value: 'xlarge', label: '아주 크게', scale: 1.3 },
];

export const VOICE_SPEEDS: { value: VoiceSpeed; label: string; rate: number }[] = [
  { value: 'slow', label: '천천히', rate: 0.85 },
  { value: 'normal', label: '보통', rate: 1 },
];

export const VOICE_VOLUMES: { value: VoiceVolume; label: string; volume: number }[] = [
  { value: 'low', label: '작게', volume: 0.5 },
  { value: 'normal', label: '보통', volume: 1 },
];

export const PREFERENCES_KEY = 'settings.preferences';

/** 저장된 글을 읽는다. 잘못된 값은 기본값으로 바꾼다. */
export function parsePreferences(raw: string | null | undefined): Preferences {
  let data: Partial<Record<keyof Preferences, unknown>> = {};
  try { data = raw ? JSON.parse(raw) ?? {} : {}; } catch { data = {}; }
  const pick = <T extends string>(value: unknown, options: { value: T }[], fallback: T) =>
    options.some(option => option.value === value) ? value as T : fallback;
  return {
    textSize: pick(data.textSize, TEXT_SIZES, DEFAULT_PREFERENCES.textSize),
    voiceSpeed: pick(data.voiceSpeed, VOICE_SPEEDS, DEFAULT_PREFERENCES.voiceSpeed),
    voiceVolume: pick(data.voiceVolume, VOICE_VOLUMES, DEFAULT_PREFERENCES.voiceVolume),
  };
}

export const textScale = (p: Preferences) => TEXT_SIZES.find(size => size.value === p.textSize)?.scale ?? 1;
/** 글자 크기 설정에 맞춘 크기(정수) */
export const scaled = (size: number, p: Preferences) => Math.round(size * textScale(p));
export const voiceRate = (p: Preferences) => VOICE_SPEEDS.find(speed => speed.value === p.voiceSpeed)?.rate ?? 1;
export const voiceVolume = (p: Preferences) => VOICE_VOLUMES.find(volume => volume.value === p.voiceVolume)?.volume ?? 1;
