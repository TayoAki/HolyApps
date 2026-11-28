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
const OFFLINE_TEACHING =
  'Read the verse slowly, twice. The second time, notice the word or phrase that stays with you. Ask what it says about who God is, and what it might ask of you today. You don’t need to finish the thought. Carry the phrase with you and come back to it once this afternoon.';
const OFFLINE_PRAYER = 'Lord, speak to me through your Word today. Help me hear you, and help me carry what I hear into this day. Amen.';
const RETRY_MS = 10 * 60_000;

let lastServerAttempt = 0;
let refreshing: Promise<unknown> | null = null;

async function fetchFromServer(key: string, date: Date) {
  lastServerAttempt = Date.now();
  const latest = (await listNotes()).find((n) => n.status === 'ready' && n.source !== 'sample');
  const theme = latest ? ((await getNote(latest.id))?.big_idea ?? undefined) : undefined;
  const d = await api.devotional({ date: key, translation: getSettings().translation, sermonTheme: theme });
  const ref = (await validateRef(d.ref)) ?? dailyVerseRef(date);
  await saveDevotional({ date: key, ref, teaching_title: d.teachingTitle, teaching: d.teaching, prayer: d.prayer, question: d.reflectionQuestion });
}

export async function getOrCreateToday(date = new Date()): Promise<Devotional> {
  const key = isoDate(date);
  const premium = useEntitlement.getState().premium;
  const existing = await getDevotional(key);
  if (existing?.teaching) {
    // Today's offline stand-in: ask the server again in the background now and then. Saving it
    // replaces the stand-in (never a finished devotional) and refreshes the screens showing it.
    const standIn = existing.teaching === OFFLINE_TEACHING && !existing.completed_at;
    if (premium && standIn && !refreshing && Date.now() - lastServerAttempt > RETRY_MS) {
      refreshing = fetchFromServer(key, date)
        .catch(() => undefined)
        .finally(() => {
          refreshing = null;
        });
    }
    return existing;
  }

  if (premium) {
    try {
      await fetchFromServer(key, date);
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
    teaching: OFFLINE_TEACHING,
    prayer: OFFLINE_PRAYER,
    question: 'Which word or phrase stood out, and why?',
  });
  return (await getDevotional(key))!;
}
