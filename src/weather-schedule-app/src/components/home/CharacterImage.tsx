import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Image, Path } from 'react-native-svg';
import { imageFor, outlineKey, resolvePose } from '../../features/avatar/characterAssets';
import outlines from '../../features/avatar/characterOutlines.json';
import type { CharacterId, Pose } from '../../features/avatar/characterTypes';

interface Outline { width: number; height: number; path: string }
const characterOutlines: Record<string, Outline | undefined> = outlines;

interface CharacterImageProps {
  characterId: CharacterId;
  pose?: Pose;
  label?: string;
}

/** Keep the character's bundled idle pose visible until the requested pose has loaded. */
export function CharacterImage({ characterId, pose = 'idle', label }: CharacterImageProps) {
  const resolved = resolvePose(characterId, pose);
  return <CharacterPose key={characterId} characterId={characterId} pose={resolved} label={label}/>;
}

function CharacterPose({ characterId, pose, label }: Required<Pick<CharacterImageProps, 'characterId' | 'pose'>> & Pick<CharacterImageProps, 'label'>) {
  const [loaded, setLoaded] = useState<Pose>();
  const [previousPose, setPreviousPose] = useState(pose);
  if (previousPose !== pose) { setPreviousPose(pose); setLoaded(undefined); }
  const showPose = previousPose === pose && pose !== 'idle' && loaded === pose;
  return <View style={StyleSheet.absoluteFill} accessible accessibilityLabel={label}>
    <View style={[StyleSheet.absoluteFill, showPose && styles.hidden]}>
      <PoseArtwork characterId={characterId} pose="idle"/>
    </View>
    {pose !== 'idle' && <View style={[StyleSheet.absoluteFill, !showPose && styles.hidden]}>
      <PoseArtwork key={pose} characterId={characterId} pose={pose} onLoad={() => setLoaded(pose)}/>
    </View>}
  </View>;
}

function PoseArtwork({ characterId, pose, onLoad }: { characterId: CharacterId; pose: Pose; onLoad?: () => void }) {
  const clipId = `character-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const outline = characterOutlines[outlineKey(characterId, pose)] ?? characterOutlines[`${characterId}_idle`]!;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${outline.width} ${outline.height}`}
      preserveAspectRatio="xMidYMax meet">
      <Defs>
        <ClipPath id={clipId}>
          <Path d={outline.path} clipRule="evenodd"/>
        </ClipPath>
      </Defs>
      <Image href={imageFor(characterId, pose)} width={outline.width} height={outline.height}
        preserveAspectRatio="xMidYMid meet" clipPath={`url(#${clipId})`} onLoad={onLoad}/>
    </Svg>
  );
}

const styles = StyleSheet.create({ hidden: { opacity: 0 } });
