import { summarise, type AudioSummary } from './analyse';
import type { UploadSource } from '@/src/api/upload';

/** Decodes in the browser (Web Audio decodeAudioData) for the waveform. */
export async function analyseAudio(source: UploadSource): Promise<AudioSummary | null> {
  try {
    const blob = source.blob ?? (await (await fetch(source.uri)).blob());
    const data = await blob.arrayBuffer();
    const W = window as unknown as { OfflineAudioContext: new (c: number, l: number, r: number) => { decodeAudioData(b: ArrayBuffer): Promise<{ getChannelData(i: number): Float32Array; sampleRate: number }> } };
    const ctx = new W.OfflineAudioContext(1, 1, 22050);
    const buf = await ctx.decodeAudioData(data);
    return summarise(buf.getChannelData(0), buf.sampleRate);
  } catch {
    return null;
  }
}
