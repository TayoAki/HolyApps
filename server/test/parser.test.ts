import { describe, expect, it } from 'vitest';
import { extractRefs, findReferences, parseRefString } from '../src/bible/parser.js';
import { formatRef } from '../src/bible/validate.js';
import { readNumber, readNumberWords } from '../src/bible/numbers.js';

const refs = (text: string) => findReferences(text).map((f) => formatRef(f.ref));
const one = (text: string) => {
  const found = findReferences(text);
  expect(found).toHaveLength(1);
  return found[0]!;
};

describe('number words', () => {
  it.each([
    ['three', 3],
    ['sixteen', 16],
    ['twenty-eight', 28],
    ['twenty eight', 28],
    ['one hundred nineteen', 119],
    ['one hundred and five', 105],
    ['a hundred and fifty', 150],
    ['hundred', 100],
  ])('reads %s', (text, value) => {
    expect(readNumberWords(text, 0)?.value).toBe(value);
  });

  it('keeps adjacent numbers separate', () => {
    const first = readNumberWords('eight twenty-eight', 0)!;
    expect(first.value).toBe(8);
    expect(readNumberWords('eight twenty-eight', first.end + 1)?.value).toBe(28);
    const a = readNumberWords('one hundred nineteen one hundred five', 0)!;
    expect(a.value).toBe(119);
    expect(readNumberWords('one hundred nineteen one hundred five', a.end + 1)?.value).toBe(105);
  });

  it('does not treat "and" or ordinals as numbers', () => {
    expect(readNumberWords('and', 0)).toBeNull();
    expect(readNumberWords('one hundred and', 0)?.value).toBe(100);
    expect(readNumber('3rd', 0)).toBeNull();
    expect(readNumber('16', 0)?.value).toBe(16);
  });
});

describe('written references', () => {
  it.each([
    ['For God so loved the world, John 3:16.', 'John 3:16'],
    ['Romans 8:28-30', 'Romans 8:28-30'],
    ['Romans 8:28–30', 'Romans 8:28-30'],
    ['Rom. 8:28', 'Romans 8:28'],
    ['Romans 8.28 says', 'Romans 8:28'],
    ['Ps 23', 'Psalm 23'],
    ['Ps. 23', 'Psalm 23'],
    ['Psalms 119:105', 'Psalm 119:105'],
    ['1Cor 13:4-7', '1 Corinthians 13:4-7'],
    ['1 Co 13:4', '1 Corinthians 13:4'],
    ['II Kings 2:11', '2 Kings 2:11'],
    ['Song of Solomon 2:4', 'Song of Solomon 2:4'],
    ['Phil 4:13', 'Philippians 4:13'],
    ['Philemon 6', 'Philemon 1:6'],
    ['Jude 24', 'Jude 1:24'],
    ['Revelation 22:21', 'Revelation 22:21'],
    ['Is 53:5', 'Isaiah 53:5'],
    ['Jn 3:16', 'John 3:16'],
    ['acts 2:38', 'Acts 2:38'],
    ['first samuel 17:45', '1 Samuel 17:45'],
    ['1st Samuel 17', '1 Samuel 17'],
  ])('%s → %s', (text, expected) => {
    expect(refs(text)).toEqual([expected]);
  });

  it('tells the gospel of John from the letters', () => {
    expect(refs('1 John 4:8 and John 4:8')).toEqual(['1 John 4:8', 'John 4:8']);
    expect(refs('Third John 4')).toEqual(['3 John 1:4']);
  });

  it('reads lists and ranges within one book', () => {
    expect(refs('Romans 8:28; 12:1-2')).toEqual(['Romans 8:28', 'Romans 12:1-2']);
    expect(refs('John 3:16, 18')).toEqual(['John 3:16', 'John 3:18']);
    expect(refs('Ephesians 2:8 and 9')).toEqual(['Ephesians 2:8-9']);
  });

  it('clips ranges that run into the next chapter', () => {
    expect(refs('John 3:16-4:2')).toEqual(['John 3:16-36']);
  });

  it('reports offsets of the matched text', () => {
    const text = 'Turn to Romans 8:28 now';
    const f = one(text);
    expect(text.slice(f.start, f.end)).toBe('Romans 8:28');
  });
});

