import { describe, expect, it } from 'vitest';
import { parseSilences, planChunks } from '../src/audio/chunks.js';
import { countWords, dedupeJunction, filterHallucinations, mergeChunkTranscripts, removeRepeatedPrefix, type ChunkTranscript } from '../src/audio/merge.js';

describe('planChunks', () => {
  it('keeps short audio in one chunk', () => {
    expect(planChunks(300, { chunkSec: 600, overlapSec: 2 })).toEqual([{ index: 0, startSec: 0, endSec: 300 }]);
    // Within chunk + tail allowance: still one chunk rather than a tiny tail.
    expect(planChunks(640, { chunkSec: 600, overlapSec: 2 })).toHaveLength(1);
  });

  it('splits long audio with ~2 s overlaps around each boundary', () => {
    const plan = planChunks(1500, { chunkSec: 600, overlapSec: 2 });
    expect(plan).toEqual([
      { index: 0, startSec: 0, endSec: 601 },
      { index: 1, startSec: 599, endSec: 1201 },
      { index: 2, startSec: 1199, endSec: 1500 },
    ]);
  });

  it('never leaves a tiny final chunk', () => {
    const plan = planChunks(1230, { chunkSec: 600, overlapSec: 2 });
    expect(plan).toHaveLength(2);
    expect(plan[1]!.endSec - plan[1]!.startSec).toBeGreaterThan(600);
  });

  it('moves boundaries to nearby silences', () => {
    const plan = planChunks(1500, { chunkSec: 600, overlapSec: 2, silences: [{ start: 590, end: 591 }, { start: 1210, end: 1212 }] });
    expect(plan[0]!.endSec).toBe(591.5);
    expect(plan[1]!.startSec).toBe(589.5);
    expect(plan[1]!.endSec).toBe(1212);
  });

  it('ignores silences too far from the ideal boundary', () => {
    const plan = planChunks(1500, { chunkSec: 600, overlapSec: 2, silences: [{ start: 400, end: 401 }] });
    expect(plan[0]!.endSec).toBe(601);
  });

  it('parses ffmpeg silencedetect output', () => {
    const stderr = [
      '[silencedetect @ 0x1] silence_start: 12.5',
      '[silencedetect @ 0x1] silence_end: 13.25 | silence_duration: 0.75',
      'size=  N/A time=00:00:20.00',
      '[silencedetect @ 0x1] silence_start: -0.01',
      '[silencedetect @ 0x1] silence_end: 0.6 | silence_duration: 0.61',
    ].join('\n');
    expect(parseSilences(stderr)).toEqual([
      { start: 12.5, end: 13.25 },
      { start: 0, end: 0.6 },
    ]);
  });
});

describe('removeRepeatedPrefix', () => {
  it('removes words transcribed in both chunks', () => {
    expect(removeRepeatedPrefix('and God so loved the world', 'so loved the world that he gave')).toBe('that he gave');
  });

  it('keeps the full word when the earlier chunk cut it off', () => {
    expect(dedupeJunction('for God so loved the wor', 'God so loved the world that he gave')).toEqual({
      prev: 'for God so loved the',
      next: 'world that he gave',
    });
  });

  it('drops a fragment that starts the later chunk', () => {
    expect(dedupeJunction('God so loved the world', 'orld that he gave')).toEqual({ prev: 'God so loved the world', next: 'that he gave' });
  });

  it('tolerates one misheard word in a long overlap', () => {
    expect(removeRepeatedPrefix('we are more than conquerors through him', 'were more than conquerors through him who loved us')).toBe('who loved us');
  });

  it('keeps text when nothing repeats', () => {
    expect(removeRepeatedPrefix('the end of one thought.', 'A completely new sentence starts here.')).toBe('A completely new sentence starts here.');
    // A single short common word is not enough evidence.
    expect(removeRepeatedPrefix('turn to the', 'the next page')).toBe('the next page');
  });

  it('can remove the whole segment', () => {
    expect(removeRepeatedPrefix('let us pray together', 'pray together')).toBe('');
  });
});

