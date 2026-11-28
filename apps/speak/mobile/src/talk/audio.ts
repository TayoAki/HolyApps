import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type RecordingOptions } from 'expo-audio';
import * as Speech from 'expo-speech';
import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';

import type { Speed } from '@/src/api/contract';
import { api } from '@/src/api/client';
import { characterById, type Character } from '@/src/content/characters';
import { getSettings } from '@/src/store/settings';

/** Learner turns: mono AAC, small; the server converts to 16 kHz PCM anyway. */
export const TURN_RECORDING: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 22050,
  numberOfChannels: 1,
  bitRate: 32000,
  isMeteringEnabled: true,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: 'aac ', audioQuality: 64, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: { mimeType: 'audio/webm', bitsPerSecond: 128000 },
};

/** iOS playAndRecord on the speaker; let the mic stay open between turns. */
export async function conversationAudioMode() {
  await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, interruptionMode: 'doNotMix', shouldRouteThroughEarpiece: false, shouldPlayInBackground: false }).catch(() => {});
}

export async function playbackAudioMode() {
  await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: 'mixWithOthers', shouldRouteThroughEarpiece: false }).catch(() => {});
}

export type PlayResult = 'done' | 'stopped' | 'error' | 'timeout';

let current: { player: AudioPlayer | null; resolve: ((r: PlayResult) => void) | null; speech: boolean } = { player: null, resolve: null, speech: false };

export function stopPlayback() {
  const c = current;
  current = { player: null, resolve: null, speech: false };
  if (c.player) {
    try {
      c.player.pause();
      c.player.remove();
    } catch {
      /* already gone */
    }
  }
  if (c.speech) Speech.stop().catch(() => {});
  c.resolve?.('stopped');
}

/** Plays a URL; resolves when it ends. Times out if it hasn't started within `startTimeoutMs`. */
export function playUrl(url: string, rate = 1, startTimeoutMs = 7000): Promise<PlayResult> {
  stopPlayback();
  return new Promise<PlayResult>((resolve) => {
    let started = false;
    let settled = false;
    const finish = (r: PlayResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sub?.remove();
      try {
        player.remove();
      } catch {
        /* ignore */
      }
      if (current.player === player) current = { player: null, resolve: null, speech: false };
      resolve(r);
    };
    const player = createAudioPlayer({ uri: url }, { updateInterval: 100 });
    current = { player, resolve: finish, speech: false };
    const timer = setTimeout(() => !started && finish('timeout'), startTimeoutMs);
    const sub = player.addListener('playbackStatusUpdate', (st) => {
      if (st.playing || st.currentTime > 0) started = true;
      if (st.didJustFinish) finish('done');
    });
    try {
      if (rate !== 1) player.setPlaybackRate(rate, 'high');
      player.play();
    } catch {
      finish('error');
    }
  });
}

/** On-device voice (expo-speech) with the character's pitch and rate. */
export function speakDevice(text: string, character: Character, speed: number, slow = false): Promise<PlayResult> {
  stopPlayback();
  return new Promise<PlayResult>((resolve) => {
    let settled = false;
    const finish = (r: PlayResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      if (current.speech) current = { player: null, resolve: null, speech: false };
      resolve(r);
    };
    current = { player: null, resolve: finish, speech: true };
    // Browsers without voices never call back: guess the length and move on.
    const guard = setTimeout(() => finish('done'), 1500 + text.length * 90 * (slow ? 1.4 : 1));
    try {
      Speech.speak(text, {
        language: 'en-US',
        pitch: character.device.pitch,
        rate: Math.max(0.5, character.device.rate * speed * (slow ? 0.8 : 1) * (Platform.OS === 'ios' ? 1 : 1)),
        onDone: () => finish('done'),
        onStopped: () => finish('stopped'),
        onError: () => finish('error'),
      });
    } catch {
      finish('error');
    }
  });
}

/**
 * The partner says a line: the server voice when there is one (gpt-audio-mini), else the
 * phone's voice. A server voice that fails or is slow to start falls back to the phone.
 */
export async function sayLine(text: string, opts: { url: string | null; characterId: string; speed: Speed; slow?: boolean }): Promise<PlayResult> {
  const character = characterById(opts.characterId);
  const rate = (opts.slow ? 0.75 : 1) * (opts.url ? 1 : 1);
  if (opts.url && getSettings().voiceSource === 'server') {
    const r = await playUrl(opts.url, rate);
    if (r === 'done' || r === 'stopped') return r;
  }
  return speakDevice(text, character, opts.speed, opts.slow);
}

/* ------------------------------------------------------------- phrase audio (PRAC-01) */

const memo = new Map<string, string>();
const key = (text: string, voice: string, speed: number) => `pausa.audio.${voice}.${speed}.${text.trim().toLowerCase()}`;

/** URL for a phrase, generated once by the server and remembered on the device. */
export async function phraseUrl(text: string, voice: string, speed: Speed): Promise<string | null> {
  const k = key(text, voice, speed);
  const hit = memo.get(k) ?? Storage.getItemSync(k);
  if (hit) return hit;
  try {
    const r = await api.phraseAudio({ text, voice, speed });
    memo.set(k, r.url);
    Storage.setItemSync(k, r.url);
    return r.url;
  } catch {
    return null;
  }
}

/** Plays a saved phrase slowly and clearly; falls back to the phone's voice offline. */
export async function playPhrase(text: string, opts: { characterId?: string; slow?: boolean } = {}): Promise<PlayResult> {
  const character = characterById(opts.characterId ?? 'ana');
  const s = getSettings();
  const speed: Speed = 0.85;
  if (s.voiceSource === 'server') {
    const url = await phraseUrl(text, character.voice, speed);
    if (url) {
      const r = await playUrl(url, opts.slow ? 0.8 : 1);
      if (r === 'done' || r === 'stopped') return r;
    }
  }
  return speakDevice(text, character, speed, opts.slow);
}
