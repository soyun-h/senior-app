import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../account/Account';
import { newId } from '../account/client';
import { demoReply } from './characterBrain';
import type { CharacterDef } from './characterTypes';
import type { SpeechPosition } from './speechScroll';
import { recognizeKorean, speakKorean } from './voiceIO';
import { android } from '../android/bridge';
import { listenForTurns, runHomeVoice, waitForVoiceRestart } from './homeVoiceLoop';

type VoicePhase = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';

export function useHomeVoiceConversation(character: CharacterDef, stopHomeAudio: () => void, automatic: boolean, foreground: boolean, onInput: () => void) {
  const account = useAccount();
  const conversations = account?.conversations;
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [utterance, setUtterance] = useState<string>();
  const [text, setText] = useState<string>();
  const [answerRevision, setAnswerRevision] = useState(0);
  const [speech, setSpeech] = useState<SpeechPosition>();
  const [recordError, setRecordError] = useState(false);
  const [error, setError] = useState<string>();
  const callbacks = useRef({ stopHomeAudio, onInput, answer });
  callbacks.current = { stopHomeAudio, onInput, answer };
  const typed = useRef<AbortController | null>(null);
  const session = useRef<ReturnType<NonNullable<typeof conversations>['open']> | undefined>(undefined);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    return () => {
      typed.current?.abort();
      typed.current = null;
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

  useEffect(() => {
    if (foreground) return;
    typed.current?.abort();
    typed.current = null;
    setPhase('idle');
    setSpeech(undefined);
  }, [foreground]);

  useEffect(() => {
    if (!automatic || !foreground || !android) return;
    const bridge = android;
    const controller = new AbortController();
    const { signal } = controller;
    void runHomeVoice(async () => {
      if (signal.aborted) return;
      setError(undefined);
      if (!(await bridge.homeMicrophoneStatus()).granted) {
        throw new Error('설정의 말벗에서 마이크 권한을 확인해 주세요.');
      }
      if (signal.aborted) return;
      callbacks.current.stopHomeAudio();
      await listenForTurns(signal, async () => {
        if (signal.aborted) return;
        return recognizeKorean(signal, (next, partial) => {
          if (next === 'partial') {
            if (partial) {
              callbacks.current.onInput();
              setUtterance(undefined);
              setText(partial);
            }
          } else setPhase(next);
        });
      }, async heard => {
        callbacks.current.onInput();
        setPhase('processing');
        setRecordError(false);
        await callbacks.current.answer(heard.slice(0, 4096), signal);
        if (!signal.aborted) {
          setSpeech(undefined);
          setPhase('idle');
        }
      }, async ms => {
        setPhase('idle');
        await waitForVoiceRestart(ms, signal);
      });
    }).catch(reason => {
      if (!signal.aborted) {
        setSpeech(undefined);
        setPhase('error');
        setError(`${reason instanceof Error ? reason.message : typeof reason?.message === 'string' ? reason.message : '음성 대화를 시작하지 못했어요.'} 설정의 말벗에서 다시 시작하거나 글로 입력할 수 있어요.`);
      }
    });
    return () => {
      controller.abort();
      setPhase('idle');
      setSpeech(undefined);
      setError(undefined);
    };
  }, [automatic, character.id, conversations, foreground]);

  return {
    phase, text, utterance, speech, answerRevision, recordError, error,
    submit: (input: string) => {
      const utterance = input.trim();
      if (!utterance || typed.current || !foreground) return;
      const controller = new AbortController();
      const { signal } = controller;
      typed.current = controller;
      callbacks.current.stopHomeAudio();
      void runHomeVoice(async () => {
        if (signal.aborted) return;
        setPhase('processing');
        setRecordError(false);
        await callbacks.current.answer(utterance, signal);
      }).finally(() => {
        if (typed.current !== controller) return;
        typed.current = null;
        setPhase('idle');
        setSpeech(undefined);
      }).catch(() => {});
    },
  };
}
