import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { GlassSurface } from './GlassSurface';
import { HomeText } from './HomeText';
import { weatherMessage } from '../../features/weather/presentation';
import type { WeatherSnapshot } from '../../features/weather/types';
import { layoutSpeechLines, speechScrollOffset, spokenCharacter, type SpeechPosition } from '../../features/avatar/speechScroll';

type Props = {
  weather?: WeatherSnapshot;
  notice?: string;
  displayScale?: number;
  dialogue?: string;
  utterance?: string;
  speech?: SpeechPosition;
  listening: boolean;
  answerRevision: number;
};

export function WeatherMessage({ weather, notice, displayScale = 1, dialogue, utterance, speech, listening,
  answerRevision }: Props) {
  const weatherText = weather ? notice ? `관측 기온 ${weather.temperatureCelsius}°C · 갱신 지연\n${notice}`
    : weatherMessage(weather) : `${notice ?? '날씨를 확인할 수 없습니다.'}\n현재 날씨를 확인할 수 없어요.`;
  const prefix = utterance ? `나 · ${utterance}\n` : '';
  const message = prefix + (dialogue ?? weatherText);
  const reservedRight = Math.max(48, 44 / displayScale);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const manual = useRef(false);
  const offset = useRef(0);
  const actualOffset = useRef(0);
  const moving = useRef(false);
  const [lines, setLines] = useState<ReturnType<typeof layoutSpeechLines>>([]);
  const [viewport, setViewport] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);

  useEffect(() => {
    manual.current = false;
  }, [answerRevision]);

  useEffect(() => {
    offset.current = 0;
    actualOffset.current = 0;
    moving.current = false;
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [message]);

  useEffect(() => {
    if (!speech) {
      if (moving.current) {
        moving.current = false;
        offset.current = actualOffset.current;
        scroller.current?.scrollTo({ y: actualOffset.current, animated: false });
      }
      return;
    }
    const follow = () => {
      if (manual.current) return;
      const withinReply = spokenCharacter(speech, dialogue?.length ?? 0, Date.now());
      if (withinReply === undefined) return;
      const next = speechScrollOffset(lines, prefix.length + withinReply, offset.current, viewport, contentHeight);
      if (next !== undefined) {
        offset.current = next;
        moving.current = true;
        scroller.current?.scrollTo({ y: next, animated: true });
      }
    };
    follow();
    if (speech.range === undefined) {
      const timer = setInterval(follow, 250);
      return () => clearInterval(timer);
    }
  }, [contentHeight, dialogue, lines, prefix.length, speech, viewport]);

  return <View testID="home-dialogue-bubble" style={[styles.panel, { bottom: 90 + 2 / displayScale, paddingRight: reservedRight + 6 }]}>
    <GlassSurface strong/>
    {listening && <HomeText accessibilityLiveRegion="polite" style={styles.listening}>듣고 있어요…</HomeText>}
    <ScrollView ref={scroller} style={styles.scroller} contentContainerStyle={styles.content}
      onLayout={event => setViewport(event.nativeEvent.layout.height)}
      onContentSizeChange={(_width, height) => setContentHeight(height)}
      onScrollBeginDrag={() => { manual.current = true; moving.current = false; }}
      onScroll={event => { actualOffset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={32}
      showsVerticalScrollIndicator={contentHeight > viewport}>
      <HomeText accessibilityLiveRegion={listening ? 'none' : 'polite'} style={[styles.text, dialogue === undefined && styles.weatherText]}
        onTextLayout={event => setLines(layoutSpeechLines(message, event.nativeEvent.lines))}>{message}</HomeText>
    </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
  panel: { position: 'absolute', bottom: 90, left: 28, right: 28, height: 85, borderRadius: 21, borderWidth: 1,
    borderColor: '#FFFFFFB0', backgroundColor: 'rgba(255,255,255,0.12)', paddingLeft: 14, paddingRight: 54, paddingVertical: 3 },
  scroller: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center' },
  text: { textAlign: 'center', fontSize: 17, lineHeight: 26, fontWeight: '500' },
  weatherText: { lineHeight: 25 },
  listening: { position: 'absolute', bottom: '100%', marginBottom: 4, alignSelf: 'center', fontSize: 12, fontWeight: '600', color: '#006954' },
});
