import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { DrillCheckResponse, Scenario } from '@/src/api/contract';
import { DrillResult, SpeakCheck } from '@/src/components/SpeakCheck';
import { catalogueScenario } from '@/src/content/catalogue';
import { getDb } from '@/src/db/client';
import { getCustomScenario, markActivity } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { playPhrase } from '@/src/talk/audio';
import { radius, space, useTheme } from '@/src/theme';
import { Button, IconButton, ProgressBar, Row, Screen, Text, toast } from '@/src/ui';

/**
 * PRAC-03 Listen & repeat: play the line (normal or slow), hold to repeat, see which words were
 * heard, a tip in their language for a common sound, Try again / Next. Also the SCEN-02 warm-up.
 */
export default function Drill() {
  const { colors } = useTheme();
  const t = useT();
  const ui = useSettings((s) => s.uiLanguage);
  const { scenarioId, custom, warmup, text, native } = useLocalSearchParams<{ scenarioId?: string; custom?: string; warmup?: string; text?: string; native?: string }>();
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [i, setI] = useState(0);
  const [result, setResult] = useState<DrillCheckResponse | null>(null);

  useEffect(() => {
    (async () => {
      if (!scenarioId) return;
      setScenario(custom ? await getCustomScenario(await getDb(), scenarioId) : catalogueScenario(scenarioId, ui));
    })();
  }, [scenarioId, custom, ui]);

  const lines = text ? [{ en: text, native: native ?? '' }] : (scenario?.keyPhrases ?? []).slice(0, warmup ? 2 : 5);
  const line = lines[i];
  const characterId = scenario?.characterId ?? 'ana';
  useEffect(() => {
    if (line) playPhrase(line.en, { characterId }).catch(() => {});
  }, [line, characterId]);

  const next = async () => {
    setResult(null);
    if (i + 1 < lines.length) setI(i + 1);
    else {
      await markActivity('review');
      if (warmup && scenario) router.replace({ pathname: '/conversation', params: custom ? { kind: 'custom', customId: scenario.id } : { kind: 'scenario', scenarioId: scenario.id } });
      else router.back();
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
        <IconButton name="close" label={t('common.close')} onPress={() => router.back()} />
        <Text variant="heading">{warmup ? t('brief.warmup') : t('drill.title')}</Text>
        <View style={{ width: 40 }} />
      </Row>
      {lines.length > 1 ? <ProgressBar value={i / lines.length} /> : null}
      {line ? (
        <View style={{ gap: space.lg, marginTop: space.xl }}>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text variant="title">{line.en}</Text>
            {line.native ? <Text muted>{line.native}</Text> : null}
            <Row gap={space.sm}>
              <Button title={t('drill.listen')} icon="speaker" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => playPhrase(line.en, { characterId })} />
              <Button title={t('drill.slow')} icon="slow" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => playPhrase(line.en, { characterId, slow: true })} />
            </Row>
          </View>
          {result ? <DrillResult r={result} /> : null}
          {result ? (
            <Row gap={space.sm}>
              <Button title={t('rev.again')} variant="secondary" style={{ flex: 1 }} onPress={() => setResult(null)} />
              <Button title={i + 1 < lines.length ? t('drill.next') : warmup ? t('brief.start') : t('common.done')} style={{ flex: 1 }} onPress={next} />
            </Row>
          ) : (
            <>
              <SpeakCheck target={line.en} onResult={(r, err) => (r ? setResult(r) : err && toast(err))} />
              <Button title={i + 1 < lines.length ? t('common.skip') : warmup ? t('brief.start') : t('common.done')} variant="ghost" size="md" onPress={next} />
            </>
          )}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.md },
});
