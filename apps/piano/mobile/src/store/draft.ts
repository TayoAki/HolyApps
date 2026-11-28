import { create } from 'zustand';

import type { UploadSource } from '@/src/api/upload';
import type { AudioSummary } from '@/src/audio/analyse';
import type { ParsedMidi, ParsedScore } from '@/src/arranger';

/** The song being added (ADD-02 to ADD-05), before it becomes a library row. */
export type Draft = {
  kind: 'audio' | 'recording' | 'midi' | 'musicxml';
  source: UploadSource;
  fileName: string;
  durationSec: number | null;
  summary: AudioSummary | null;
  midi?: ParsedMidi;
  score?: ParsedScore;
  /** Chosen MIDI track or MusicXML part (ADD-04). */
  track?: number;
  /** Re-arranging another part of an existing song (LIB-04). */
  fromSongId?: string;
  title?: string;
  artist?: string;
};

export const useDraft = create<{ draft: Draft | null; set: (d: Draft | null) => void; patch: (p: Partial<Draft>) => void }>((set) => ({
  draft: null,
  set: (draft) => set({ draft }),
  patch: (p) => set((s) => (s.draft ? { draft: { ...s.draft, ...p } } : s)),
}));

/** Result handed back from the paywall to the screen that opened it (ACT-05). */
export const usePaywallResult = create<{ result: { kind: 'plus' | 'one_song'; unlockToken?: string; at: number } | null; set: (r: { kind: 'plus' | 'one_song'; unlockToken?: string } | null) => void }>((set) => ({
  result: null,
  set: (r) => set({ result: r ? { ...r, at: Date.now() } : null }),
}));
