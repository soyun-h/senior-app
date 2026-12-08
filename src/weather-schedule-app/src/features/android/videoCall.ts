const positive = /^(?:네|예|응|좋아요|할게요|기록할게요|사진\s*찍을게요)$/u;
const negative = /아니요?|싫|안\s*(?:할|해|할래|찍|기록)|않|못|건너(?:뛰|뛸)|하지\s*마|필요\s*없/u;

export function classifyVideoCallAnswer(text?: string): 'photo' | 'skip' | undefined {
  const answer = text?.trim().replace(/[,.!?…]+$/u, '').trim();
  if (!answer) return undefined;
  if (negative.test(answer)) return 'skip';
  return positive.test(answer) ? 'photo' : undefined;
}

export function videoCallScript(title: string, time: string) {
  const schedule = `${time}, ${title} 일정이에요.`;
  // Keep subtitles within the original two-line frame, including long Korean titles.
  const captions = schedule.match(/.{1,30}(?:\s|$)|.{1,30}/gu) ?? [schedule];
  return ['안녕하세요! 일정 시간이 되었어요.', ...captions.map(line => line.trim()),
    '마치셨다면 사진으로 기록하시겠어요?'];
}
