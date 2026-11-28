import { router } from 'expo-router';

import { formatRef, type ScriptureRef } from '@/src/bible/reference';
import { Chip } from '@/src/ui';

/** Gold chip for a Scripture reference; opens the verse sheet with real KJV text. */
export function VerseChip({ refValue, refId, short }: { refValue: ScriptureRef; refId?: string; short?: boolean }) {
  return (
    <Chip
      label={formatRef(refValue, { short })}
      tone="gold"
      icon="book"
      onPress={() =>
        router.push({
          pathname: '/verse',
          params: { book: String(refValue.book), chapter: String(refValue.chapter), vs: String(refValue.verseStart), ve: String(refValue.verseEnd), refId: refId ?? '' },
        })
      }
    />
  );
}
