import { RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { analyseAudio } from '@/src/audio/decode';
import { requestMic } from '@/src/audio/mic';
import { formatClock } from '@/src/lib/util';
import { useEntitlement } from '@/src/services/purchases';
import { useDraft } from '@/src/store/draft';
import { space, useTheme } from '@/src/theme';
import { Button, EmptyState, IconButton, ProgressBar, Row, Text } from '@/src/ui';

const MIN_SEC = 15;

/** ADD-03: listen to a song playing nearby (or record yourself playing). */
export default function Listen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ self?: string }>();
  const self = params.self === '1';
  const plus = useEntitlement((s) => s.plus);
  const maxSec = plus ? 180 : 60;
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 100);
  const [phase, setPhase] = useState<'idle' | 'denied' | 'recording' | 'review'>('idle');
  const [uri, setUri] = useState<string | null>(null);
  const [quietFor, setQuietFor] = useState(0);
  const [loud, setLoud] = useState(false);
  const player = useAudioPlayer(uri ? { uri } : null);
  const playing = useAudioPlayerStatus(player).playing;
  const pulse = useRef(new Animated.Value(0)).current;
  const lastTick = useRef(Date.now());

  const seconds = (state.durationMillis ?? 0) / 1000;
  const db = state.metering ?? -160;

  useEffect(() => {
    if (phase !== 'recording') return;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }));
    loop.start();
    return () => loop.stop();
  }, [phase, pulse]);

  useEffect(() => {
    if (phase !== 'recording') return;
    const now = Date.now();
    const dt = now - lastTick.current;
    lastTick.current = now;
    setQuietFor((q) => (db < -45 ? q + dt : 0));
    setLoud(db > -1.5);
    if (seconds >= maxSec) void stop();
  }, [state.durationMillis, db]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    const perm = await requestMic();
    if (perm !== 'granted') {
      setPhase('denied');
      return;
    }
    // Music, not speech: no voice processing where the platform allows it.
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true }).catch(() => undefined);
    await recorder.prepareToRecordAsync();
    recorder.record();
    lastTick.current = Date.now();
    setPhase('recording');
  };

  const stop = async () => {
    await recorder.stop();
    setUri(recorder.uri);
    setPhase('review');
  };

  const use = async () => {
    if (!uri) return;
    const name = self ? 'My playing.m4a' : `Recording ${new Date().toLocaleDateString()}.m4a`;
    const source = { uri, name: Platform.OS === 'web' ? name.replace('.m4a', '.webm') : name, mimeType: Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4' };
    const summary = await analyseAudio(source);
    useDraft.getState().set({ kind: 'recording', source, fileName: source.name, durationSec: summary?.durationSec ?? seconds, summary, title: self ? 'My playing' : undefined });
    router.replace('/add/part');
  };

  const ring = (i: number) => ({
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1 + i * 0.25, 1.6 + i * 0.25] }) }],
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
  });

  if (phase === 'denied') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <EmptyState
          icon="mic"
          title="Keyleaf can't hear yet"
          body="Allow the microphone in Settings to listen to a song. Or choose a file instead."
          actions={
            <>
              <Button title="Choose a file instead" onPress={() => router.replace('/add')} />
              <Button title="Close" variant="ghost" onPress={() => router.back()} />
            </>
          }
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ink }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, height: 48 }}>
        <IconButton name="close" label="Close" color={colors.bg} onPress={() => (phase === 'recording' ? void recorder.stop().then(() => router.back()) : router.back())} />
      </Row>
      <View style={styles.center}>
        <View style={styles.rings}>
          {phase === 'recording' ? [0, 1, 2].map((i) => <Animated.View key={i} style={[styles.ring, { borderColor: colors.accent }, ring(i)]} />) : null}
          <View style={[styles.core, { backgroundColor: colors.accent }]}>
            <Text variant="big" color={colors.onAccent} style={{ fontSize: 34 }}>
              {formatClock(seconds * 1000)}
            </Text>
          </View>
        </View>
        <Text variant="title" color={colors.bg} center>
          {phase === 'review' ? 'Does it sound clear?' : self ? 'Play your song' : 'Listening'}
        </Text>
        <Text color={colors.faint} center style={{ maxWidth: 300 }}>
          {phase === 'review'
            ? 'Play it back to check. Then we arrange it.'
            : loud
              ? 'Too loud. Move the phone back a little.'
              : quietFor > 5000
                ? 'We can barely hear it. Move closer or turn it up.'
                : self
                  ? 'Put the phone on the music stand and play.'
                  : 'Hold your phone near the speaker. Turn the volume up.'}
        </Text>
        {phase === 'recording' ? (
          <View style={{ width: 240, gap: space.sm }}>
            <View style={{ opacity: 0.9 }}>
              <ProgressBar value={Math.max(0.02, Math.min(1, (db + 60) / 60))} color={loud ? colors.danger : colors.success} />
            </View>
            <ProgressBar value={Math.min(1, seconds / MIN_SEC)} color={colors.accent} />
            <Text variant="caption" color={colors.faint} center>
              {seconds < MIN_SEC ? `${Math.ceil(MIN_SEC - seconds)} s to go` : `Stops by itself at ${maxSec / 60} min`}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={{ padding: space.xl, gap: space.sm }}>
        {phase === 'idle' ? (
          <>
            <Button title={self ? 'Start recording' : 'Start listening'} icon="mic" onPress={start} testID="listen-start" style={{ backgroundColor: colors.accent }} />
            {!self ? (
              <Text variant="caption" color={colors.faint} center onPress={() => router.setParams({ self: '1' })}>
                Or record yourself playing
              </Text>
            ) : null}
            <Text variant="caption" color={colors.faint} center>
              Unplug headphones so the song plays on a speaker.
            </Text>
          </>
        ) : phase === 'recording' ? (
          <Button title="Stop and use this" icon="stop" disabled={seconds < MIN_SEC} onPress={stop} testID="listen-stop" style={{ backgroundColor: colors.accent }} />
        ) : (
          <>
            <Button title="Use it" onPress={use} testID="listen-use" style={{ backgroundColor: colors.accent }} />
            <Row gap={space.sm}>
              <Button title={playing ? 'Pause' : 'Play it back'} icon={playing ? 'pause' : 'play'} variant="secondary" size="md" style={{ flex: 1 }} onPress={() => (playing ? player.pause() : (player.seekTo(0), player.play()))} />
              <Button title="Record again" icon="refresh" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => setPhase('idle')} />
            </Row>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingHorizontal: space.xl },
  rings: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 2 },
  core: { width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center' },
});
