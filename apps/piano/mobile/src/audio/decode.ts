import { decodeAudioData } from 'react-native-audio-api';

import { summarise, type AudioSummary } from './analyse';
import type { UploadSource } from '@/src/api/upload';

/** Decodes a local file on the device (react-native-audio-api) for the waveform. */
export async function analyseAudio(source: UploadSource): Promise<AudioSummary | null> {
  try {
    const buf = await decodeAudioData(source.uri, 8000);
    return summarise(buf.getChannelData(0), buf.sampleRate);
  } catch {
    return null;
  }
}
