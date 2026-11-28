import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/src/theme';
import { Icon } from '@/src/ui';

/** A looping clip (RES-01): starts muted; tap for sound, long tap to pause. */
export function Clip({ uri, style, rounded = true, testID, autoPlay = true }: { uri: string | number; style?: StyleProp<ViewStyle>; rounded?: boolean; testID?: string; autoPlay?: boolean }) {
  const { colors, radius } = useTheme();
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    if (autoPlay) p.play();
  });
  const { muted } = useEvent(player, 'mutedChange', { muted: player.muted });
  const [paused, setPaused] = useState(false);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={muted ? 'Turn sound on' : 'Turn sound off'}
      onPress={() => {
        player.muted = !player.muted;
        if (!player.playing) player.play();
      }}
      onLongPress={() => {
        if (player.playing) {
          player.pause();
          setPaused(true);
        } else {
          player.play();
          setPaused(false);
        }
      }}
      style={[{ overflow: 'hidden', borderRadius: rounded ? radius.lg : 0, backgroundColor: '#000' }, style]}>
      {/* Explicit size: on web a <video> doesn't stretch to absolute insets, it keeps its native size. */}
      <VideoView player={player} style={styles.video} contentFit="cover" nativeControls={false} allowsPictureInPicture={false} />
      <View style={[styles.badge, { backgroundColor: colors.scrim }]} pointerEvents="none">
        <Icon name={paused ? 'pause' : muted ? 'soundOff' : 'sound'} size={14} color={colors.onMedia} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  video: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  badge: { position: 'absolute', right: 10, bottom: 10, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
