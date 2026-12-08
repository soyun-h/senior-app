/*
 * 홈 이벤트(생일·설날·추석).
 * 홈을 열면 평소처럼 날씨·인사 대사를 먼저 들려주고, 그 대사가 끝나면 이벤트 대사와 이벤트 이미지를
 * 잠깐 보여 준 뒤 기본 이미지로 돌아간다. 같은 이벤트는 하루에 한 번만 보여 준다.
 * 이벤트 대사는 아직 녹음이 없어 대사창 글자로만 나온다.
 */
import type { CharacterId, Pose } from './characterTypes.ts';
import { birthdayLines, isBirthday } from './birthdayGreeting.ts';

export type HomeEventKind = 'birthday' | 'seollal' | 'chuseok';

export interface HomeEvent {
  kind: HomeEventKind;
  /** 하루 한 번만 보여 주기 위한 이름. 예: 'seollal:2027-02-07' */
  key: string;
  text: string;
  pose: Pose;
}

/** 이벤트 이미지를 보여 주는 시간. 지나면 기본 이미지로 돌아간다. */
export const HOME_EVENT_MS = 6000;
/** 첫 대사가 끝났다는 신호가 오지 않아도(웹 자동 재생 차단 등) 이 시간이 지나면 이벤트를 시작한다. */
export const HOME_EVENT_FALLBACK_MS = 8000;

/**
 * 설날·추석 당일(양력). 음력 명절이라 해마다 바뀌므로 미리 적어 둔다.
 * 앞뒤 하루(연휴 3일) 동안 이벤트를 보여 준다. 2031년 이후는 여기에 추가한다.
 */
export const HOLIDAYS: Record<number, { seollal: string; chuseok: string }> = {
  2027: { seollal: '02-07', chuseok: '09-15' },
  2028: { seollal: '01-26', chuseok: '10-03' },
  2029: { seollal: '02-13', chuseok: '09-22' },
  2030: { seollal: '02-03', chuseok: '09-12' },
};

export const holidayLines = {
  seollal: {
    char1: '새해 복 많이 받으세요! 떡국 드셨어요? 나비는 벌써 두 그릇 먹었어요!',
    char2: '새해 복 많이 받으세요. 떡국은 드셨나요? 올해도 제가 꼼꼼히 챙겨 드릴게요.',
    char3: '새해 복 많이 받으세요. 떡국 따뜻하게 드시고, 올해도 건강하게 지내세요.',
    char4: '새해 복 많이 받으세요! 떡국 드셨어요? 올해도 힘차게 같이 가요!',
    char5: '새해 복 많이 받으세요. 떡국은 드셨어요? 올해도 잘 부탁드려요.',
  },
  chuseok: {
    char1: '즐거운 추석이에요! 송편 드셨어요? 나비는 깨송편이 제일 좋아요!',
    char2: '즐거운 추석 보내세요. 송편은 드셨나요? 오늘은 일정보다 가족과의 시간을 먼저 챙기세요.',
    char3: '풍성한 한가위 보내세요. 송편 드시고, 오늘은 마음 편히 쉬어 가세요.',
    char4: '즐거운 추석이에요! 송편 드셨어요? 보름달 보면서 소원도 꼭 빌어요!',
    char5: '즐거운 추석 보내세요. 송편 드셨어요? 오늘은 푹 쉬셨으면 좋겠어요.',
  },
} as const satisfies Record<'seollal' | 'chuseok', Record<CharacterId, string>>;

function dateKey(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** 오늘이 설날·추석 연휴(당일과 앞뒤 하루)인지 본다. */
export function holidayOn(now: Date): 'seollal' | 'chuseok' | undefined {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const year of [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]) {
    const days = HOLIDAYS[year];
    if (!days) continue;
    for (const kind of ['seollal', 'chuseok'] as const) {
      const [month, day] = days[kind].split('-').map(Number);
      const diff = Math.round((today.getTime() - new Date(year, month - 1, day).getTime()) / 86_400_000);
      if (Math.abs(diff) <= 1) return kind;
    }
  }
  return undefined;
}

/** 오늘의 홈 이벤트. 생일이 명절과 겹치면 생일을 먼저 챙긴다. */
export function homeEvent(characterId: CharacterId, { birthday, now }: { birthday?: string | null; now: Date }): HomeEvent | undefined {
  const day = dateKey(now);
  if (isBirthday(birthday, now)) {
    return { kind: 'birthday', key: `birthday:${day}`, text: birthdayLines[characterId], pose: 'birthday' };
  }
  const holiday = holidayOn(now);
  if (holiday) return { kind: holiday, key: `${holiday}:${day}`, text: holidayLines[holiday][characterId], pose: 'hanbok' };
  return undefined;
}
