import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import type { UploadSource } from '@/src/api/upload';
import { readMidi, readMusicXML, readMxl, suggestMelodyTrack, suggestPart } from '@/src/arranger';
import { analyseAudio } from '@/src/audio/decode';
import { useDraft } from '@/src/store/draft';
import { toast } from '@/src/ui';

/** File pickers for ADD-02 (audio/video) and ADD-04 (MIDI, MusicXML). */
const MAX_BYTES = 100 * 1024 * 1024;

async function readBytes(a: DocumentPicker.DocumentPickerAsset): Promise<Uint8Array> {
  const web = (a as { file?: Blob }).file;
  if (web && Platform.OS === 'web') return new Uint8Array(await web.arrayBuffer());
  return new File(a.uri).bytes();
}

const sourceOf = (a: DocumentPicker.DocumentPickerAsset): UploadSource => ({
  uri: a.uri,
  name: a.name,
  mimeType: a.mimeType ?? 'application/octet-stream',
  ...(Platform.OS === 'web' && (a as { file?: Blob }).file ? { blob: (a as { file?: Blob }).file } : {}),
});

/** Picks an audio or video file (ADD-02) and opens "Pick the part" (ADD-05). */
export async function pickAudioFile(): Promise<boolean> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['audio/*', 'video/*'], copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets?.[0]) return false;
  const a = r.assets[0];
  if (a.size && a.size > MAX_BYTES) {
    toast('This video is too big. Trim it in Photos, or play it and use Listen.');
    return false;
  }
  const source = sourceOf(a);
  const summary = await analyseAudio(source);
  if (!summary && /audio\/(mp4|x-m4p)|\.m4p$/i.test(`${a.mimeType} ${a.name}`)) {
    toast('Songs from music apps are protected. Use a file you own, or play it on a speaker and use Listen.');
    return false;
  }
  useDraft.getState().set({ kind: 'audio', source, fileName: a.name, durationSec: summary?.durationSec ?? null, summary });
  router.push('/add/part');
  return true;
}

/** ADD-04: MIDI or MusicXML, read on the device. Several tracks or parts → the track picker. */
export async function pickScoreFile(): Promise<boolean> {
  const r = await DocumentPicker.getDocumentAsync({
    type: Platform.OS === 'web' ? ['.mid', '.midi', '.musicxml', '.mxl', '.xml', 'audio/midi', 'application/xml'] : ['audio/midi', 'audio/x-midi', 'application/xml', 'text/xml', 'application/vnd.recordare.musicxml+xml', 'application/vnd.recordare.musicxml', '*/*'],
    copyToCacheDirectory: true,
  });
  if (r.canceled || !r.assets?.[0]) return false;
  const a = r.assets[0];
  try {
    const bytes = await readBytes(a);
    const source = sourceOf(a);
    const isMidi = bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64;
    if (isMidi) {
      const midi = readMidi(bytes);
      const usable = midi.tracks.filter((t) => !t.isDrum && t.noteCount > 0);
      useDraft.getState().set({ kind: 'midi', source, fileName: a.name, durationSec: midi.durationSec, summary: null, midi, track: suggestMelodyTrack(midi), title: midi.title });
      router.push(usable.length > 1 ? '/add/tracks' : '/add/part');
      return true;
    }
    const zipped = bytes[0] === 0x50 && bytes[1] === 0x4b;
    const xml = zipped ? await readMxl(bytes) : new TextDecoder().decode(bytes);
    const score = readMusicXML(xml);
    const parts = score.parts.filter((p) => p.notes.length);
    useDraft.getState().set({ kind: 'musicxml', source, fileName: a.name, durationSec: null, summary: null, score, track: suggestPart(score), title: score.title, artist: score.composer });
    router.push(parts.length > 1 ? '/add/tracks' : '/add/part');
    return true;
  } catch (e) {
    toast((e as Error).message?.startsWith('We couldn') ? (e as Error).message : "We couldn't read this file.");
    return false;
  }
}

