import { OSMD_SOURCE } from '@/src/score/osmdSource';
import { HOST_SOURCE } from '@/src/score/hostSource';
import { scoreHtml } from '@/src/score/html';

let cached: string | null = null;
let cachedSmall: string | null = null;

/** The renderer page (built once; it carries OpenSheetMusicDisplay, about 1.5 MB). */
export function scorePage(small = false): string {
  if (small) return (cachedSmall ??= scoreHtml(OSMD_SOURCE, HOST_SOURCE, { minHeight: 40 }));
  return (cached ??= scoreHtml(OSMD_SOURCE, HOST_SOURCE));
}
