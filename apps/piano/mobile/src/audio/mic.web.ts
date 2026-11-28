import { useCallback, useEffect, useRef, useState } from 'react';

export type MicPermission = 'granted' | 'denied' | 'undetermined';

export async function micPermission(): Promise<MicPermission> {
  try {
    const p = await (navigator as unknown as { permissions?: { query(d: { name: string }): Promise<{ state: string }> } }).permissions?.query({ name: 'microphone' });
    return p?.state === 'granted' ? 'granted' : p?.state === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'undetermined';
  }
}

export async function requestMic(): Promise<MicPermission> {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    return 'granted';
  } catch {
    return 'denied';
  }
}

/**
 * Web preview: live microphone PCM through getUserMedia and the Web Audio API (expo-audio's
 * audio stream is native-only). No echo cancellation or gain control: music, not speech.
 */
export function useMicStream(onFrame: (samples: Float32Array, sampleRate: number) => void) {
  const cb = useRef(onFrame);
  cb.current = onFrame;
  const [state, setState] = useState<'off' | 'starting' | 'on' | 'denied' | 'error'>('off');
  const live = useRef<{ stream: MediaStream; ctx: AudioContext; node: ScriptProcessorNode } | null>(null);

  const stop = useCallback(() => {
    const l = live.current;
    live.current = null;
    if (l) {
      l.node.disconnect();
      l.stream.getTracks().forEach((t) => t.stop());
      void l.ctx.close().catch(() => undefined);
    }
    setState('off');
  }, []);

  const start = useCallback(async () => {
    if (live.current) return true;
    setState('starting');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch {
      setState('denied');
      return false;
    }
    try {
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const node = ctx.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = (e) => cb.current(Float32Array.from(e.inputBuffer.getChannelData(0)), ctx.sampleRate);
      src.connect(node);
      node.connect(ctx.destination);
      live.current = { stream, ctx, node };
      setState('on');
      return true;
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      setState('error');
      return false;
    }
  }, []);

  useEffect(() => () => stop(), [stop]);
  return { state, start, stop };
}
