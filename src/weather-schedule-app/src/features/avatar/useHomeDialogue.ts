import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getCharacter } from './characterConfig';
import type { CharacterId } from './characterTypes';
import { homeEvent } from './homeEvents';
import { homeDemoDialogue, homeDialogue, type HomeDialogue, type HomeDialogueContext } from './homeDialoguePresentation';

export function useHomeDialogue(characterId: CharacterId | undefined, context: Omit<HomeDialogueContext, 'now'>, demo: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 30_000);
    const foreground = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      foreground.remove();
    };
  }, []);

  const demoDialogue = demo ? homeDemoDialogue(context.condition) : undefined;
  const character = getCharacter(demoDialogue?.characterId ?? characterId);
  const dialogue: HomeDialogue = demoDialogue ?? homeDialogue(character.id, { ...context, now });
  const { situation, text, pose } = dialogue;
  // 생일·설날·추석 이벤트. 체험 모드에서는 보여 주지 않는다.
  const event = demoDialogue ? undefined : homeEvent(character.id, { birthday: context.birthday, now });
  return { character, situation, text, pose, event };
}
