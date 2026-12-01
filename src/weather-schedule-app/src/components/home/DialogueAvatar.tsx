import { useEffect, useImperativeHandle, type Ref } from 'react';
import type { SpeechPhase } from '../../features/avatar/useHomeDialogueAudio';
import type { CharacterDef, HomeDialogueSituation, Pose } from '../../features/avatar/characterTypes';
import { characterVoices } from '../../features/avatar/characterVoices';
import { useHomeDialogueAudio } from '../../features/avatar/useHomeDialogueAudio';
import { AvatarView } from './AvatarView';

interface DialogueAvatarProps {
  character: CharacterDef;
  situation: HomeDialogueSituation;
  pose: Pose;
  ref?: Ref<{ stop(): void }>;
  onGreeting?: () => void;
  conversationActive?: boolean;
  replySpeaking?: boolean;
  /** 대사 진행 상태가 바뀔 때마다 알려 준다. 홈 화면은 첫 대사가 끝나면 생일·명절 이벤트를 이어서 보여 준다. */
  onPhase?: (phase: SpeechPhase) => void;
}

export function DialogueAvatar({ character, situation, pose, ref, onGreeting, conversationActive, replySpeaking, onPhase }: DialogueAvatarProps) {
  const { phase, replay, stop } = useHomeDialogueAudio(characterVoices[character.id][situation], false);
  useImperativeHandle(ref, () => ({ stop }), [stop]);
  useEffect(() => { onPhase?.(phase); }, [phase, onPhase]);
  return <AvatarView character={character} pose={pose} phase={replySpeaking ? 'speaking' : phase} onPress={() => {
    if (conversationActive) return;
    onGreeting?.();
    replay();
  }} />;
}
