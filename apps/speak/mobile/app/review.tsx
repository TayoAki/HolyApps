import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import type { DrillCheckResponse } from '@/src/api/contract';
import { PlayButton } from '@/src/components/common';
import { DrillResult, SpeakCheck } from '@/src/components/SpeakCheck';
import { getDb } from '@/src/db/client';
import { duePhrases, getConversation, listPhrases, markActivity, reviewPhrase, type Phrase } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { diffLocal } from '@/src/study/localCheck';
import { radius, space, useTheme } from '@/src/theme';
import { Button, EmptyState, IconButton, ProgressBar, Row, Screen, Text, toast } from '@/src/ui';

/**
 * PRAC-02 Say-it-back review: the native text and a situation line; the learner says it in
 * English; "We heard: …" with matched words; Got it / Again; 1, 3, 7, 14-day spacing.
 */
export default function Review() {
  const { colors } = useTheme();
  const t = useT();
  const { conversationId } = useLocalSearchParams<{ conversationId?: string }>();
  const [cards, setCards] = useState<Phrase[] | null>(null);
  const [i, setI] = useState(0);
  const [result, setResult] = useState<DrillCheckResponse | null>(null);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [got, setGot] = useState(0);

  useEffect(() => {
    (async () => {
      const db = await getDb();
      if (conversationId) {
        const conv = await getConversation(db, conversationId);
        const all = await listPhrases(db);
        setCards(all.filter((p) => p.conversationId === conversationId || (conv && conv.recap?.phrases.some((x) => x.en.toLowerCase() === p.en.toLowerCase()))).slice(0, 5));
      } else {
        const due = await duePhrases(db, Date.now(), 5);
        setCards(due.length ? due : (await listPhrases(db)).slice(0, 5));
      }
    })();
  }, [conversationId]);

  if (!cards) return <Screen>{null}</Screen>;
  const card = cards[i];
  const finished = !card;

  const answer = async (r: 'got' | 'again') => {
    if (!card) return;
    await reviewPhrase(card, r);
    if (r === 'got') setGot((n) => n + 1);
    setResult(null);
    setTyped('');
    setTyping(false);
    if (i + 1 >= cards.length) await markActivity('review');
    setI((n) => n + 1);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
        <IconButton name="close" label={t('common.close')} onPress={() => router.back()} />
        <Text variant="heading">{t('rev.title')}</Text>
        <Text variant="caption">{cards.length ? t('rev.count', { i: Math.min(i + 1, cards.length), n: cards.length }) : ''}</Text>
      </Row>
      {cards.length ? <ProgressBar value={i / cards.length} /> : null}
      {!cards.length ? (
        <EmptyState icon="phrases" title={t('rev.title')} body={t('rev.empty')} actions={<Button title={t('common.done')} onPress={() => router.back()} />} />
      ) : finished ? (
        <EmptyState icon="checkCircle" title={t('rev.end', { n: got, total: cards.length })} actions={<Button title={t('common.done')} onPress={() => router.replace({ pathname: '/session-complete', params: { review: '1' } })} />} />
      ) : (
        <View style={{ gap: space.lg, marginTop: space.xl }}>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text variant="caption">{t('rev.situation', { title: card.scenarioTitle ?? t('phr.other') })}</Text>
            <Text variant="title">{card.native || card.en}</Text>
            {result || typing ? (
              <Row gap={space.md}>
                <Text variant="large" color={colors.accent} style={{ flex: 1 }}>
                  {card.en}
                </Text>
                <PlayButton text={card.en} />
              </Row>
            ) : (
              <Button title={t('rev.answer')} variant="ghost" size="md" icon="speaker" onPress={() => setResult({ heard: '', words: [], match: 0, label: 'try_again' })} />
            )}
          </View>
          {result && result.words.length ? <DrillResult r={result} /> : null}
          {typing ? (
            <View style={{ gap: space.sm }}>
              <TextInput value={typed} onChangeText={setTyped} placeholder={t('conv.typePlaceholder')} placeholderTextColor={colors.faint} style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]} />
              <Button title={t('rev.release')} size="md" disabled={!typed.trim()} onPress={() => setResult(diffLocal(card.en, typed))} />
            </View>
          ) : (
            <SpeakCheck target={card.en} onResult={(r, err) => (r ? setResult(r) : err && toast(err))} />
          )}
          {!typing && !result ? <Button title={t('rev.typeInstead')} variant="ghost" size="md" onPress={() => setTyping(true)} /> : null}
          {result ? (
            <Row gap={space.sm}>
              <Button title={t('rev.again')} variant="secondary" style={{ flex: 1 }} onPress={() => answer('again')} />
              <Button title={t('rev.gotIt')} style={{ flex: 1 }} onPress={() => answer('got')} />
            </Row>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.md },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 17 },
});
