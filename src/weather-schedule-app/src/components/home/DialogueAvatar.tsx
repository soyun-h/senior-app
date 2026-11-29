import { useImperativeHandle, type Ref } from 'react';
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
}

export function DialogueAvatar({ character, situation, pose, ref, onGreeting, conversationActive, replySpeaking }: DialogueAvatarProps) {
  const { phase, replay, stop } = useHomeDialogueAudio(characterVoices[character.id][situation], false);
  useImperativeHandle(ref, () => ({ stop }), [stop]);
  return <AvatarView character={character} pose={pose} phase={replySpeaking ? 'speaking' : phase} onPress={() => {
    if (conversationActive) return;
    onGreeting?.();
    replay();
  }} />;
}
