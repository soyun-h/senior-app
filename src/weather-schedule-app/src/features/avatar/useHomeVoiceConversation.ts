import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../account/Account';
import { newId } from '../account/client';
import { demoReply } from './characterBrain';
import type { CharacterDef } from './characterTypes';
import type { SpeechPosition } from './speechScroll';
import { canRecognizeKorean, recognizeKorean, speakKorean } from './voiceIO';

type VoicePhase = 'starting' | 'listening' | 'processing' | 'speaking' | 'stopping';

export function useHomeVoiceConversation(character: CharacterDef, stopHomeAudio: () => void) {
  const account = useAccount();
  const conversations = account?.conversations;
  const [phase, setPhase] = useState<VoicePhase>();
  const [utterance, setUtterance] = useState<string>();
  const [text, setText] = useState<string>();
  const [answerRevision, setAnswerRevision] = useState(0);
  const [speech, setSpeech] = useState<SpeechPosition>();
  const [recordError, setRecordError] = useState(false);
  const job = useRef<AbortController | null>(null);
  const session = useRef<ReturnType<NonNullable<typeof conversations>['open']> | undefined>(undefined);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    return () => {
      job.current?.abort();
      job.current = null;
      const current = session.current;
      session.current = undefined;
      if (current && conversations) {
        void writes.current.then(() => conversations.close(current)).then(() => conversations.flush()).catch(() => {});
      }
    };
  }, [character.id, conversations]);

  async function answer(utterance: string, signal: AbortSignal) {
    const reply = demoReply(character, utterance).text;
    setUtterance(utterance);
    setText(reply);
    setAnswerRevision(value => value + 1);
    setSpeech(undefined);
    if (conversations) {
      const current = session.current ??= conversations.open(character.id);
      writes.current = writes.current.then(async () => {
        await conversations.record(current, newId(), utterance, reply);
        account?.retry();
      }).catch(() => { if (!signal.aborted) setRecordError(true); });
    }
    if (reply && account?.profile.speak !== false) {
      setPhase('speaking');
      try {
        await speakKorean(reply, signal, (kind, range) => {
          if (signal.aborted) return;
          setSpeech(previous => kind === 'start'
            ? previous ?? { startedAt: Date.now() }
            : { startedAt: previous?.startedAt ?? Date.now(), range });
        });
      } catch {
        if (!signal.aborted) setText(`${reply}\n음성으로 읽지 못했어요.`);
      }
    }
  }

  function run(task: (signal: AbortSignal) => Promise<void>) {
    if (job.current) return;
    stopHomeAudio();
    const controller = new AbortController();
    job.current = controller;
    setPhase('starting');
    setUtterance(undefined);
    setSpeech(undefined);
    setRecordError(false);
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return task(controller.signal);
    }).catch(error => {
      if (!controller.signal.aborted) {
        const message = error instanceof Error ? error.message : '음성 인식을 다시 시도해 주세요.';
        setText(`${message}\n마이크 버튼을 길게 누르면 글로 입력할 수 있어요.`);
      }
    }).finally(() => {
      if (job.current !== controller) return;
      job.current = null;
      setPhase(undefined);
      setSpeech(undefined);
    });
  }

  function start() {
    if (!canRecognizeKorean()) return false;
    run(async signal => {
      const heard = await recognizeKorean(signal, (next, partial) => {
        if (next !== 'partial') setPhase(next);
        else if (partial) setText(partial);
      });
      if (signal.aborted) return;
      if (heard) await answer(heard.slice(0, 4096), signal);
      else setText('인식된 말이 없어요. 다시 말하거나 글로 입력해 주세요.');
    });
    return true;
  }

  return {
    phase, text, utterance, speech, answerRevision, recordError, start,
    stop: () => {
      job.current?.abort();
      setPhase(phase => phase ? 'stopping' : undefined);
      setSpeech(undefined);
    },
    submit: (input: string) => {
      const utterance = input.trim();
      if (utterance) run(signal => answer(utterance, signal));
    },
  };
}
