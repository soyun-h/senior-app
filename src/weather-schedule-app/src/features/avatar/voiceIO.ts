import { android } from '../android/bridge';

let voiceSequence = 0;

function waitForListener(ready: Promise<void> | undefined, signal: AbortSignal) {
  if (!ready || signal.aborted) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => { cleanup(); reject(new Error('음성 기능 연결을 확인한 뒤 다시 시도해 주세요.')); }, 4000);
    function cleanup() { clearTimeout(timeout); signal.removeEventListener('abort', stop); }
    function stop() { cleanup(); resolve(); }
    signal.addEventListener('abort', stop, { once: true });
    void ready.then(stop);
  });
}

export async function recognizeKorean(signal: AbortSignal,
  onProgress?: (phase: 'listening' | 'partial' | 'processing', text?: string) => void) {
  const bridge = android;
  if (!bridge) return;
  const key = `recognition-${++voiceSequence}`;
  const listener = await bridge.addListener('recognitionProgress', event => {
    if (event?.key === key && !signal.aborted) onProgress?.(event.phase, event.text);
  });
  let stopping: Promise<void> | undefined;
  const stop = () => { stopping ??= bridge.stopHomeRecognition({ key }).catch(() => {}); };
  try {
    await waitForListener(listener.ready, signal);
    if (signal.aborted) return;
    signal.addEventListener('abort', stop, { once: true });
    return (await bridge.recognizeOnHome({ key })).text?.trim();
  } finally {
    signal.removeEventListener('abort', stop);
    await stopping;
    await listener.remove();
  }
}

export async function speakKorean(text: string, signal: AbortSignal, onProgress?: (phase: 'start' | 'range', start?: number) => void) {
  if (signal.aborted) return;
  const bridge = android;
  if (bridge) {
    const key = `speech-${++voiceSequence}`;
    const listener = await bridge.addListener('speechProgress', event => {
      if (event?.key === key && !signal.aborted) onProgress?.(event.phase, event.start);
    });
    let stopping: Promise<void> | undefined;
    const stop = () => { stopping ??= bridge.stopVoice({ key }).catch(() => {}); };
    try {
      // Progress is optional. A device without it can still speak and use manual scroll.
      await waitForListener(listener.ready, signal).catch(() => {});
      if (signal.aborted) return;
      signal.addEventListener('abort', stop, { once: true });
      await bridge.speak({ text, key });
    } finally {
      signal.removeEventListener('abort', stop);
      await stopping;
      await listener.remove();
    }
    return;
  }
  if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    throw new Error('이 브라우저에서 답변을 소리 내어 읽을 수 없어요.');
  }
  const synth = window.speechSynthesis;
  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = 'ko-KR';
  speech.rate = 0.9;
  speech.voice = synth.getVoices().find(voice => /^ko(?:[-_]|$)/i.test(voice.lang)) ?? null;
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      finish('음성 재생을 완료하지 못했어요.');
      synth.cancel();
    }, Math.max(15000, text.length * 320));
    function finish(error?: string) {
      clearTimeout(timeout);
      signal.removeEventListener('abort', stop);
      speech.onend = speech.onerror = null;
      if (error) reject(new Error(error));
      else resolve();
    }
    function stop() { finish(); synth.cancel(); }
    speech.onend = () => finish();
    speech.onerror = () => finish('한국어 답변을 재생하지 못했어요.');
    signal.addEventListener('abort', stop, { once: true });
    try { synth.speak(speech); }
    catch { finish('음성 재생을 시작하지 못했어요.'); }
  });
}
