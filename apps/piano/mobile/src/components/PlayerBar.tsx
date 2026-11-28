import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { beatToSeconds, type LevelScore, type PracticeStep, type SongModel } from '@/src/arranger';
import { Transport } from '@/src/audio/synth';
import type { Song } from '@/src/db/songs';
import { barLength } from '@/src/lib/useLevel';
import { resolveAudio } from '@/src/services/localAudio';
import { radius, space, useTheme } from '@/src/theme';
import { Chip, IconButton, Row, Text } from '@/src/ui';

/**
 * SONG-04 Listen & follow: plays the arrangement with the synth piano; tempo 40-120%, mute a
 * hand, metronome. "Hear the original" plays the user's own clip from the same bar, aligned
 * through the beat grid. Reports the current step so the cursor follows.
 */
export function PlayerBar({
  song,
  model,
  score,
  steps,
  fromMeasure,
  onStep,
  onStop,
}: {
  song: Song;
  model: SongModel;
  score: LevelScore;
  steps: PracticeStep[];
  fromMeasure: number;
  onStep: (s: PracticeStep | null) => void;
  onStop?: () => void;
}) {
  const { colors } = useTheme();
  const transport = useRef(new Transport()).current;
  const [playing, setPlaying] = useState(false);
  const [tempo, setTempo] = useState(100);
  const [mute, setMute] = useState<'none' | 'right' | 'left'>('none');
  const [metro, setMetro] = useState(false);
  const [original, setOriginal] = useState<string | null>(null);
  const [origOn, setOrigOn] = useState(false);
  const orig = useRef<AudioPlayer | null>(null);
  const raf = useRef<ReturnType<typeof setInterval> | null>(null);
  const last = useRef(-1);

  useEffect(() => {
    void resolveAudio(song.audioUri).then(setOriginal);
    return () => {
      transport.stop();
      orig.current?.remove();
      if (raf.current) clearInterval(raf.current);
    };
  }, [song.audioUri, transport]);

  const stop = () => {
    transport.stop();
    orig.current?.pause();
    if (raf.current) clearInterval(raf.current);
    setPlaying(false);
    onStep(null);
    onStop?.();
  };

  const play = (opts: { tempo?: number; mute?: typeof mute; metro?: boolean } = {}) => {
    const bar = barLength(score);
    const fromBeat = (fromMeasure - 1) * bar;
    const toBeat = score.measures * bar;
    const t = opts.tempo ?? tempo;
    const m = opts.mute ?? mute;
    transport.start(
      { steps, bpm: score.bpm, tempoPct: t, beatsPerBar: score.timeSig.beats, fromBeat, toBeat, metronome: opts.metro ?? metro, countInBars: 0, loop: false, mute: { right: m === 'right', left: m === 'left' } },
      () => stop(),
    );
    setPlaying(true);
    last.current = -1;
    if (raf.current) clearInterval(raf.current);
    raf.current = setInterval(() => {
      const b = transport.beat();
      let idx = -1;
      for (let i = 0; i < steps.length; i++) if (steps[i]!.at <= b + 1e-6) idx = i;
      if (idx !== last.current) {
        last.current = idx;
        onStep(idx >= 0 ? steps[idx]! : null);
      }
    }, 50);
  };

  const hearOriginal = async () => {
    if (!original) return;
    stop();
    // Score beats → model beats (Levels 1-2 may write 16th-note music at double values) → seconds.
    const modelBeat = ((fromMeasure - 1) * barLength(score)) / (score.beatScale || 1);
    const t = beatToSeconds(modelBeat, model.beatTimes) + (song.partStartMs ?? 0) / 1000;
    orig.current?.remove();
    orig.current = createAudioPlayer({ uri: original });
    orig.current.seekTo(Math.max(0, t));
    orig.current.play();
    setOrigOn(true);
  };

  const restart = (o: { tempo?: number; mute?: typeof mute; metro?: boolean }) => {
    if (playing) {
      transport.stop();
      play(o);
    }
  };

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton testID="listen-toggle" name={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Listen'} filled onPress={() => (playing ? stop() : play())} />
        <Row gap={4}>
          <IconButton name="minus" label="Slower" onPress={() => { const t = Math.max(40, tempo - 10); setTempo(t); restart({ tempo: t }); }} />
          <Text variant="mono" style={{ minWidth: 44, textAlign: 'center' }}>
            {tempo}%
          </Text>
          <IconButton name="plus" label="Faster" onPress={() => { const t = Math.min(120, tempo + 10); setTempo(t); restart({ tempo: t }); }} />
        </Row>
        <IconButton name="metronome" label="Metronome" color={metro ? colors.accent : colors.muted} onPress={() => { setMetro(!metro); restart({ metro: !metro }); }} />
      </Row>
      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        <Chip label="Both hands" selected={mute === 'none'} onPress={() => { setMute('none'); restart({ mute: 'none' }); }} />
        <Chip label="Mute right" selected={mute === 'right'} onPress={() => { setMute('right'); restart({ mute: 'right' }); }} />
        <Chip label="Mute left" selected={mute === 'left'} onPress={() => { setMute('left'); restart({ mute: 'left' }); }} />
        {original ? (
          <Chip
            label={origOn ? 'Stop original' : 'Hear the original'}
            icon="waveform"
            tone="accent"
            onPress={() => {
              if (origOn) {
                orig.current?.pause();
                setOrigOn(false);
              } else void hearOriginal();
            }}
          />
        ) : null}
      </Row>
      <Text variant="caption">From bar {fromMeasure}. Tap a bar on the sheet to start there.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: space.sm },
});
