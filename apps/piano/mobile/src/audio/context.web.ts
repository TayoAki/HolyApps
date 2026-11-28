import type { AudioCtx } from './types';

let ctx: AudioCtx | null = null;

export function getAudioContext(): AudioCtx {
  if (!ctx) {
    const W = window as unknown as { AudioContext?: new () => AudioCtx; webkitAudioContext?: new () => AudioCtx };
    const C = W.AudioContext ?? W.webkitAudioContext;
    if (!C) throw new Error('Web Audio is not available');
    ctx = new C();
  }
  return ctx;
}
