/* 캐릭터 포즈 이미지 연결표. Expo는 require 경로가 리터럴이어야 번들에 포함한다.
 * 새 포즈는 assets/characters/charN/charN_<pose>.jpg로 저장하고 아래 표에 추가한다.
 * 홈 화면은 idle과 상황별 자세(wave·ok·encourage), 이벤트 자세(birthday 생일 케이크, hanbok 설날·추석 한복)를 고정 이미지로 표시한다. */
import type { ImageSourcePropType } from 'react-native';
import type { CharacterId, Pose } from './characterTypes';

export const CHARACTER_IMAGES: Record<CharacterId, Partial<Record<Pose, ImageSourcePropType>>> = {
  char1: {
    profile: require('../../../assets/characters/char1/char1_profile.jpg'),
    idle: require('../../../assets/characters/char1/char1_idle.jpg'),
    wave: require('../../../assets/characters/char1/char1_wave.jpg'),
    ok: require('../../../assets/characters/char1/char1_ok.jpg'),
    encourage: require('../../../assets/characters/char1/char1_encourage.jpg'),
    birthday: require('../../../assets/characters/char1/char1_birthday.jpg'),
    hanbok: require('../../../assets/characters/char1/char1_idle_hanbok.jpg'),
  },
  char2: {
    profile: require('../../../assets/characters/char2/char2_profile.jpg'),
    idle: require('../../../assets/characters/char2/char2_idle.jpg'),
    wave: require('../../../assets/characters/char2/char2_wave.jpg'),
    ok: require('../../../assets/characters/char2/char2_ok.jpg'),
    encourage: require('../../../assets/characters/char2/char2_encourage.jpg'),
    birthday: require('../../../assets/characters/char2/char2_birthday.jpg'),
    hanbok: require('../../../assets/characters/char2/char2_idle_hanbok.jpg'),
  },
  char3: {
    profile: require('../../../assets/characters/char3/char3_profile.jpg'),
    idle: require('../../../assets/characters/char3/char3_idle.jpg'),
    wave: require('../../../assets/characters/char3/char3_wave.jpg'),
    ok: require('../../../assets/characters/char3/char3_ok.jpg'),
    encourage: require('../../../assets/characters/char3/char3_encourage.jpg'),
    birthday: require('../../../assets/characters/char3/char3_birthday.jpg'),
    hanbok: require('../../../assets/characters/char3/char3_idle_hanbok.jpg'),
  },
  char4: {
    profile: require('../../../assets/characters/char4/char4_profile.jpg'),
    idle: require('../../../assets/characters/char4/char4_idle.jpg'),
    wave: require('../../../assets/characters/char4/char4_wave.jpg'),
    ok: require('../../../assets/characters/char4/char4_ok.jpg'),
    encourage: require('../../../assets/characters/char4/char4_encourage.jpg'),
    birthday: require('../../../assets/characters/char4/char4_birthday.jpg'),
    hanbok: require('../../../assets/characters/char4/char4_idle_hanbok.jpg'),
  },
  char5: {
    profile: require('../../../assets/characters/char5/char5_profile.jpg'),
    idle: require('../../../assets/characters/char5/char5_idle.jpg'),
    wave: require('../../../assets/characters/char5/char5_wave.jpg'),
    ok: require('../../../assets/characters/char5/char5_ok.jpg'),
    encourage: require('../../../assets/characters/char5/char5_encourage.jpg'),
    birthday: require('../../../assets/characters/char5/char5_birthday.jpg'),
    hanbok: require('../../../assets/characters/char5/char5_idle_hanbok.jpg'),
  },
};

/** 없는 포즈는 대체 포즈로 연결한다. 예: encourage가 없으면 idle. */
const FALLBACK: Partial<Record<Pose, Pose>> = { encourage: 'idle', wave: 'idle', ok: 'idle', profile: 'idle', birthday: 'idle', hanbok: 'idle' };
/** 윤곽선 이름이 자세 이름과 다른 경우. 한복 파일은 charN_idle_hanbok(자세_옷) 규칙을 따른다. */
const OUTLINE_NAME: Partial<Record<Pose, string>> = { hanbok: 'idle_hanbok' };
export function outlineKey(id: CharacterId, pose: Pose): string { return `${id}_${OUTLINE_NAME[pose] ?? pose}`; }
export function hasImage(id: CharacterId, pose: Pose): boolean { return !!CHARACTER_IMAGES[id]?.[pose]; }
export function resolvePose(id: CharacterId, pose: Pose): Pose {
  let current: Pose | undefined = pose;
  for (let i = 0; i < 2 && current; i++) {
    if (hasImage(id, current)) return current;
    current = FALLBACK[current];
  }
  return 'idle';
}
export function imageFor(id: CharacterId, pose: Pose): ImageSourcePropType {
  return CHARACTER_IMAGES[id][resolvePose(id, pose)] as ImageSourcePropType;
}
