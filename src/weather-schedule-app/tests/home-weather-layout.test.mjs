import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// 날씨 안내와 하단 내비게이션은 허소윤/members의 구성을 그대로 쓴다.
test('home keeps the shared weather message and bottom navigation', () => {
  const home = read('src/screens/HomeScreen.tsx');
  assert.match(home, /<WeatherMessage weather=\{weather\} notice=\{notice\} displayScale=\{scale\}/);
  assert.match(home, /<BottomNavigation activeTab="home" onNavigate=\{onNavigate\}/);
  assert.match(home, /<HomeText style=\{styles\.credit\}>\{credit\}<\/HomeText>/);
  assert.doesNotMatch(home, /features\/weather\/presentation/, 'HomeScreen이 날씨 문구를 직접 만들면 안 됩니다');

  const message = read('src/components/home/WeatherMessage.tsx');
  assert.match(message, /panel: \{ position: 'absolute', bottom: 90,/);
  assert.match(message, /bottom: 90 \+ 2 \/ displayScale/);
});

test('home uses one fixed-height bubble with its original text area and no microphone control', () => {
  const home = read('src/screens/HomeScreen.tsx');
  assert.doesNotMatch(home, /<CharacterDialogue/);
  const message = read('src/components/home/WeatherMessage.tsx');
  assert.match(message, /left: 28, right: 28, height: 85/);
  assert.match(message, /paddingRight: 54/);
  assert.doesNotMatch(message, /<Pressable|onMicrophone|onLongPress/);
  assert.match(message, /onScrollBeginDrag=\{\(\) => \{ manual.current = true/);
  assert.match(message, /듣고 있어요…/);
});

test('the static character shows the situation pose while speaking and can replay the line', () => {
  const home = read('src/screens/HomeScreen.tsx');
  assert.match(home, /const dialogueKey = `\$\{character\.id\}:\$\{situation\}`;/);
  assert.match(home, /<DialogueAvatar key=\{dialogueKey\} character=\{character\} situation=\{situation\} pose=\{pose\}/);
  assert.match(home, /onPhase=\{onPhase\}\/>/);

  const avatar = read('src/components/home/DialogueAvatar.tsx');
  assert.match(avatar, /useHomeDialogueAudio\(characterVoices\[character\.id\]\[situation\], false\)/);
  assert.match(avatar, /replay\(\)/);

  const view = read('src/components/home/AvatarView.tsx');
  assert.match(view, /phase === 'done' \? 'idle' : pose/, '대사가 끝나면 기본 자세로 돌아가야 합니다');
  assert.doesNotMatch(view, /Animated/, '캐릭터는 움직임 없이 고정 이미지로 표시합니다');
  assert.doesNotMatch(read('src/components/home/CharacterDialogue.tsx'), /Animated/);
});
