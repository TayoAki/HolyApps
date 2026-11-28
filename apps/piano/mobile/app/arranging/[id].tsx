import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Level } from '@/src/arranger';
import { confirm } from '@/src/components/Sheets';
import { ScoreView } from '@/src/components/score/ScoreView';
import { deleteForever, useSong } from '@/src/db/songs';
import { posOf, useLevel } from '@/src/lib/useLevel';
import { audioSource } from '@/src/services/localAudio';
import { poll, retrySong, useUploads } from '@/src/services/jobs';
import { useDraft } from '@/src/store/draft';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Card, EmptyState, Icon, IconButton, Row, Text } from '@/src/ui';
import { analyseAudio } from '@/src/audio/decode';

const STEPS = ['Uploading', 'Listening for notes', 'Finding the beat', 'Writing the melody', 'Adding left-hand chords', 'Making 4 levels'];
const STAGE_INDEX: Record<string, number> = { waiting: 0, queued: 1, decoding: 1, listening: 1, beat: 2, melody: 3, chords: 4, levels: 5, ready: 6, local: 6 };
const FAIL_TITLE: Record<string, string> = {
  no_music: "We couldn't hear music in this clip",
  too_noisy: 'Too noisy to read the notes',
  bad_file: "We couldn't read this file",
};

/** ADD-06: arranging checklist, the ready moment (ACT-04) and failures. */
export default function Arranging() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const song = useSong(id);
  const upload = useUploads((u) => (id ? u.progress[id] : undefined));
  const userLevel = useSettings((s) => s.level);
  const level = (song?.currentLevel ?? userLevel) as Level;
  const { score, xml } = useLevel(song?.model ? song : null, level);
  const firstLineDone = useSettings((s) => s.firstLineDone);

  useEffect(() => {
    void poll();
  }, []);

  if (song === undefined) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!song)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <EmptyState icon="note" title="This song is gone" actions={<Button title="Go home" onPress={() => router.replace('/')} />} />
      </SafeAreaView>
    );

  const ready = (song.status === 'ready' || song.status === 'local') && !!song.model;
  const failed = song.status === 'failed';
  const stage = upload !== undefined ? 0 : (STAGE_INDEX[song.status] ?? 1);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const lowConfidence = (song.meta?.confidence ?? song.model?.confidence ?? 1) < 0.5;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, height: 48 }}>
        <IconButton name="close" label="Close" onPress={close} />
        <Text variant="heading" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
          {song.title}
        </Text>
        <View style={{ width: 40 }} />
      </Row>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        {ready ? (
          <>
            <Text variant="display" testID="ready-title">
              Your song is ready at Level {level}
            </Text>
            {lowConfidence ? (
              <Card tone="gold">
                <Text variant="bodyStrong">Some notes may be off.</Text>
                <Text variant="caption">Tap a note to fix it, or try a clearer recording. Piano covers work best; record closer to the speaker.</Text>
              </Card>
            ) : null}
            <View style={[styles.paper, { borderColor: colors.line }]}>
              <ScoreView xml={xml} height={290} zoom={0.62} cursor={score?.rh[0] ? { ...posOf(score, score.rh[0].start), expected: score.rh[0].pitches, scroll: false } : null} />
            </View>
            <Button
              testID="play-first-line"
              title="Play the first line"
              icon="play"
              onPress={() => router.replace({ pathname: '/practice/[id]', params: { id: song.id, level: String(level), first: firstLineDone ? '0' : '1', from: '1', to: '4' } })}
            />
            <Button testID="look-it-over" title="Look it over" variant="secondary" onPress={() => router.replace({ pathname: '/song/[id]', params: { id: song.id } })} />
          </>
        ) : failed ? (
          <View style={{ gap: space.lg }}>
            <View style={[styles.failIcon, { backgroundColor: colors.recordSoft }]}>
              <Icon name="ear" size={28} color={colors.record} />
            </View>
            <Text variant="title">{FAIL_TITLE[song.errorCode ?? ''] ?? 'Something went wrong on our side'}</Text>
            <Text muted>{song.errorMessage}</Text>
            <Card tone="success">
              <Text variant="bodyStrong">This didn't use your free song.</Text>
              <Text variant="caption">Failed songs never use a free song or a purchase.</Text>
            </Card>
            <Text variant="caption">Tips: piano covers and solo recordings work best. Hold the phone closer to the speaker, or try MIDI.</Text>
            <Button title="Try again" icon="refresh" onPress={() => void retrySong(song).catch(() => undefined)} />
            {song.audioUri ? (
              <Button
                title="Pick another part"
                variant="secondary"
                onPress={async () => {
                  const src = await audioSource(song.audioUri, song.fileName ?? 'song.m4a');
                  if (!src) return;
                  const summary = await analyseAudio(src);
                  useDraft.getState().set({ kind: song.source === 'recording' ? 'recording' : 'audio', source: src, fileName: song.fileName ?? src.name, durationSec: summary?.durationSec ?? null, summary, title: song.title, artist: song.artist });
                  await deleteForever(song.id);
                  router.replace('/add/part');
                }}
              />
            ) : null}
            <Button title="Play a classic while you decide" variant="ghost" onPress={() => router.replace({ pathname: '/songs', params: { tab: 'classics' } })} />
            <Button
              title="Delete"
              variant="ghost"
              onPress={() =>
                confirm({
                  title: 'Delete this song?',
                  confirmLabel: 'Delete',
                  onConfirm: async () => {
                    await deleteForever(song.id);
                    close();
                  },
                })
              }
            />
          </View>
        ) : (
          <>
            <Text variant="display">Arranging your song</Text>
            <View style={{ gap: space.sm }} testID="checklist">
              {STEPS.map((label, i) => {
                const done = i < stage || (i === 0 && !!song.serverId && upload === undefined);
                const active = !done && (i === stage || (i === 0 && stage === 0));
                return (
                  <View key={label} style={[styles.step, { backgroundColor: active ? colors.surface : 'transparent', borderColor: active ? colors.line : 'transparent' }]}>
                    {done ? <Icon name="checkCircle" size={22} color={colors.success} /> : active ? <ActivityIndicator color={colors.accent} /> : <Icon name="circle" size={22} color={colors.faint} />}
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant={active ? 'bodyStrong' : 'body'} color={done || active ? colors.ink : colors.faint}>
                        {i === 0 && upload !== undefined ? `Uploading ${Math.round(upload * 100)}%` : i === 0 && song.status === 'waiting' ? 'Waiting for connection' : label}
                      </Text>
                      {active && i > 0 ? (
                        <Text variant="caption">{song.estimateSec && song.estimateSec > 60 ? `About ${Math.ceil(song.estimateSec / 60)} minutes, lots of songs right now` : 'Most songs take about 30 seconds.'}</Text>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
            <Card tone="accent">
              <Text variant="bodyStrong">You can leave this screen.</Text>
              <Text variant="caption">We'll tell you when it's ready. Put your phone on the music stand while you wait.</Text>
            </Card>
            <Button title="Leave and come back" variant="secondary" onPress={close} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  paper: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  failIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
});
