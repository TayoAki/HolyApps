import { AudioContext } from 'react-native-audio-api';

import type { AudioCtx } from './types';

let ctx: AudioCtx | null = null;

/**
 * iOS/Android: react-native-audio-api (Web Audio API in native code) for scheduled synth notes
 * and metronome clicks from one clock (SONG-04, PRAC-01). The web build uses the browser's
 * AudioContext (context.web.ts); the synth code is the same.
 */
export function getAudioContext(): AudioCtx {
  ctx ??= new AudioContext() as unknown as AudioCtx;
  return ctx;
}
