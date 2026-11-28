import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { keyLabel, type Hands, type Level } from '@/src/arranger';
import { LevelChips } from '@/src/components/LevelChips';
import { prompt, showActions } from '@/src/components/Sheets';
import { ScoreView } from '@/src/components/score/ScoreView';
import { SOURCE_ICON } from '@/src/components/SongCard';
import { updateSong, useSong } from '@/src/db/songs';
import { songActions } from '@/src/lib/songActions';
import { LEVEL_NAMES, useLevel } from '@/src/lib/useLevel';
import { formatDate } from '@/src/lib/util';
import { isArranging } from '@/src/services/jobs';
import { useEntitlement } from '@/src/services/purchases';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Card, Chip, EmptyState, Icon, IconButton, Row, Screen, Segmented, Stars, Text } from '@/src/ui';

const SOURCE_WORD: Record<string, string> = { file: 'your file', recording: 'your recording', midi: 'a MIDI file', musicxml: 'a MusicXML score', classic: 'a public-domain score' };

/** SONG-01 song page with SONG-03 level chips, the sheet preview and one Practise button. */
export default function SongPage() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const song = useSong(id);
  const plus = useEntitlement((s) => s.plus);
  const [level, setLevel] = useState<Level>(1);
  const [mode, setMode] = useState<'wait' | 'play'>('wait');
  const [hands, setHands] = useState<Hands | null>(null);
  const [tempo, setTempo] = useState<number | null>(null);
  const [dismissedLevelUp, setDismissedLevelUp] = useState(false);

  useEffect(() => {
    if (song) setLevel(song.currentLevel);
  }, [song?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const { score, xml, model } = useLevel(song, level);

  useEffect(() => {
    if (song && (isArranging(song) || song.status === 'failed')) router.replace({ pathname: '/arranging/[id]', params: { id: song.id } });
  }, [song?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (song === undefined) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!song || !model || !score)
    return (
      <Screen>
        <EmptyState icon="note" title="This song isn't here" body="It may have been deleted." actions={<Button title="Go to Songs" onPress={() => router.replace('/songs')} />} />
      </Screen>
    );

  const classic = song.source === 'classic';
  const locked: Level[] = classic && !plus ? [3, 4] : [];
  const best = song.best[level];
  const defHands: Hands = hands ?? (level === 1 ? 'right' : 'both');
  const defTempo = tempo ?? (mode === 'play' ? 70 : 100);
  const lowConfidence = (song.meta?.confidence ?? model.confidence) < 0.5;
  const bars = score.measures;
  const canLevelUp = !dismissedLevelUp && level < 4 && ((best?.stars ?? 0) >= 3 || song.masteredLevel >= level);

  const pickLevel = (l: Level) => {
    if (locked.includes(l)) {
      router.push({ pathname: '/paywall', params: { context: 'classic_level', reason: `Levels 3 and 4 of the free classics come with Plus.` } });
      return;
    }
    setLevel(l);
    setDismissedLevelUp(false);
    void updateSong(song.id, { currentLevel: l });
  };

  const practise = (extra: Record<string, string> = {}) =>
    router.push({ pathname: '/practice/[id]', params: { id: song.id, level: String(level), mode, hands: defHands, tempo: String(defTempo), ...extra } });

  const more = () =>
    showActions(
      [
        { label: 'Fix notes', icon: 'pencil', onPress: () => router.push({ pathname: '/song/[id]/fix', params: { id: song.id, level: String(level) } }) },
        { label: 'Key', icon: 'note', onPress: () => router.push({ pathname: '/song/[id]/key', params: { id: song.id, level: String(level) } }) },
        { label: 'Print & export', icon: 'printer', onPress: () => router.push({ pathname: '/song/[id]/export', params: { id: song.id, level: String(level) } }) },
        { label: 'Rename', icon: 'pencil', onPress: () => prompt({ title: 'Rename song', initial: song.title, onSubmit: (v) => void updateSong(song.id, { title: v }) }) },
        { label: 'Report a problem with this song', icon: 'flag', onPress: () => router.push({ pathname: '/song/[id]/report', params: { id: song.id, level: String(level) } }) },
        { label: 'More…', icon: 'more', onPress: () => songActions(song) },
      ],
      song.title,
    );

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', paddingTop: space.sm, marginHorizontal: -space.sm }}>
        <IconButton name="chevronLeft" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/songs'))} />
        <IconButton testID="song-more" name="more" label="More" onPress={more} />
      </Row>
      <View style={{ gap: 4 }}>
        <Text variant="display" numberOfLines={2} testID="song-title">
          {song.title}
        </Text>
        <Row gap={6}>
          <Icon name={SOURCE_ICON[song.source]} size={13} color={colors.muted} />
          <Text variant="caption" numberOfLines={1} style={{ flex: 1 }}>
            {song.artist ? `${song.artist} · ` : ''}
            {classic ? 'Public domain' : `Made ${formatDate(song.createdAt, { month: 'short', day: 'numeric' })} from ${SOURCE_WORD[song.source]}`}
          </Text>
        </Row>
      </View>

      <View style={{ marginTop: space.lg }}>
        <LevelChips value={level} onChange={pickLevel} locked={locked} simpleLeftHand={score.simpleLeftHand} />
      </View>

      {lowConfidence ? (
        <Card tone="gold" style={{ marginTop: space.md }}>
          <Text variant="bodyStrong">Some notes may be off.</Text>
          <Text variant="caption">Tap Fix notes to correct them, or try a clearer recording.</Text>
        </Card>
      ) : null}

      <View style={[styles.preview, { borderColor: colors.line, marginTop: space.md }]}>
        <ScoreView xml={xml} height={300} zoom={0.62} testID="song-preview" />
        <Pressable
          testID="open-sheet"
          accessibilityRole="button"
          accessibilityLabel="Open the sheet music"
          onPress={() => router.push({ pathname: '/song/[id]/sheet', params: { id: song.id, level: String(level) } })}
          style={StyleSheet.absoluteFill}>
          <View style={[styles.expand, { backgroundColor: colors.ink }]}>
            <Text variant="caption" color={colors.bg} style={{ fontWeight: '600' }}>
              Open sheet
            </Text>
          </View>
        </Pressable>
      </View>

      <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
        <Row gap={6} style={{ flexWrap: 'wrap', flex: 1 }}>
          <Badge label={keyLabel(score.key)} tone="muted" />
          <Badge label={`${Math.round(score.bpm / (score.beatScale || 1))} bpm`} tone="muted" />
          <Badge label={`${model.timeSig.beats}/${model.timeSig.beatType}`} tone="muted" />
          <Badge label={`${bars} bars`} tone="muted" />
        </Row>
        {best ? <Stars value={best.stars} /> : <Text variant="caption">Not played yet</Text>}
      </Row>

      {canLevelUp ? (
        <Card tone="success" style={{ marginTop: space.lg }}>
          <Text variant="heading">Ready for Level {level + 1}?</Text>
          <Text variant="caption">You've got Level {level} down. Level {level + 1} ({LEVEL_NAMES[(level + 1) as Level]}) {level === 1 ? 'adds your left hand' : level === 2 ? 'adds left-hand chords' : 'is closest to the recording'}.</Text>
          <Row gap={space.sm}>
            <Button title={`Try Level ${level + 1}`} size="md" onPress={() => pickLevel((level + 1) as Level)} style={{ flex: 1 }} />
            <Button title="Not yet" size="md" variant="secondary" onPress={() => setDismissedLevelUp(true)} style={{ flex: 1 }} />
          </Row>
        </Card>
      ) : null}

      <View style={{ marginTop: space.lg, gap: space.md }}>
        <Segmented
          options={[
            { value: 'wait', label: 'Wait for me' },
            { value: 'play', label: 'Play along' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Button testID="practise" title="Practise" icon="play" onPress={() => practise()} />
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          <Chip label="Listen" icon="speaker" onPress={() => router.push({ pathname: '/song/[id]/sheet', params: { id: song.id, level: String(level), listen: '1' } })} />
          <Chip label={song.loop && song.loop.level === level ? `Loop bars ${song.loop.from}–${song.loop.to}` : 'Loop a part'} icon="repeat" onPress={() => practise({ loop: 'pick' })} />
          <Chip
            label={defHands === 'right' ? 'Right hand' : defHands === 'left' ? 'Left hand' : 'Both hands'}
            icon="hand"
            onPress={() => setHands(defHands === 'right' ? 'left' : defHands === 'left' ? 'both' : 'right')}
          />
          <Chip label={`Tempo ${defTempo}%`} icon="speed" onPress={() => setTempo(defTempo >= 100 ? 50 : defTempo + 10)} />
        </Row>
      </View>
      <View style={{ height: space.xl, borderRadius: radius.md }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  expand: { position: 'absolute', right: 10, bottom: 10, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
});
