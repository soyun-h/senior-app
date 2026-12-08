export type SpeechPosition = { startedAt: number; range?: number };

export function spokenCharacter(position: SpeechPosition, length: number, now: number) {
  if (length < 1) return undefined;
  const elapsed = now - position.startedAt;
  if (position.range === undefined && elapsed < 750) return undefined;
  // The estimate is only used after a real TTS start event and while no ranges have arrived.
  return Math.max(0, Math.min(length - 1, position.range ?? Math.floor(elapsed / 145)));
}

type SpeechLine = { text: string; y: number; height: number };

export function layoutSpeechLines(text: string, lines: SpeechLine[]) {
  let cursor = 0;
  return lines.map(line => {
    const visible = line.text.trim();
    const match = visible ? text.indexOf(visible, cursor) : cursor;
    const start = match < 0 ? cursor : match;
    cursor = start + visible.length;
    return { start, y: line.y, height: line.height };
  });
}

export function speechScrollOffset(lines: ReturnType<typeof layoutSpeechLines>, index: number,
  offset: number, viewport: number, contentHeight: number) {
  if (viewport <= 0 || contentHeight <= viewport) return undefined;
  const line = lines.findLast(item => item.start <= index);
  if (!line) return undefined;
  const target = line.y < offset ? line.y : line.y + line.height > offset + viewport
    ? line.y + line.height - viewport : undefined;
  return target === undefined ? undefined : Math.max(0, Math.min(target, contentHeight - viewport));
}
