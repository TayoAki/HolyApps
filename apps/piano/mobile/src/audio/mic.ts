import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync, useAudioStream } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

export type MicPermission = 'granted' | 'denied' | 'undetermined';

export async function micPermission(): Promise<MicPermission> {
  try {
    const r = await getRecordingPermissionsAsync();
    return r.granted ? 'granted' : r.canAskAgain === false || r.status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'undetermined';
  }
}

export async function requestMic(): Promise<MicPermission> {
  try {
    const r = await requestRecordingPermissionsAsync();
    return r.granted ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

/**
 * Live microphone PCM (float32 mono) for the note detector and the sound check (PRAC-02,
 * PRAC-06), through expo-audio's audio stream on iOS, Android and web. Practice audio is never
 * stored or uploaded.
 */
export function useMicStream(onFrame: (samples: Float32Array, sampleRate: number) => void) {
  const cb = useRef(onFrame);
  cb.current = onFrame;
  const [state, setState] = useState<'off' | 'starting' | 'on' | 'denied' | 'error'>('off');
  const { stream } = useAudioStream({
    sampleRate: 44100,
    channels: 1,
    encoding: 'float32',
    onBuffer: (b) => {
      const data = new Float32Array(b.data);
      if (b.channels > 1) {
        const mono = new Float32Array(Math.floor(data.length / b.channels));
        for (let i = 0; i < mono.length; i++) mono[i] = data[i * b.channels]!;
        cb.current(mono, b.sampleRate);
      } else cb.current(data, b.sampleRate);
    },
  });
  const start = useCallback(async () => {
    setState('starting');
    const perm = await requestMic();
    if (perm !== 'granted') {
      setState('denied');
      return false;
    }
    try {
      await stream.start();
      setState('on');
      return true;
    } catch {
      setState('error');
      return false;
    }
  }, [stream]);
  const stop = useCallback(() => {
    try {
      stream.stop();
    } catch {
      /* already stopped */
    }
    setState('off');
  }, [stream]);
  useEffect(() => () => stop(), [stop]);
  return { state, start, stop };
}
