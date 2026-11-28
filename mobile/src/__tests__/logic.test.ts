/// <reference types="jest" />
import { findReferences, formatRef, parseReference } from '@/src/bible/reference';
import { addDays, isoDate } from '@/src/lib/util';
import { bucket, schedule } from '@/src/study/srs';
import { dayStreak, sundayStreak, weekStrip } from '@/src/study/streaks';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'test-uuid' }));

describe('parseReference', () => {
  const cases: [string, ReturnType<typeof parseReference>][] = [
    ['John 3:16', { book: 43, chapter: 3, verseStart: 16, verseEnd: 16 }],
    ['jn 3 16', { book: 43, chapter: 3, verseStart: 16, verseEnd: 16 }],
    ['1 cor 13:4-7', { book: 46, chapter: 13, verseStart: 4, verseEnd: 7 }],
    ['First Corinthians 13:4–7', { book: 46, chapter: 13, verseStart: 4, verseEnd: 7 }],
    ['1john 1:9', { book: 62, chapter: 1, verseStart: 9, verseEnd: 9 }],
    ['ps 23', { book: 19, chapter: 23, verseStart: 0, verseEnd: 0 }],
    ['Romans 8.28', { book: 45, chapter: 8, verseStart: 28, verseEnd: 28 }],
    ['Song of Solomon 2:4', { book: 22, chapter: 2, verseStart: 4, verseEnd: 4 }],
    ['Jude 3', { book: 65, chapter: 1, verseStart: 3, verseEnd: 3 }],
    ['Genesis 1', { book: 1, chapter: 1, verseStart: 0, verseEnd: 0 }],
    ['Rev 22:21', { book: 66, chapter: 22, verseStart: 21, verseEnd: 21 }],
  ];
  it.each(cases)('%s', (input, expected) => {
    expect(parseReference(input)).toEqual(expected);
  });
  it('rejects chapters past the end of the book', () => {
    expect(parseReference('John 22:1')).toBeNull();
  });
  it('rejects non-references', () => {
    expect(parseReference('hello world')).toBeNull();
    expect(parseReference('John')).toBeNull();
  });
});

describe('findReferences', () => {
  it('finds references in prose', () => {
    const found = findReferences('As Paul says in Romans 8:28, and in John 3:16-18. Also Psalm 23.');
    expect(found.map((f) => formatRef(f.ref))).toEqual(['Romans 8:28', 'John 3:16–18', 'Psalm 23']);
  });
  it('ignores chapter-only mentions outside Psalms', () => {
    expect(findReferences('He said it John 3 times')).toHaveLength(0);
  });
});

describe('formatRef', () => {
  it('formats single-chapter books without a chapter', () => {
    expect(formatRef({ book: 65, chapter: 1, verseStart: 3, verseEnd: 3 })).toBe('Jude 3');
  });
  it('uses singular Psalm', () => {
    expect(formatRef({ book: 19, chapter: 23, verseStart: 1, verseEnd: 3 })).toBe('Psalm 23:1–3');
  });
});

describe('srs', () => {
  const fresh = { intervalDays: 0, ease: 2.5, reps: 0, lapses: 0, dueAt: 0 };
  const t0 = new Date(2026, 10, 1, 9).getTime();
  it('graduates new cards to 1 day, then 3 days, then grows', () => {
    const a = schedule(fresh, 'good', t0);
    expect(a.intervalDays).toBe(1);
    const b = schedule(a, 'good', t0);
    expect(b.intervalDays).toBe(3);
    const c = schedule(b, 'good', t0);
    expect(c.intervalDays).toBeGreaterThan(3);
  });
  it('lapses send the card back soon and lower ease', () => {
    const a = schedule({ ...fresh, reps: 3, intervalDays: 10 }, 'again', t0);
    expect(a.dueAt - t0).toBe(10 * 60_000);
    expect(a.ease).toBeCloseTo(2.3);
    expect(a.lapses).toBe(1);
  });
  it('buckets', () => {
    expect(bucket({ reps: 0, intervalDays: 0 })).toBe('new');
    expect(bucket({ reps: 2, intervalDays: 3 })).toBe('learning');
    expect(bucket({ reps: 6, intervalDays: 30 })).toBe('mastered');
  });
});

describe('streaks', () => {
  const today = new Date(2026, 10, 25); // Wednesday
  const days = (n: number, from = today) => Array.from({ length: n }, (_, i) => isoDate(addDays(from, -i)));
  it('counts consecutive days including today', () => {
    expect(dayStreak(new Set(days(5)), today)).toBe(5);
  });
  it('does not break before today is over', () => {
    expect(dayStreak(new Set(days(4, addDays(today, -1))), today)).toBe(4);
  });
  it('covers one missed day with grace', () => {
    const set = new Set([...days(3), ...days(3, addDays(today, -4))]);
    expect(dayStreak(set, today)).toBe(6);
  });
  it('breaks on two missed days', () => {
    const set = new Set([...days(2), ...days(3, addDays(today, -4))]);
    expect(dayStreak(set, today)).toBe(2);
  });
  it('sunday streak needs capture and review in the same week', () => {
    const sunday = new Date(2026, 10, 22);
    const capture = [isoDate(sunday), isoDate(addDays(sunday, -7)), isoDate(addDays(sunday, -14))];
    const review = [isoDate(addDays(sunday, 1)), isoDate(addDays(sunday, -6))];
    expect(sundayStreak(capture, review, today)).toBe(2);
  });
  it('week strip starts on Sunday', () => {
    const strip = weekStrip(new Set([isoDate(today)]), today);
    expect(strip[0].jsDay).toBe(0);
    expect(strip.find((d) => d.isToday)?.done).toBe(true);
  });
});
