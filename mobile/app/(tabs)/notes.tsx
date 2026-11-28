import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NoteRow } from '@/src/components/NoteRow';
import { confirm, prompt, showActions } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import {
  createFolder,
  deleteFolder,
  listFolders,
  listNotes,
  purgeNote,
  renameFolder,
  restoreNote,
  softDeleteNote,
  updateNote,
  type Note,
} from '@/src/db/repo';
import { startRecordingFlow } from '@/src/lib/gates';
import { createSampleNote } from '@/src/services/jobs';
import { space, useTheme } from '@/src/theme';
import { Button, EmptyState, IconButton, ListRow, Row, Segmented, Text, toast } from '@/src/ui';
import { plural } from '@/src/lib/util';

type View_ = 'all' | 'folders' | 'deleted';

export default function Notes() {
  const { colors } = useTheme();
  const [view, setView] = useState<View_>('all');
  const [folderId, setFolderId] = useState<string | null>(null);
  const { data } = useQuery(
    async () => ({
      notes: await listNotes({ folderId, deleted: view === 'deleted' }),
      folders: await listFolders(),
      deletedCount: (await listNotes({ deleted: true })).length,
    }),
    [folderId, view],
  );

  const sections = useMemo(() => {
    const notes = data?.notes ?? [];
    const pinned = notes.filter((n) => n.pinned && view !== 'deleted');
    const rest = notes.filter((n) => !n.pinned || view === 'deleted');
    const groups = new Map<string, Note[]>();
    for (const n of rest) {
      const key = new Date(n.recorded_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      groups.set(key, [...(groups.get(key) ?? []), n]);
    }
    return [...(pinned.length ? [{ title: 'Pinned', data: pinned }] : []), ...[...groups.entries()].map(([title, d]) => ({ title, data: d }))];
  }, [data?.notes, view]);

  const folder = data?.folders.find((f) => f.id === folderId);

  const noteActions = (n: Note) => {
    if (view === 'deleted') {
      showActions(
        [
          { label: 'Restore', icon: 'undo', onPress: () => restoreNote(n.id) },
          {
            label: 'Delete forever',
            icon: 'trash',
            destructive: true,
            onPress: () => confirm({ title: 'Delete forever?', message: 'The notes, transcript and cards will be gone. This can’t be undone.', confirmLabel: 'Delete forever', onConfirm: () => purgeNote(n.id) }),
          },
        ],
        n.title,
      );
      return;
    }
    showActions(
      [
        { label: n.pinned ? 'Unpin' : 'Pin to top', icon: 'pin', onPress: () => updateNote(n.id, { pinned: n.pinned ? 0 : 1 }) },
        {
          label: 'Move to folder',
          icon: 'folder',
          onPress: () =>
            showActions(
              [
                ...(data?.folders ?? []).map((f) => ({ label: f.name, icon: 'folder' as const, onPress: () => updateNote(n.id, { folder_id: f.id }) })),
                { label: 'New folder…', icon: 'plus', onPress: () => prompt({ title: 'New folder', placeholder: 'e.g. Romans series', onSubmit: async (name) => updateNote(n.id, { folder_id: await createFolder(name) }) }) },
                ...(n.folder_id ? [{ label: 'Remove from folder', icon: 'close' as const, onPress: () => updateNote(n.id, { folder_id: null }) }] : []),
              ],
              'Move to folder',
            ),
        },
        { label: 'Rename', icon: 'pencil', onPress: () => prompt({ title: 'Rename sermon', initial: n.title, onSubmit: (title) => updateNote(n.id, { title, title_edited: 1 }) }) },
        { label: 'Share', icon: 'share', onPress: () => router.push({ pathname: '/note/[id]/share', params: { id: n.id } }) },
        {
          label: 'Delete',
          icon: 'trash',
          destructive: true,
          onPress: async () => {
            await softDeleteNote(n.id);
            toast('Moved to Recently deleted', { label: 'Undo', onPress: () => restoreNote(n.id) });
          },
        },
      ],
      n.title,
    );
  };

  const header = (
    <View style={{ gap: space.md, paddingTop: space.md, paddingBottom: space.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="display">{view === 'deleted' ? 'Recently deleted' : (folder?.name ?? 'Notes')}</Text>
        <Row gap={4}>
          <IconButton name="search" label="Search notes" onPress={() => router.push('/search')} filled />
          <IconButton name="plus" label="Add a sermon" onPress={() => router.push('/add')} filled />
        </Row>
      </Row>
      {folderId || view === 'deleted' ? (
        <Row>
          <Button
            title="All notes"
            variant="ghost"
            size="md"
            icon="chevronLeft"
            onPress={() => {
              setFolderId(null);
              setView('all');
            }}
          />
          {folder ? (
            <Button
              title="Folder options"
              variant="ghost"
              size="md"
              onPress={() =>
                showActions([
                  { label: 'Rename folder', icon: 'pencil', onPress: () => prompt({ title: 'Rename folder', initial: folder.name, onSubmit: (v) => renameFolder(folder.id, v) }) },
                  {
                    label: 'Delete folder',
                    icon: 'trash',
                    destructive: true,
                    onPress: () => confirm({ title: 'Delete this folder?', message: 'The sermons inside stay in All notes.', confirmLabel: 'Delete folder', onConfirm: () => deleteFolder(folder.id).then(() => setFolderId(null)) }),
                  },
                ])
              }
            />
          ) : null}
        </Row>
      ) : (
        <Segmented
          options={[
            { value: 'all', label: 'All' },
            { value: 'folders', label: 'Folders' },
          ]}
          value={view === 'folders' ? 'folders' : 'all'}
          onChange={(v) => setView(v as View_)}
        />
      )}
    </View>
  );

  if (view === 'folders' && !folderId) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.xl }}>
        {header}
        {(data?.folders ?? []).map((f) => (
          <ListRow key={f.id} icon="folder" title={f.name} subtitle={plural(f.count ?? 0, 'sermon')} onPress={() => setFolderId(f.id)} />
        ))}
        <ListRow icon="plus" title="New folder" onPress={() => prompt({ title: 'New folder', placeholder: 'e.g. Romans series', onSubmit: (name) => createFolder(name) })} />
        {data?.deletedCount ? <ListRow icon="trash" title="Recently deleted" subtitle={`${data.deletedCount} · kept for 30 days`} onPress={() => setView('deleted')} /> : null}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <SectionList
        sections={sections}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: 140, gap: space.sm }}
        ListHeaderComponent={header}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text variant="label" style={{ marginTop: space.lg, marginBottom: space.xs }}>
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <View style={{ marginBottom: space.sm }}>
            <NoteRow note={item} onLongPress={() => noteActions(item)} />
          </View>
        )}
        ListEmptyComponent={
          data ? (
            view === 'deleted' ? (
              <EmptyState icon="trash" title="Nothing here" body="Deleted sermons stay here for 30 days." />
            ) : folderId ? (
              <EmptyState icon="folder" title="This folder is empty" body="Long-press a sermon in All notes and choose Move to folder." />
            ) : (
              <EmptyState
                icon="notes"
                title="Your sermons will live here"
                body="Record this Sunday, paste last week's livestream, or open a sample to see what you'll get."
                actions={
                  <>
                    <Button title="Record a sermon" icon="mic" onPress={() => startRecordingFlow()} />
                    <Button title="Paste a link or import audio" variant="secondary" icon="link" onPress={() => router.push('/add')} />
                    <Button
                      title="Try a sample sermon"
                      variant="ghost"
                      onPress={async () => {
                        const id = await createSampleNote();
                        router.push({ pathname: '/note/[id]', params: { id } });
                      }}
                    />
                  </>
                }
              />
            )
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}
