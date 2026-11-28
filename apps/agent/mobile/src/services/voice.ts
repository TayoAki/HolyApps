import { AudioQuality, IOSOutputFormat, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState, type RecordingOptions } from 'expo-audio';
import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { api, friendlyError } from '@/src/api/client';
import { config } from '@/src/config';

/** ASK-03: m4a (AAC, mono, 32 kbps) on the phone, webm in a browser; the server converts and transcribes. */
export const VOICE_PRESET: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 22050,
  numberOfChannels: 1,
  bitRate: 32000,
  isMeteringEnabled: true,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32000 },
};

export type VoiceState = 'idle' | 'recording' | 'transcribing' | 'denied';

export function useVoice(onText: (text: string) => void, onError: (msg: string) => void) {
  const recorder = useAudioRecorder(VOICE_PRESET);
  const status = useAudioRecorderState(recorder, 200);
  const [state, setState] = useState<VoiceState>('idle');
  const cancelled = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = useCallback(
    async (send: boolean) => {
      if (timer.current) clearTimeout(timer.current);
      cancelled.current = !send;
      try {
        await recorder.stop();
      } catch {
        /* already stopped */
      }
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      const uri = recorder.uri;
      if (!send || !uri) {
        setState('idle');
        return;
      }
      setState('transcribing');
      try {
        const name = Platform.OS === 'web' ? 'task.webm' : 'task.m4a';
        const { text } = await api.voice({ uri, name, mime: Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4' });
        onText(text);
      } catch (e) {
        onError(friendlyError(e));
      } finally {
        setState('idle');
      }
    },
    [recorder, onText, onError],
  );

  const start = useCallback(async () => {
    const perm = await requestRecordingPermissionsAsync().catch(() => ({ granted: false }));
    if (!perm.granted) {
      setState('denied');
      return false;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      cancelled.current = false;
      setState('recording');
      // Max 2 minutes, then it sends what it has.
      timer.current = setTimeout(() => void stop(true), config.maxVoiceSec * 1000);
      return true;
    } catch {
      setState('denied');
      return false;
    }
  }, [recorder, stop]);

  return { state, setState, start, stop, durationMs: status.durationMillis ?? 0, metering: status.metering ?? null };
}
