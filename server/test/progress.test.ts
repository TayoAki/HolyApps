import { describe, expect, it } from 'vitest';
import { Estimator } from '../src/jobs/progress.js';
import type { JobRecord } from '../src/jobs/store.js';

const T0 = Date.parse('2026-11-28T12:00:00Z');
const job = (patch: Partial<JobRecord> = {}): JobRecord => ({
  id: 'j',
  userId: 'u',
  kind: 'upload',
  createdAt: T0,
  updatedAt: T0,
  stage: 'queued',
  stageStartedAt: T0,
  input: { translation: 'KJV', language: 'en', marks: [], probedSec: 2700 },
  audioSec: 2700,
  ...patch,
});

describe('Estimator', () => {
  const est = () => new Estimator({ chunkSec: 600, parallel: 3, concurrency: 2 });

  it('adds queue wait only for jobs that are actually waiting', () => {
    const e = est();
    const started = e.status(job(), T0, null).etaSeconds!;
    const waiting = e.status(job(), T0, 3).etaSeconds!;
    expect(started).toBeGreaterThan(30);
    expect(waiting).toBeGreaterThan(started);
  });

  it('reports progress that grows through the stages and never goes backwards', () => {
    const e = est();
    const a = e.status(job({ stage: 'preparing' }), T0 + 1000, null).progress;
    const b = e.status(job({ stage: 'transcribing', stageStartedAt: T0, chunksTotal: 5, chunksDone: 2 }), T0 + 2000, null).progress;
    const c = e.status(job({ stage: 'transcribing', stageStartedAt: T0, chunksTotal: 5, chunksDone: 1 }), T0 + 2500, null).progress;
    const d = e.status(job({ stage: 'making_cards', stageStartedAt: T0 }), T0 + 3000, null).progress;
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBe(b); // floor: a lower reading is clamped
    expect(d).toBeGreaterThan(b);
    expect(d).toBeLessThan(1);
  });

  it('gives an ETA that shrinks as stages complete, and none when finished', () => {
    const e = est();
    const early = e.status(job({ stage: 'transcribing', chunksTotal: 5, chunksDone: 0 }), T0, null).etaSeconds!;
    const late = e.status(job({ stage: 'making_cards' }), T0, null).etaSeconds!;
    expect(late).toBeLessThan(early);
    const done = e.status(job({ stage: 'done' }), T0, null);
    expect(done).toMatchObject({ progress: 1 });
    expect(done.etaSeconds).toBeUndefined();
    const failed = e.status(job({ stage: 'failed', failedAtProgress: 0.42, error: { code: 'analysis_failed', message: 'x' } }), T0, null);
    expect(failed).toMatchObject({ progress: 0.42, error: { code: 'analysis_failed' } });
  });

  it('learns from measured durations', () => {
    const e = est();
    const before = e.expectedSec('writing_notes', job());
    e.observe('notesSec', 8);
    expect(e.expectedSec('writing_notes', job())).toBeLessThan(before);
  });
});
