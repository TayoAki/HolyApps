import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChatPanel } from '@/src/components/ChatPanel';
import { MiniPlayer, PlayerProvider } from '@/src/components/MiniPlayer';
import { MyNotesTab } from '@/src/components/note/MyNotesTab';
import { FailedCard, NotGeneratedCard, ProcessingCard } from '@/src/components/note/Processing';
import { SummaryTab } from '@/src/components/note/SummaryTab';
import { TranscriptTab } from '@/src/components/note/TranscriptTab';
import { confirm, prompt, showActions } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { getNote, getSections, getTranscript, restoreNote, softDeleteNote, updateNote } from '@/src/db/repo';
import { handleGenerateBlock } from '@/src/lib/gates';
import { formatDate, formatDuration } from '@/src/lib/util';
import { retryNote } from '@/src/services/jobs';
import { space, useTheme } from '@/src/theme';
import { Badge, EmptyState, IconButton, Row, Segmented, Text, toast } from '@/src/ui';

type Tab = 'summary' | 'transcript' | 'mine' | 'ask';

export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [tab, setTab] = useState<Tab>('summary');
  const [askPrefill, setAskPrefill] = useState<string | undefined>();
  const { data: note, loading } = useQuery(() => getNote(id), [id], ['notes']);

  if (!note) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        {!loading ? <EmptyState icon="notes" title="Note not found" body="It may have been deleted." /> : null}
      </SafeAreaView>
    );
  }

  const meta = [note.preacher, note.church, formatDate(note.recorded_at), note.duration_ms ? formatDuration(note.duration_ms) : null].filter(Boolean).join(' · ');
  const ready = note.status === 'ready';

  const more = () =>
    showActions(
      [
        { label: 'Edit details', icon: 'pencil', onPress: () => router.push({ pathname: '/note/[id]/details', params: { id: note.id } }) },
        { label: 'Rename', icon: 'textformat', onPress: () => prompt({ title: 'Rename sermon', initial: note.title, onSubmit: (t) => updateNote(note.id, { title: t, title_edited: 1 }) }) },
        ...(ready && note.source !== 'sample'
          ? [{ label: 'Regenerate notes', icon: 'refresh' as const, onPress: () => confirm({ title: 'Regenerate notes?', message: 'Your edits, answers and studied cards are kept.', confirmLabel: 'Regenerate', destructive: false, onConfirm: async () => handleGenerateBlock(await retryNote(note.id), note.id) }) }]
          : []),
        { label: 'Report a problem', icon: 'info', onPress: () => router.push({ pathname: '/settings/report', params: { noteId: note.id } }) },
        {
          label: 'Delete',
          icon: 'trash',
          destructive: true,
          onPress: async () => {
            await softDeleteNote(note.id);
            router.back();
            toast('Moved to Recently deleted', { label: 'Undo', onPress: () => restoreNote(note.id) });
          },
        },
      ],
      note.title,
    );

  const header = (
    <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingBottom: space.md }}>
      <Pressable onPress={() => prompt({ title: 'Rename sermon', initial: note.title, onSubmit: (t) => updateNote(note.id, { title: t, title_edited: 1 }) })} accessibilityHint="Rename">
        <Text variant="title">{note.title}</Text>
      </Pressable>
      <Text variant="caption">{meta}</Text>
      {note.title_suggestion && !note.title_edited && note.title_suggestion !== note.title ? (
        <Row>
          <Text variant="caption">Suggested title: “{note.title_suggestion}”</Text>
          <Text variant="caption" color={colors.accent} onPress={() => updateNote(note.id, { title: note.title_suggestion!, title_edited: 1 })}>
            Use it
          </Text>
        </Row>
      ) : null}
      {note.source === 'sample' ? <Badge label="Sample sermon" tone="gold" /> : null}
      {note.status === 'processing' || note.status === 'uploading' ? <ProcessingCard note={note} /> : null}
      {note.status === 'saved' ? <NotGeneratedCard note={note} /> : null}
      {note.status === 'failed' ? <FailedCard note={note} /> : null}
      {note.status === 'recording' ? <Text muted>Recording in progress…</Text> : null}
    </View>
  );

  return (
    <PlayerProvider uri={note.audio_uri}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
        <Row style={{ paddingHorizontal: space.md, paddingVertical: space.xs }}>
          <IconButton name="chevronLeft" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/notes'))} />
          <View style={{ flex: 1 }} />
          <IconButton name="share" label="Share or export" onPress={() => router.push({ pathname: '/note/[id]/share', params: { id: note.id } })} />
          <IconButton name="more" label="More options" onPress={more} />
        </Row>

        {tab === 'transcript' ? null : header}

        <View style={{ paddingHorizontal: space.xl, paddingBottom: space.sm }}>
          <Segmented
            options={[
              { value: 'summary', label: 'Summary' },
              { value: 'transcript', label: 'Transcript' },
              { value: 'mine', label: 'My notes' },
              { value: 'ask', label: 'Ask' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </View>

        <View style={{ flex: 1 }}>
          {tab === 'summary' ? (
            <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
              {ready ? <SummaryTab note={note} onAsk={() => setTab('ask')} /> : <Text muted style={{ paddingHorizontal: space.xl, marginTop: space.md }}>Your summary appears here when the notes are ready.</Text>}
            </ScrollView>
          ) : tab === 'transcript' ? (
            <TranscriptTab
              note={note}
              header={header}
              onAsk={(quote) => {
                setAskPrefill(`About this part: “${quote.slice(0, 220)}” — `);
                setTab('ask');
              }}
            />
          ) : tab === 'mine' ? (
            <ScrollView contentContainerStyle={{ paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
              <MyNotesTab note={note} />
            </ScrollView>
          ) : (
            <ChatPanel
              scope="note"
              scopeId={note.id}
              title={note.title}
              prefill={askPrefill}
              scopeLabel="This sermon"
              onScopeRemoved={() => router.push('/ask')}
              suggestions={['What was the main point?', 'How can I apply this at work this week?', 'Explain the main passage in context', 'Write a prayer from this sermon']}
              buildContext={async () => {
                const [sections, segs] = await Promise.all([getSections(note.id), getTranscript(note.id)]);
                const summary = [note.big_idea, ...sections.keyPoints.map((k) => `- ${k.text}`), ...sections.application.map((a) => `Apply: ${a}`)].filter(Boolean).join('\n');
                const transcript = segs.map((s) => s.text).join(' ').slice(0, 60_000);
                return { kind: 'sermon', title: note.title, summary, transcript: transcript || note.my_notes || undefined };
              }}
            />
          )}
        </View>
        {tab !== 'ask' ? <MiniPlayer /> : null}
      </SafeAreaView>
    </PlayerProvider>
  );
}
