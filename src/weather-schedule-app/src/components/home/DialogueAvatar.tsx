import { useEffect } from 'react';
import type { SpeechPhase } from '../../features/avatar/useHomeDialogueAudio';
import type { CharacterDef, HomeDialogueSituation, Pose } from '../../features/avatar/characterTypes';
import { characterVoices } from '../../features/avatar/characterVoices';
import { useHomeDialogueAudio } from '../../features/avatar/useHomeDialogueAudio';
import { AvatarView } from './AvatarView';

interface DialogueAvatarProps {
  character: CharacterDef;
  situation: HomeDialogueSituation;
  pose: Pose;
  /** 대사 진행 상태가 바뀔 때마다 알려 준다. 홈 화면은 첫 대사가 끝나면 이벤트를 이어서 보여 준다. */
  onPhase?: (phase: SpeechPhase) => void;
}

export function DialogueAvatar({ character, situation, pose, onPhase }: DialogueAvatarProps) {
  const { phase, replay } = useHomeDialogueAudio(characterVoices[character.id][situation]);
  useEffect(() => { onPhase?.(phase); }, [phase, onPhase]);
  return <AvatarView character={character} pose={pose} phase={phase} onPress={replay} />;
}
