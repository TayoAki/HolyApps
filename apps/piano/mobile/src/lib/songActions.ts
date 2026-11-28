import { router } from 'expo-router';

import { confirm, prompt, showActions } from '@/src/components/Sheets';
import { deleteForever, restoreSong, softDelete, updateSong, type Song } from '@/src/db/songs';
import { audioSource } from '@/src/services/localAudio';
import { useDraft } from '@/src/store/draft';
import { toast } from '@/src/ui';
import { analyseAudio } from '@/src/audio/decode';

/** LIB-04: Rename, Edit artist, Arrange another part, Print & export, Delete (undo for 5 s, then Recently deleted for 30 days). */
export function songActions(song: Song) {
  const actions = [
    { label: 'Rename', icon: 'pencil' as const, onPress: () => prompt({ title: 'Rename song', initial: song.title, onSubmit: (v) => void updateSong(song.id, { title: v }) }) },
    { label: 'Edit artist', icon: 'person' as const, onPress: () => prompt({ title: 'Artist', initial: song.artist, placeholder: 'Artist', onSubmit: (v) => void updateSong(song.id, { artist: v }) }) },
  ];
  if (song.audioUri && song.source !== 'classic') {
    actions.push({
      label: 'Arrange another part',
      icon: 'scissors' as const,
      onPress: async () => {
        const src = await audioSource(song.audioUri, song.fileName ?? 'song.m4a');
        if (!src) return toast('The original file is no longer on this device.');
        const summary = await analyseAudio(src);
        useDraft.getState().set({ kind: song.source === 'recording' ? 'recording' : 'audio', source: src, fileName: song.fileName ?? src.name, durationSec: summary?.durationSec ?? null, summary, fromSongId: song.id, title: song.title, artist: song.artist });
        router.push('/add/part');
      },
    } as never);
  }
  if (song.model) actions.push({ label: 'Print & export', icon: 'printer' as const, onPress: () => router.push({ pathname: '/song/[id]/export', params: { id: song.id } }) } as never);
  actions.push({
    label: 'Delete',
    icon: 'trash' as const,
    destructive: true,
    onPress: () =>
      confirm({
        title: `Delete "${song.title}"?`,
        message: 'It stays in Recently deleted for 30 days.',
        confirmLabel: 'Delete',
        onConfirm: async () => {
          await softDelete(song.id);
          toast('Song deleted.', { label: 'Undo', onPress: () => void restoreSong(song.id) });
        },
      }),
  } as never);
  showActions(actions, song.title);
}

export async function deleteSongNow(song: Song) {
  await deleteForever(song.id);
}
