import * as Sharing from 'expo-sharing';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { api, friendlyError } from '@/src/api/client';
import { PlayButton } from '@/src/components/common';
import { getDb } from '@/src/db/client';
import { getConversation, getCustomScenario, getPocketCard, listPhrases, savePocketCard, type StoredPocketCard } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, EmptyState, Icon, IconButton, Row, Screen, Text, toast } from '@/src/ui';

/**
 * SCEN-07 Pocket card: the 5 lines needed for the real moment, large, with the native text and
 * a play button each. Show opens one line full screen; Share as an image. Works offline once made.
 */
export default function PocketCardScreen() {
  const { colors } = useTheme();
  const t = useT();
  const { id, conversationId, customId } = useLocalSearchParams<{ id: string; conversationId?: string; customId?: string }>();
  const s = useSettings();
  const [card, setCard] = useState<StoredPocketCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shot = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    (async () => {
      const db = await getDb();
      if (id !== 'new') {
        setCard(await getPocketCard(db, id));
        return;
      }
      try {
        const conv = conversationId ? await getConversation(db, conversationId) : null;
        const scenario = conv?.scenario ?? (customId ? await getCustomScenario(db, customId) : null);
        if (!scenario) throw new Error('no scenario');
        const mine = (await listPhrases(db)).filter((p) => p.scenarioId === scenario.id).slice(0, 8);
        const { card: made } = await api.pocketCard({ scenario, phrases: mine.map((p) => ({ en: p.en, native: p.native })), uiLanguage: s.uiLanguage, nativeLanguage: s.nativeLanguage });
        const newId = await savePocketCard(made, scenario.id);
        setCard({ ...made, id: newId, scenarioId: scenario.id, createdAt: Date.now() });
      } catch (e) {
        setError(friendlyError(e));
      }
    })();
  }, [id, conversationId, customId, s.uiLanguage, s.nativeLanguage, t]);

  const share = async () => {
    try {
      const uri = await captureRef(shot, { format: 'png', quality: 0.9 });
      await Sharing.shareAsync(uri);
    } catch {
      toast(t('common.error'));
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
        <IconButton name="chevronLeft" label={t('common.back')} onPress={() => router.back()} />
        <Text variant="heading">{t('pocket.title')}</Text>
        <View style={{ width: 40 }} />
      </Row>
      {error ? (
        <EmptyState icon="cards" title={t('pocket.failed')} body={error} actions={<Button title={t('common.close')} onPress={() => router.back()} />} />
      ) : !card ? (
        <View style={{ alignItems: 'center', gap: space.md, marginTop: space.huge }}>
          <ActivityIndicator />
          <Text muted>{t('pocket.making')}</Text>
        </View>
      ) : (
        <>
          <View ref={shot} collapsable={false} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text variant="title">{card.title}</Text>
            {card.titleNative ? <Text muted>{card.titleNative}</Text> : null}
            {card.lines.map((l, i) => (
              <Pressable key={l.en} accessibilityRole="button" onPress={() => router.push({ pathname: '/pocket/show', params: { id: card.id, line: String(i) } })} style={[styles.line, { borderTopColor: colors.line }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="large">{l.en}</Text>
                  {l.native ? <Text variant="caption">{l.native}</Text> : null}
                </View>
                <PlayButton text={l.en} />
              </Pressable>
            ))}
          </View>
          <View style={{ gap: space.sm, marginTop: space.lg }}>
            <Button title={t('pocket.show')} icon="cards" onPress={() => router.push({ pathname: '/pocket/show', params: { id: card.id, line: '0' } })} />
            {Platform.OS !== 'web' ? <Button title={t('pocket.share')} icon="share" variant="secondary" onPress={share} /> : null}
          </View>
          <Row gap={6} style={{ marginTop: space.md, justifyContent: 'center' }}>
            <Icon name="check" size={14} color={colors.success} />
            <Text variant="caption">{t('pocket.saved')}</Text>
          </Row>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.sm, marginTop: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md, marginTop: space.xs, borderTopWidth: StyleSheet.hairlineWidth },
});
