import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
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
  busy: boolean;
  answerRevision: number;
  onMicrophone: () => void;
  onType: () => void;
};

export function WeatherMessage({ weather, notice, displayScale = 1, dialogue, utterance, speech, listening,
  busy, answerRevision, onMicrophone, onType }: Props) {
  const weatherText = weather ? notice ? `관측 기온 ${weather.temperatureCelsius}°C · 갱신 지연\n${notice}`
    : weatherMessage(weather) : `${notice ?? '날씨를 확인할 수 없습니다.'}\n현재 날씨를 확인할 수 없어요.`;
  const prefix = utterance ? `나 · ${utterance}\n` : '';
  const message = prefix + (dialogue ?? weatherText);
  const touchSize = Math.max(48, 44 / displayScale);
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

  return <View testID="home-dialogue-bubble" style={[styles.panel, { bottom: 90 + 2 / displayScale, paddingRight: touchSize + 6 }]}>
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
    <Pressable accessibilityRole="button" accessibilityLabel={busy ? '음성 대화 중지' : '음성 대화 시작'}
      accessibilityHint={busy ? undefined : '길게 누르면 글로 입력할 수 있어요.'}
      accessibilityActions={[{ name: 'type', label: '글로 입력' }]}
      onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'type') onType(); }}
      onPress={onMicrophone} onLongPress={onType} style={[styles.micTarget, { width: touchSize, height: touchSize }]}>
      <View style={styles.micCircle}>
        <Svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="#006954" strokeWidth={1.8}
          strokeLinecap="round" strokeLinejoin="round">
          {busy ? <Rect x={6} y={6} width={12} height={12} rx={2}/> : <>
            <Rect x={9} y={3} width={6} height={12} rx={3}/>
            <Path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-3 0h6"/>
          </>}
        </Svg>
      </View>
    </Pressable>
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
  micTarget: { position: 'absolute', bottom: 3, right: 4, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  micCircle: { width: 33, height: 33, borderRadius: 17, backgroundColor: '#FFFFFFD9', alignItems: 'center', justifyContent: 'center' },
});
