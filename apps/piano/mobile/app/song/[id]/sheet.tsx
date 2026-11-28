import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Level, PracticeStep } from '@/src/arranger';
import { LevelChips } from '@/src/components/LevelChips';
import { PlayerBar } from '@/src/components/PlayerBar';
import { ScoreView } from '@/src/components/score/ScoreView';
import { updateSong, useSong } from '@/src/db/songs';
import { posOf, stepsFor, useLevel } from '@/src/lib/useLevel';
import { useEntitlement } from '@/src/services/purchases';
import { space, useTheme } from '@/src/theme';
import { Button, EmptyState, IconButton, Row, Text } from '@/src/ui';

/** SONG-02 score viewer (full screen) with SONG-04 Listen & follow. */
export default function SheetViewer() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id: string; level?: string; listen?: string }>();
  const song = useSong(params.id);
  const plus = useEntitlement((s) => s.plus);
  const [level, setLevel] = useState<Level>((Number(params.level) || 1) as Level);
  const [zoom, setZoom] = useState(0.8);
  const [from, setFrom] = useState(1);
  const [step, setStep] = useState<PracticeStep | null>(null);
  const [listen, setListen] = useState(params.listen === '1');
  const { score, xml, model } = useLevel(song, level);
  const steps = useMemo(() => stepsFor(score, 'both'), [score]);

  if (song === undefined) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!song || !score || !model) return <EmptyState icon="note" title="No sheet music yet" actions={<Button title="Back" onPress={() => router.back()} />} />;
  const locked: Level[] = song.source === 'classic' && !plus ? [3, 4] : [];
  const cursor = step ? { ...posOf(score, step.at), expected: null } : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.sm, height: 48 }}>
        <IconButton name="chevronLeft" label="Back" onPress={() => router.back()} />
        <Text variant="heading" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
          {song.title}
        </Text>
        <IconButton name="minus" label="Zoom out" onPress={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.1) * 10) / 10))} />
        <IconButton name="plus" label="Zoom in" onPress={() => setZoom((z) => Math.min(1.4, Math.round((z + 0.1) * 10) / 10))} />
      </Row>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
        <LevelChips
          value={level}
          compact
          caption={false}
          locked={locked}
          onChange={(l) => {
            if (locked.includes(l)) return router.push({ pathname: '/paywall', params: { context: 'classic_level' } });
            setLevel(l);
            void updateSong(song.id, { currentLevel: l });
          }}
        />
      </View>
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <ScoreView xml={xml} zoom={zoom} cursor={cursor} onTapBar={(m) => setFrom(m)} testID="sheet-full" />
      </View>
      <View style={{ padding: space.md, gap: space.sm }}>
        {listen ? (
          <PlayerBar song={song} model={model} score={score} steps={steps} fromMeasure={from} onStep={setStep} />
        ) : (
          <Row gap={space.sm}>
            <Button title="Listen" icon="speaker" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => setListen(true)} />
            <Button title={from > 1 ? `Practise from bar ${from}` : 'Practise'} icon="play" size="md" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/practice/[id]', params: { id: song.id, level: String(level), from: String(from) } })} />
          </Row>
        )}
      </View>
    </SafeAreaView>
  );
}