describe('spoken references', () => {
  it.each([
    ['Turn with me to John chapter three verse sixteen', 'John 3:16'],
    ['First Corinthians thirteen is the love chapter', '1 Corinthians 13'],
    ['Romans eight twenty-eight', 'Romans 8:28'],
    ['Psalm one hundred nineteen verse one hundred five', 'Psalm 119:105'],
    ['Second Timothy three sixteen', '2 Timothy 3:16'],
    ['Romans, chapter eight, verse twenty-eight', 'Romans 8:28'],
    ['Romans chapter 8 and verse 28', 'Romans 8:28'],
    ['John 3, verses 16 and 17', 'John 3:16-17'],
    ['First Corinthians chapter thirteen verses four through seven', '1 Corinthians 13:4-7'],
    ['Acts 2 38', 'Acts 2:38'],
    ['in Romans 8, 28 Paul says', 'Romans 8:28'],
    ['John 316', 'John 3:16'],
  ])('%s → %s', (text, expected) => {
    expect(refs(text)).toEqual([expected]);
  });

  it('marks bare chapter mentions of name-like books as low confidence', () => {
    expect(one('Mark 4').confidence).toBe('low');
    expect(one('Turn to John chapter 3').confidence).toBe('high');
    expect(one('Psalm 23').confidence).toBe('high');
  });

  it('does not let "1 Corinthians" lose its number to the previous reference', () => {
    expect(refs('Romans 12 1 Corinthians 13')).toEqual(['Romans 12', '1 Corinthians 13']);
  });
});

describe('invalid references and false positives', () => {
  it.each(['John 3:37', 'Jude 2:1', 'Romans 17', 'Psalm 151', 'Genesis 0:1', 'Corinthians 13', 'Revelation 22:22'])('drops %s', (text) => {
    expect(findReferences(text)).toEqual([]);
  });

  it.each([
    'my job 5 days a week',
    'Mark one thing on your calendar',
    'I am 5 years old',
    'this is 53 people',
    'John. 3 people came',
    'numbers 6 and 7 are close',
    'jn 3:16',
    'In 2020 we moved',
    'Johnson 3:16',
  ])('finds nothing in "%s"', (text) => {
    expect(findReferences(text)).toEqual([]);
  });

  it('falls back to the chapter when a bare second number is not a verse', () => {
    expect(refs('Psalm 23 50 times')).toEqual(['Psalm 23']);
  });
});

describe('parseRefString (model output)', () => {
  it('parses canonical strings leniently', () => {
    expect(parseRefString('Romans 8:28-30')).toEqual({ book: 45, chapter: 8, verseStart: 28, verseEnd: 30 });
    expect(parseRefString('psalm 23')).toEqual({ book: 19, chapter: 23, verseStart: 1, verseEnd: 6 });
    expect(parseRefString('(John 3:16)')).toEqual({ book: 43, chapter: 3, verseStart: 16, verseEnd: 16 });
    expect(parseRefString('Luke 15:11-32 KJV')).toEqual({ book: 42, chapter: 15, verseStart: 11, verseEnd: 32 });
  });

  it('rejects invented or buried references', () => {
    expect(parseRefString('Hezekiah 3:5')).toBeNull();
    expect(parseRefString('John 22:1')).toBeNull();
    expect(parseRefString('as the apostle wrote in Romans 8:28')).toBeNull();
    expect(parseRefString('')).toBeNull();
  });
});

describe('extractRefs', () => {
  it('returns distinct references in order of first mention', () => {
    const text = 'Read Philippians 4:6-7, then Matthew 6:34. Philippians 4:6-7 again, and Psalm 23.';
    expect(extractRefs(text).map(formatRef)).toEqual(['Philippians 4:6-7', 'Matthew 6:34', 'Psalm 23']);
  });
});
