import { api } from '@/src/api/client';
import { dailyVerseRef, validateRef } from '@/src/bible/db';
import { formatRef } from '@/src/bible/reference';
import { getDevotional, getNote, listNotes, saveDevotional, type Devotional } from '@/src/db/repo';
import { isoDate } from '@/src/lib/util';
import { useEntitlement } from '@/src/services/purchases';
import { getSettings } from '@/src/store/settings';

/**
 * Today's devotional (DAY-02). Premium users get a fresh teaching from the server, tied to
 * their latest sermon's theme when there is one. Offline or free, they still get the verse
 * of the day with a simple reflection and prayer, so the habit never breaks.
 */
export async function getOrCreateToday(date = new Date()): Promise<Devotional> {
  const key = isoDate(date);
  const existing = await getDevotional(key);
  if (existing?.teaching) return existing;

  const latest = (await listNotes()).find((n) => n.status === 'ready' && n.source !== 'sample');
  const theme = latest ? ((await getNote(latest.id))?.big_idea ?? undefined) : undefined;

  if (useEntitlement.getState().premium) {
    try {
      const d = await api.devotional({ date: key, translation: getSettings().translation, sermonTheme: theme });
      const ref = (await validateRef(d.ref)) ?? dailyVerseRef(date);
      await saveDevotional({ date: key, ref, teaching_title: d.teachingTitle, teaching: d.teaching, prayer: d.prayer, question: d.reflectionQuestion });
      return (await getDevotional(key))!;
    } catch {
      // fall through to the offline version
    }
  }
  const ref = dailyVerseRef(date);
  await saveDevotional({
    date: key,
    ref,
    teaching_title: `Sit with ${formatRef(ref)}`,
    teaching:
      'Read the verse slowly, twice. The second time, notice the word or phrase that stays with you. Ask what it says about who God is, and what it might ask of you today. You don’t need to finish the thought. Carry the phrase with you and come back to it once this afternoon.',
    prayer: 'Lord, speak to me through your Word today. Help me hear you, and help me carry what I hear into this day. Amen.',
    question: 'Which word or phrase stood out, and why?',
  });
  return (await getDevotional(key))!;
}
