let pending = Promise.resolve();

/** A new home waits for the previous native recognition or speech to finish cancelling. */
export function runHomeVoice(job: () => Promise<void>) {
  const next = pending.then(job);
  pending = next.catch(() => {});
  return next;
}

export function waitForVoiceRestart(ms: number, signal: AbortSignal) {
  if (signal.aborted) return Promise.resolve();
  return new Promise<void>(resolve => {
    const timer = setTimeout(finish, ms);
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
    signal.addEventListener('abort', finish, { once: true });
  });
}

export async function listenForTurns(signal: AbortSignal, recognize: () => Promise<string | undefined>,
  answer: (text: string) => Promise<void>, pause = (ms: number) => waitForVoiceRestart(ms, signal)) {
  let emptyTurns = 0;
  while (!signal.aborted) {
    const text = await recognize();
    if (signal.aborted) return;
    if (text) {
      emptyTurns = 0;
      await answer(text);
      if (!signal.aborted) await pause(650);
    } else {
      emptyTurns++;
      if (emptyTurns >= 4) throw new Error('일정 시간 말이 들리지 않아 듣기를 멈췄어요.');
      await pause(emptyTurns * 1500);
    }
  }
}
