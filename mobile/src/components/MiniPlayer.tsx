import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from 'expo-audio';
import { createContext, type ReactNode, useContext, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatClock } from '@/src/lib/util';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, IconButton, Text } from '@/src/ui';

const RATES = [1, 1.25, 1.5, 2];

type Ctx = { player: AudioPlayer | null; seek: (ms: number, play?: boolean) => void };
const PlayerContext = createContext<Ctx>({ player: null, seek: () => {} });
export const usePlayer = () => useContext(PlayerContext);

/** One player per note, shared by the summary timestamps and the transcript (NOTE-02). */
export function PlayerProvider({ uri, children }: { uri: string | null; children: ReactNode }) {
  const player = useAudioPlayer(uri ? { uri } : null, { updateInterval: 250 });
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, allowsRecording: false, interruptionMode: 'doNotMix' }).catch(() => {});
  }, []);
  const seek = (ms: number, play = true) => {
    if (!uri) return;
    player.seekTo(ms / 1000).then(() => play && player.play()).catch(() => {});
  };
  return <PlayerContext.Provider value={{ player: uri ? player : null, seek }}>{children}</PlayerContext.Provider>;
}

export function MiniPlayer() {
  const { colors } = useTheme();
  const { player } = usePlayer();
  if (!player) return null;
  return <Inner player={player} colors={colors} />;
}

function Inner({ player, colors }: { player: AudioPlayer; colors: ReturnType<typeof useTheme>['colors'] }) {
  const status = useAudioPlayerStatus(player);
  const pct = status.duration ? status.currentTime / status.duration : 0;
  const nextRate = () => {
    const i = RATES.indexOf(status.playbackRate);
    player.setPlaybackRate(RATES[(i + 1) % RATES.length]);
  };
  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <View style={[styles.track, { backgroundColor: colors.surface2 }]}>
        <View style={{ width: `${pct * 100}%`, height: 3, backgroundColor: colors.accent }} />
      </View>
      <View style={styles.row}>
        <Text variant="mono" style={{ width: 56 }}>
          {formatClock(status.currentTime * 1000)}
        </Text>
        <IconButton name="skipBack" label="Back 15 seconds" onPress={() => player.seekTo(Math.max(0, status.currentTime - 15))} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={status.playing ? 'Pause' : 'Play'}
          onPress={() => (status.playing ? player.pause() : player.play())}
          style={[styles.play, { backgroundColor: colors.ink }]}>
          <Icon name={status.playing ? 'pause' : 'play'} size={18} color={colors.bg} />
        </Pressable>
        <IconButton name="skipForward" label="Forward 15 seconds" onPress={() => player.seekTo(Math.min(status.duration || 0, status.currentTime + 15))} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Playback speed ${status.playbackRate || 1}x`} onPress={nextRate} style={[styles.rate, { borderColor: colors.line }]}>
          <Text variant="caption" style={{ fontWeight: '700' }}>
            {status.playbackRate || 1}×
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: space.md, marginBottom: space.sm, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  track: { height: 3 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingVertical: space.sm },
  play: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  rate: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5, minWidth: 48, alignItems: 'center' },
});
