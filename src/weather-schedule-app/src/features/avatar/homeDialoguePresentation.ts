import type { WeatherCondition } from '../weather/types.ts';
import type { CharacterId, HomeDialogueSituation, HomeSituation, Pose } from './characterTypes.ts';
import { homeDialogueLines } from './homeDialogueLines.ts';
import { birthdayLines, isBirthday } from './birthdayGreeting.ts';

export interface HomeDialogueContext {
  now: Date;
  schedules: readonly { time: string; completed: boolean }[];
  condition?: WeatherCondition;
  /** 어르신 생일. 'YYYY-MM-DD' 또는 'MM-DD'. 없으면 생일 화면을 보여 주지 않는다. */
  birthday?: string | null;
}

/**
 * 상황별 자세. 홈 화면은 대사를 말하는 동안 이 자세를 고정 이미지로 보여 주고, 대사가 끝나면 idle로 돌아간다.
 */
export const homePoses: Record<HomeDialogueSituation, Pose> = {
  greeting: 'wave',
  night: 'idle',
  schedulePending: 'encourage',
  scheduleComplete: 'ok',
  rain: 'idle',
  snow: 'idle',
  thunder: 'idle',
};

interface DemoStep {
  characterId: CharacterId;
  situation: HomeDialogueSituation;
  pose?: Pose;
}

const firstDemoStep: DemoStep = { characterId: 'char1', situation: 'greeting' };
const demoSteps: Partial<Record<WeatherCondition, DemoStep>> = {
  cloudy: { characterId: 'char2', situation: 'night' },
  rain: { characterId: 'char3', situation: 'rain' },
  snow: { characterId: 'char4', situation: 'snow', pose: 'ok' },
  thunder: { characterId: 'char5', situation: 'thunder' },
};

function selectSituation({ now, schedules, condition }: HomeDialogueContext): HomeDialogueSituation {
  if (condition === 'thunder' || condition === 'snow' || condition === 'rain') return condition;

  const hour = now.getHours();
  if (hour < 6 || hour >= 22) return 'night';
  if (schedules.length && schedules.every(schedule => schedule.completed)) return 'scheduleComplete';

  const minuteOfDay = hour * 60 + now.getMinutes();
  const hasDueSchedule = schedules.some(({ time, completed }) => {
    if (completed || !/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(time)) return false;
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes <= minuteOfDay;
  });
  return hasDueSchedule ? 'schedulePending' : 'greeting';
}

export interface HomeDialogue {
  situation: HomeSituation;
  text: string;
  pose: Pose;
}

/** 생일이면 날씨·시간·일정보다 먼저 생일 화면을 보여 준다. */
export function homeDialogue(characterId: CharacterId, context: HomeDialogueContext): HomeDialogue {
  if (isBirthday(context.birthday, context.now)) {
    return { situation: 'birthday', text: birthdayLines[characterId], pose: 'birthday' };
  }
  return dialogueFor(characterId, selectSituation(context));
}

export function homeDemoDialogue(condition?: WeatherCondition) {
  const step = demoSteps[condition ?? 'unknown'] ?? firstDemoStep;
  return {
    characterId: step.characterId,
    ...dialogueFor(step.characterId, step.situation, step.pose),
  };
}

function dialogueFor(characterId: CharacterId, situation: HomeDialogueSituation, pose = homePoses[situation]) {
  return {
    situation,
    text: homeDialogueLines[characterId][situation],
    pose,
  };
}
