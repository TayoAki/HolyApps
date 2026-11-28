import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FlashcardSession } from '@/src/components/FlashcardSession';
import { useQuery } from '@/src/db/client';
import { dueCards, nextDueAt } from '@/src/db/repo';
import { formatDate } from '@/src/lib/util';
import { useTheme } from '@/src/theme';
import { Button, EmptyState } from '@/src/ui';

/** REV-04 daily review: due cards across all sermons, oldest-due first, new cards last. */
export default function Review() {
  const { colors } = useTheme();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // Load once: grading changes due dates, and the session keeps its own queue.
  const { data } = useQuery(async () => ({ cards: await dueCards(20), next: await nextDueAt() }), [], []);
  if (!data) return null;
  if (!data.cards.length) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <EmptyState
          icon="checkCircle"
          title="All caught up"
          body={data.next ? `Your next cards are due ${formatDate(data.next, { weekday: 'long' })}.` : 'Cards arrive after each sermon. Record or import one to start.'}
          actions={<Button title="Done" onPress={close} />}
        />
      </SafeAreaView>
    );
  }
  return <FlashcardSession cards={data.cards} title="Today’s review" onClose={close} />;
}
