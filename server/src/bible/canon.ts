import canonData from './canon.json' with { type: 'json' };

export type CanonBook = {
  /** 1 = Genesis … 66 = Revelation (Protestant canon order). */
  id: number;
  name: string;
  abbreviations: string[];
  chapters: number;
  /** verses[c - 1] = number of verses in chapter c (KJV versification). */
  verses: number[];
};

export const BOOKS: readonly CanonBook[] = canonData.books;

if (BOOKS.length !== 66) {
  throw new Error(`canon.json must list 66 books, found ${BOOKS.length}`);
}

export function getBook(id: number): CanonBook | undefined {
  return Number.isInteger(id) ? BOOKS[id - 1] : undefined;
}

/** Number of verses in a chapter, or undefined when the book or chapter does not exist. */
export function verseCount(bookId: number, chapter: number): number | undefined {
  const book = getBook(bookId);
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) return undefined;
  return book.verses[chapter - 1];
}
