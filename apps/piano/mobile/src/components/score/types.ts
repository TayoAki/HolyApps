export type ScoreCursor = { measure: number; beat: number; expected?: number[] | null; scroll?: boolean; instant?: boolean };
export type ScoreMark = { measure: number; beat: number; pitches?: number[] | null; state: 'hit' | 'wrong' | 'miss' | 'expected' | 'clear' };
export type RenderInfo = { measures: number; height: number; systems: { firstMeasure: number; top: number; bottom: number }[] };
export type TapNote = { measure: number; beat: number; staff: number; pitch: number };

export type ScoreViewProps = {
  xml: string | null;
  /** Fixed height (preview); otherwise the view fills its parent. */
  height?: number;
  zoom?: number;
  fingering?: boolean;
  lyrics?: boolean;
  chords?: boolean;
  cursor?: ScoreCursor | null;
  loop?: { from: number; to: number } | null;
  editMode?: boolean;
  selected?: { measure: number; beat: number; pitch: number } | null;
  onTapBar?: (measure: number) => void;
  onTapNote?: (n: TapNote) => void;
  onRendered?: (info: RenderInfo) => void;
  onError?: (message: string) => void;
  testID?: string;
};

export type ScoreHandle = {
  mark(m: ScoreMark): void;
  clearMarks(): void;
  scrollTo(measure: number): void;
  /** The rendered sheet as SVG markup (Print & export, SONG-07). */
  svg(): Promise<string>;
};

export type HostMessage =
  | { type: 'ready' }
  | ({ type: 'rendered' } & RenderInfo)
  | { type: 'tapBar'; measure: number; fraction: number; editMode: boolean }
  | ({ type: 'tapNote' } & TapNote)
  | { type: 'svg'; svg: string }
  | { type: 'error'; message: string };
