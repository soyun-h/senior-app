import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { VideoCallView } from '../../screens/VideoCallAlarm';
import type { CharacterId } from '../avatar/characterTypes';

type CallDetails = { character: CharacterId; time: string; title: string };

/** 웹 영상통화(문한나): 받으면 캐릭터가 먼저 나와 챙길 일을 말하고, 사진 기록으로 넘어갈지 묻는다. */
export function webCallScript(title: string, time: string) {
  return [
    '안녕하세요! 일정 시간이 되었어요.',
    `${time}, ${title} 일정이에요.`,
    `${title}, 잊지 말고 꼭 챙겨 주세요.`,
    '다 하셨다면 사진 기록으로 넘어갈까요?',
  ];
}

const LINE_MS = 2600;

function speak(text: string) {
  try {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!synth) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    synth.cancel();
    synth.speak(utterance);
  } catch { /* 소리 없이 자막만 보여 준다. */ }
}

export function WebVideoCall({ details, onPhoto, onDecline }: {
  details: CallDetails; onPhoto(): void; onDecline(): void;
}) {
  const [stage, setStage] = useState<'incoming' | 'call'>('incoming');
  const [caption, setCaption] = useState('');
  const [asking, setAsking] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [size, setSize] = useState({ width: 360, height: 729 });
  const done = useRef(false);

  useEffect(() => {
    if (stage !== 'call') return;
    const lines = webCallScript(details.title, details.time);
    const timers = lines.map((line, index) => setTimeout(() => {
      setCaption(line);
      speak(line);
      if (index === lines.length - 1) setAsking(true);
    }, index * LINE_MS));
    const clock = setInterval(() => setElapsed(value => value + 1), 1000);
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(clock);
      try { window.speechSynthesis?.cancel(); } catch { /* 없음 */ }
    };
  }, [stage, details.title, details.time]);

  function finish(next: () => void) {
    if (done.current) return;
    done.current = true;
    try { window.speechSynthesis?.cancel(); } catch { /* 없음 */ }
    next();
  }

  // 통화 화면(360×729 기준)과 같은 비율로 '사진 기록하기' 버튼을 얹는다.
  const u = Math.min(size.width / 360, size.height / 729);
  const left = (size.width - 360 * u) / 2;
  const top = (size.height - 729 * u) / 2;

  return <View style={styles.root} onLayout={({ nativeEvent: { layout } }) => {
    if (layout.width > 0 && layout.height > 0) setSize({ width: layout.width, height: layout.height });
  }}>
    <VideoCallView details={details} stage={stage} caption={caption} elapsed={elapsed}
      onAccept={() => setStage('call')} onDecline={() => finish(onDecline)} onSkip={() => finish(onDecline)}/>
    {asking && <Pressable accessibilityRole="button" accessibilityLabel="사진 기록하기" onPress={() => finish(onPhoto)}
      style={[styles.photo, { left: left + 60 * u, top: top + 470 * u, width: 240 * u, height: 54 * u, borderRadius: 27 * u }]}>
      <Text style={[styles.photoText, { fontSize: 19 * u }]}>네, 사진 기록하기</Text>
    </Pressable>}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  photo: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: '#4EA674',
    boxShadow: '0px 6px 14px #1F5A3A40' },
  photoText: { color: '#FFFFFF', fontWeight: '700' },
});
