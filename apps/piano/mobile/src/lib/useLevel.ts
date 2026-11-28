import { useMemo } from 'react';

import { buildLevel, practiceSteps, toMusicXML, type Hands, type Level, type LevelScore } from '@/src/arranger';
import { effectiveModel, type Song } from '@/src/db/songs';
import { useSettings } from '@/src/store/settings';

/** A level of a song, generated on the device from the song model and its fixes (SONG-03). */
export function useLevel(song: Song | null | undefined, level: Level, opts: { noteNames?: boolean } = {}) {
  const noteNames = useSettings((s) => s.noteNames);
  const fingering = useSettings((s) => s.fingering);
  const chordSymbols = useSettings((s) => s.chordSymbols);
  const keepOriginalKey = useSettings((s) => s.keepOriginalKey);
  const model = useMemo(() => (song ? effectiveModel(song) : null), [song?.model, song?.edits]); // eslint-disable-line react-hooks/exhaustive-deps
  const transpose = song?.transpose ?? undefined;
  return useMemo(() => {
    if (!model) return { model: null, score: null as LevelScore | null, xml: null as string | null };
    const score = buildLevel(model, level, {
      noteNames: level <= 2 && opts.noteNames !== false ? noteNames : 'off',
      fingering: fingering && level <= 2,
      chordSymbols: chordSymbols && (level === 2 || level === 3),
      keepOriginalKey,
      ...(transpose !== undefined ? { transpose } : {}),
    });
    return { model, score, xml: toMusicXML(score, { title: song?.title, composer: song?.artist || undefined, arranger: `Keyleaf · Level ${level}` }) };
  }, [model, level, noteNames, fingering, chordSymbols, keepOriginalKey, transpose, opts.noteNames, song?.title, song?.artist]);
}

export function stepsFor(score: LevelScore | null, hands: Hands, range?: { from: number; to: number }) {
  return score ? practiceSteps(score, hands, range) : [];
}

export const LEVEL_NAMES: Record<Level, string> = { 1: 'First notes', 2: 'Easy', 3: 'Both hands', 4: 'Full' };
export const LEVEL_CAPTIONS: Record<Level, string> = {
  1: 'Melody only, right hand, easy key, note names',
  2: 'Adds one left-hand note per bar',
  3: 'Original key, melody with left-hand chords',
  4: 'Closest to the recording',
};

/** Absolute beat → 1-based measure and beat in the measure (for the score cursor). */
export function posOf(score: LevelScore, at: number): { measure: number; beat: number } {
  const bar = (score.timeSig.beats * 4) / score.timeSig.beatType;
  const measure = Math.floor(at / bar + 1e-9) + 1;
  return { measure, beat: Math.round((at - (measure - 1) * bar) * 1000) / 1000 };
}

export const barLength = (score: LevelScore) => (score.timeSig.beats * 4) / score.timeSig.beatType;
