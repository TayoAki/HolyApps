import { describe, expect, it } from 'vitest';
import canon from '../src/bible/canon.json' with { type: 'json' };
import { BOOKS, getBook, verseCount } from '../src/bible/canon.js';
import { dedupeRefs, formatRef, isValidRef, isWholeChapter, refsOverlap, validateRef, wholeChapter } from '../src/bible/validate.js';

describe('canon.json', () => {
  it('has the 66-book Protestant canon with KJV counts', () => {
    expect(BOOKS).toHaveLength(66);
    expect(BOOKS.map((b) => b.id)).toEqual(Array.from({ length: 66 }, (_, i) => i + 1));
    expect(canon.totalChapters).toBe(1189);
    expect(canon.totalVerses).toBe(31102);
    const total = BOOKS.reduce((n, b) => n + b.verses.reduce((a, v) => a + v, 0), 0);
    expect(total).toBe(31102);
    for (const b of BOOKS) {
      expect(b.verses).toHaveLength(b.chapters);
      expect(b.abbreviations.length).toBeGreaterThan(0);
    }
  });

  it('matches well-known counts', () => {
    expect(getBook(1)?.name).toBe('Genesis');
    expect(getBook(40)?.name).toBe('Matthew');
    expect(getBook(66)?.name).toBe('Revelation');
    expect(verseCount(19, 119)).toBe(176);
    expect(verseCount(43, 3)).toBe(36);
    expect(verseCount(64, 1)).toBe(14); // 3 John has 14 verses in the KJV
    expect(verseCount(39, 5)).toBeUndefined(); // Malachi has 4 chapters in the KJV
    expect(getBook(0)).toBeUndefined();
    expect(getBook(67)).toBeUndefined();
  });
});

describe('validateRef', () => {
  it('accepts real references', () => {
    expect(validateRef({ book: 43, chapter: 3, verseStart: 16, verseEnd: 16 })).not.toBeNull();
    expect(validateRef({ book: 45, chapter: 8, verseStart: 28, verseEnd: 39 })).not.toBeNull();
    expect(validateRef({ book: 65, chapter: 1, verseStart: 24, verseEnd: 25 })).not.toBeNull();
  });

  it.each([
    [{ book: 0, chapter: 1, verseStart: 1, verseEnd: 1 }, 'book 0'],
    [{ book: 67, chapter: 1, verseStart: 1, verseEnd: 1 }, 'book 67'],
    [{ book: 43, chapter: 22, verseStart: 1, verseEnd: 1 }, 'chapter past the end'],
    [{ book: 43, chapter: 3, verseStart: 37, verseEnd: 37 }, 'verse past the end'],
    [{ book: 43, chapter: 3, verseStart: 16, verseEnd: 40 }, 'range past the end'],
    [{ book: 43, chapter: 3, verseStart: 18, verseEnd: 16 }, 'reversed range'],
    [{ book: 43, chapter: 3, verseStart: 0, verseEnd: 1 }, 'verse 0'],
    [{ book: 43, chapter: 3.5, verseStart: 1, verseEnd: 1 }, 'fractional chapter'],
  ])('rejects %j (%s)', (ref) => {
    expect(validateRef(ref)).toBeNull();
    expect(isValidRef(ref)).toBe(false);
  });
});

describe('helpers', () => {
  it('formats references', () => {
    expect(formatRef({ book: 43, chapter: 3, verseStart: 16, verseEnd: 16 })).toBe('John 3:16');
    expect(formatRef({ book: 45, chapter: 8, verseStart: 28, verseEnd: 30 })).toBe('Romans 8:28-30');
    expect(formatRef(wholeChapter(19, 23)!)).toBe('Psalm 23');
    expect(formatRef(wholeChapter(46, 13)!)).toBe('1 Corinthians 13');
    expect(formatRef({ book: 65, chapter: 1, verseStart: 24, verseEnd: 24 })).toBe('Jude 1:24');
  });

  it('builds whole chapters and detects them', () => {
    expect(wholeChapter(19, 23)).toEqual({ book: 19, chapter: 23, verseStart: 1, verseEnd: 6 });
    expect(wholeChapter(19, 151)).toBeNull();
    expect(isWholeChapter({ book: 19, chapter: 23, verseStart: 1, verseEnd: 6 })).toBe(true);
    expect(isWholeChapter({ book: 19, chapter: 23, verseStart: 1, verseEnd: 5 })).toBe(false);
  });

  it('detects overlap and removes duplicates', () => {
    const a = { book: 45, chapter: 8, verseStart: 28, verseEnd: 30 };
    const b = { book: 45, chapter: 8, verseStart: 30, verseEnd: 31 };
    const c = { book: 45, chapter: 9, verseStart: 1, verseEnd: 1 };
    expect(refsOverlap(a, b)).toBe(true);
    expect(refsOverlap(a, c)).toBe(false);
    expect(dedupeRefs([a, b, { ...a }])).toEqual([a, b]);
  });
});