describe('mergeChunkTranscripts', () => {
  it('offsets segment times by the chunk start', () => {
    const chunks: ChunkTranscript[] = [
      { startMs: 0, endMs: 601_000, segments: [{ startMs: 0, endMs: 4000, text: ' Good morning.' }] },
      { startMs: 599_000, endMs: 900_000, segments: [{ startMs: 3000, endMs: 6000, text: 'Turn to John 3:16.' }] },
    ];
    expect(mergeChunkTranscripts(chunks)).toEqual([
      { startMs: 0, endMs: 4000, text: 'Good morning.' },
      { startMs: 602_000, endMs: 605_000, text: 'Turn to John 3:16.' },
    ]);
  });

  it('keeps each segment in the chunk that owns its midpoint and de-duplicates the junction', () => {
    // Overlap is 599 s to 601 s; the cut is at 600 s.
    const chunks: ChunkTranscript[] = [
      {
        startMs: 0,
        endMs: 601_000,
        segments: [
          { startMs: 590_000, endMs: 598_000, text: 'We are more than conquerors' },
          { startMs: 598_000, endMs: 601_000, text: 'through him who lo' }, // midpoint 599.5 s: owned here
        ],
      },
      {
        startMs: 599_000,
        endMs: 1_200_000,
        segments: [
          { startMs: 0, endMs: 1500, text: 'him' }, // midpoint 599.75 s: belongs to chunk 0, dropped
          { startMs: 500, endMs: 6000, text: 'him who loved us. Nothing can separate us.' }, // midpoint 602.25 s
        ],
      },
    ];
    const merged = mergeChunkTranscripts(chunks);
    expect(merged.map((s) => s.text)).toEqual(['We are more than conquerors', 'through him who', 'loved us. Nothing can separate us.']);
    // Monotonic times.
    for (let i = 1; i < merged.length; i++) expect(merged[i]!.startMs).toBeGreaterThanOrEqual(merged[i - 1]!.endMs);
  });

  it('drops a junction segment that is entirely repeated', () => {
    const chunks: ChunkTranscript[] = [
      { startMs: 0, endMs: 601_000, segments: [{ startMs: 596_000, endMs: 600_500, text: 'Let us pray together' }] },
      { startMs: 599_000, endMs: 700_000, segments: [{ startMs: 1100, endMs: 2000, text: 'pray together' }, { startMs: 2500, endMs: 5000, text: 'Father, thank you.' }] },
    ];
    expect(mergeChunkTranscripts(chunks).map((s) => s.text)).toEqual(['Let us pray together', 'Father, thank you.']);
  });

  it('handles chunks given out of order and empty segments', () => {
    const chunks: ChunkTranscript[] = [
      { startMs: 599_000, endMs: 700_000, segments: [{ startMs: 5000, endMs: 7000, text: 'Second.' }] },
      { startMs: 0, endMs: 601_000, segments: [{ startMs: 0, endMs: 1000, text: '   ' }, { startMs: 1000, endMs: 2000, text: 'First.' }] },
    ];
    expect(mergeChunkTranscripts(chunks).map((s) => s.text)).toEqual(['First.', 'Second.']);
  });

  it('returns integer milliseconds', () => {
    const merged = mergeChunkTranscripts([{ startMs: 0, endMs: 10_000, segments: [{ startMs: 1234.567, endMs: 2345.678, text: 'Hi' }] }]);
    expect(merged[0]).toEqual({ startMs: 1235, endMs: 2346, text: 'Hi' });
  });
});

describe('filterHallucinations', () => {
  it('drops silence, repetition loops and immediate long repeats', () => {
    const out = filterHallucinations([
      { startMs: 0, endMs: 1000, text: 'Welcome, everyone.' },
      { startMs: 1000, endMs: 2000, text: 'Thank you.', noSpeechProb: 0.9, avgLogprob: -1.4 },
      { startMs: 2000, endMs: 3000, text: 'la la la la la la la la', compressionRatio: 3.1 },
      { startMs: 3000, endMs: 4000, text: 'Please open your Bibles to Romans.' },
      { startMs: 4000, endMs: 5000, text: 'Please open your Bibles to Romans.' },
      { startMs: 5000, endMs: 6000, text: '...' },
      { startMs: 6000, endMs: 7000, text: 'Amen.' },
      { startMs: 7000, endMs: 8000, text: 'Amen.' },
    ]);
    expect(out.map((s) => s.text)).toEqual(['Welcome, everyone.', 'Please open your Bibles to Romans.', 'Amen.', 'Amen.']);
  });

  it('counts words', () => {
    expect(countWords([{ text: 'John 3:16 says, "God so loved."' }, { text: '' }])).toBe(7);
  });
});
