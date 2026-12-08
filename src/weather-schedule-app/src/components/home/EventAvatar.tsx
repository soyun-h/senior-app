import { useEffect, useState } from 'react';
import type { CharacterDef, Pose } from '../../features/avatar/characterTypes';
import { HOME_EVENT_MS } from '../../features/avatar/homeEvents';
import { AvatarView } from './AvatarView';

/**
 * 이벤트 이미지(생일 케이크·한복)를 잠깐 보여 주고 기본 이미지로 돌아간다.
 * 이벤트 대사는 녹음이 없어 시간으로 끝을 정한다. 캐릭터를 누르면 다시 보여 준다.
 */
export function EventAvatar({ character, pose }: { character: CharacterDef; pose: Pose }) {
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    setDone(false);
    const timer = setTimeout(() => setDone(true), HOME_EVENT_MS);
    return () => clearTimeout(timer);
  }, [run]);
  return <AvatarView character={character} pose={pose} phase={done ? 'done' : 'waiting'} onPress={() => setRun(value => value + 1)} />;
}
