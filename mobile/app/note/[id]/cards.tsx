import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FlashcardSession } from '@/src/components/FlashcardSession';
import { prompt, showActions } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { cardsForNote, getNote, getRefs, updateCard, type Card } from '@/src/db/repo';
import { bucket } from '@/src/study/srs';
import { space, useTheme } from '@/src/theme';
import { Button, Card as Box, EmptyState, ListRow, Row, Text, TopBar } from '@/src/ui';
import { plural } from '@/src/lib/util';

/** REV-01 deck page (Quizlet's model): buckets, modes, the cards, then the session. */
export default function Deck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [session, setSession] = useState<Card[] | null>(null);
  const { data } = useQuery(async () => ({ note: await getNote(id), cards: await cardsForNote(id), refs: await getRefs('note', id) }), [id], ['cards', 'notes']);
  if (!data?.note) return null;
  const { note, cards, refs } = data;
  if (session) return <FlashcardSession cards={session} title={note.title} onClose={() => setSession(null)} />;

  const b = { new: 0, learning: 0, mastered: 0 };
  for (const c of cards) b[bucket({ reps: c.reps, intervalDays: c.interval_days })]++;
  const due = cards.filter((c) => c.due_at <= Date.now());

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar title="Flashcards" close />
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        <Text variant="title">{note.title}</Text>
        {cards.length ? (
          <>
            <Row gap={space.sm}>
              {(
                [
                  ['Not studied', b.new, colors.surface2],
                  ['Still learning', b.learning, colors.goldSoft],
                  ['Mastered', b.mastered, colors.accentSoft],
                ] as const
              ).map(([label, n, bg]) => (
                <View key={label} style={{ flex: 1, backgroundColor: bg, borderRadius: 14, padding: space.md, gap: 2 }}>
                  <Text variant="title">{n}</Text>
                  <Text variant="caption">{label}</Text>
                </View>
              ))}
            </Row>
            <Button title={due.length ? `Study ${plural(due.length, 'due card')}` : `Study all ${plural(cards.length, 'card')}`} icon="cards" onPress={() => setSession(due.length ? due : cards)} />
            <Row gap={space.sm}>
              <Button title="Quiz" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => router.replace({ pathname: '/note/[id]/quiz', params: { id } })} />
              {refs[0] ? (
                <Button
                  title="Memorise verse"
                  variant="secondary"
                  size="md"
                  style={{ flex: 1 }}
                  onPress={() => router.push({ pathname: '/memorize', params: { book: String(refs[0].book), chapter: String(refs[0].chapter), vs: String(refs[0].verseStart), ve: String(refs[0].verseEnd) } })}
                />
              ) : null}
            </Row>
            <Text variant="label">Cards</Text>
            {cards.map((c) => (
              <Box key={c.id} onPress={() => showActions([
                { label: 'Edit front', icon: 'pencil', onPress: () => prompt({ title: 'Front', initial: c.front, multiline: true, onSubmit: (v) => updateCard(c.id, { front: v }) }) },
                ...(c.type !== 'scripture' ? [{ label: 'Edit back', icon: 'pencil' as const, onPress: () => prompt({ title: 'Back', initial: c.back, multiline: true, onSubmit: (v) => updateCard(c.id, { back: v }) }) }] : []),
                { label: 'Remove card', icon: 'trash', destructive: true, onPress: () => updateCard(c.id, { suspended: 1 }) },
              ], c.front)}>
                <Text variant="bodyStrong">{c.front}</Text>
                <Text muted numberOfLines={3}>
                  {c.back}
                </Text>
              </Box>
            ))}
          </>
        ) : (
          <EmptyState icon="cards" title="No cards yet" body="Cards are made when your notes are ready. You can also add a verse from the Bible tab." actions={<ListRow icon="book" title="Open the Bible" onPress={() => { router.back(); router.navigate('/bible'); }} />} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
