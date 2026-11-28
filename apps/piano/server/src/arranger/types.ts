// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
/**
 * Shared types of @keyleaf/arranger. Times are in seconds for raw note events and in
 * quarter-note beats (from the first bar line) everywhere after the beat grid is known.
 */

/** A note heard in audio (Basic Pitch) or read from a file. */
export type NoteEvent = {
  /** Onset, seconds. */
  t0: number;
  /** Offset, seconds. */
  t1: number;
  /** MIDI note number (60 = middle C). */
  pitch: number;
  /** Loudness 0..1. */
  amp: number;
};

export type Mode = 'major' | 'minor';

/** A key: tonic pitch class (0 = C) and mode. */
export type KeySig = { tonic: number; mode: Mode };

export type TimeSig = { beats: number; beatType: number };

export type ChordQuality = 'maj' | 'min' | '7' | 'maj7' | 'm7' | 'sus4' | 'dim';

/** A chord over a span of beats. `root` null means no chord (N.C.). */
export type ChordSlot = { start: number; dur: number; root: number | null; quality: ChordQuality | null };

/** A note on the beat grid. `src` links a melody note to the full-transcription note it came from. */
export type QNote = { id: string; start: number; dur: number; pitch: number; vel: number; src?: string };

export type SourceKind = 'audio' | 'recording' | 'midi' | 'musicxml' | 'classic';

/**
 * The canonical song: beats, key, melody, chords and the full cleaned transcription.
 * Levels are generated from it; edits are applied to it.
 */
export type SongModel = {
  version: 1;
  source: SourceKind;
  timeSig: TimeSig;
  /** Tempo for playback, quarter notes per minute. */
  bpm: number;
  /** Seconds of each beat in the original audio (index 0 = bar 1, beat 1). Used for "Hear the original". */
  beatTimes: number[];
  measures: number;
  key: KeySig;
  melody: QNote[];
  chords: ChordSlot[];
  full: QNote[];
  /** 0..1, how sure the arranger is about the notes. */
  confidence: number;
  /** True when no chords could be found and the left hand is derived from the melody. */
  simpleHarmony: boolean;
  /** Cleaned raw events (seconds), kept so the beat can be re-fitted on the device. */
  events?: NoteEvent[];
};

export type Level = 1 | 2 | 3 | 4;

export type NoteNames = 'letters' | 'solfege' | 'off';

/** One onset in one hand: a single note or a chord, all with the same duration. */
export type ScoreEvent = {
  start: number;
  dur: number;
  pitches: number[];
  /** Model note ids behind each pitch (melody or full ids; chord-derived notes use "chord:<start>"). */
  srcIds: string[];
  /** Fingering per pitch (1 = thumb), when computed. */
  fingers?: (number | null)[];
};

export type ChordSymbol = { start: number; symbol: string; root: number; quality: ChordQuality };

export type LevelOptions = {
  noteNames?: NoteNames;
  fingering?: boolean;
  chordSymbols?: boolean;
  /** Semitones to transpose instead of the level's default key choice (SONG-06). */
  transpose?: number;
  /** Levels 1-2 normally move to an easy key; true keeps the song's key. */
  keepOriginalKey?: boolean;
};

export type LevelScore = {
  level: Level;
  timeSig: TimeSig;
  bpm: number;
  measures: number;
  /** Key as written (after transposition). */
  key: KeySig;
  /** Semitones applied relative to the song model. */
  transpose: number;
  /** Score beats per model beat: 2 when Levels 1-2 write 16th-note music in 8ths (3/8 becomes 3/4). */
  beatScale: number;
  rh: ScoreEvent[];
  lh: ScoreEvent[];
  chords: ChordSymbol[];
  noteNames: NoteNames;
  fingering: boolean;
  chordSymbols: boolean;
  /** About 1 (very easy) to 10 (hard). */
  difficulty: number;
  simpleLeftHand: boolean;
};

export type Hands = 'right' | 'left' | 'both';

/** A point in a level where the player has to play something. */
export type PracticeStep = {
  index: number;
  /** 1-based measure number. */
  measure: number;
  /** Beat within the measure (0-based, quarter notes). */
  beat: number;
  /** Absolute beat from bar 1. */
  at: number;
  /** Beats until the next step (or the end of the last note). */
  dur: number;
  pitches: number[];
  hands: ('right' | 'left')[];
  /** The melody pitch of this step, if the right hand plays here. */
  melody: number | null;
};

export type Edit =
  | { op: 'pitch'; noteId: string; delta: number }
  | { op: 'duration'; noteId: string; delta: number }
  | { op: 'delete'; noteId: string }
  | { op: 'add'; id: string; start: number; dur: number; pitch: number }
  | { op: 'chord'; start: number; root: number | null; quality: ChordQuality | null }
  | { op: 'shift'; beats: number }
  | { op: 'tempo'; bpm: number };
