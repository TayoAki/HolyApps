import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { passageText } from '@/src/bible/db';
import { findReferences, formatRef } from '@/src/bible/reference';
import { confirm, showActions } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { listMarks } from '@/src/db/repo';
import { handleGenerateBlock } from '@/src/lib/gates';
import { formatClock } from '@/src/lib/util';
import { generateNotes } from '@/src/services/jobs';
import { recorder, useRecording } from '@/src/services/recorder';
import { useSettings } from '@/src/store/settings';
import { palettes, radius, space } from '@/src/theme';
import { Button, Icon, IconButton, Row, Text, toast } from '@/src/ui';

const c = palettes.dark; // dark by default: a dim sanctuary, less light for neighbours

const TAGS: { kind: string; label: string }[] = [
  { kind: 'point', label: 'Key point' },
  { kind: 'verse', label: 'Scripture' },
  { kind: 'quote', label: 'Quote' },
  { kind: 'apply', label: 'Application' },
  { kind: 'prayer', label: 'Prayer' },
];

export default function Record() {
  const { autostart } = useLocalSearchParams<{ autostart?: string }>();
  const { status, noteId, elapsedMs, level, quietSince, interrupted, lastMark } = useRecording();
  const [draft, setDraft] = useState('');
  const [starting, setStarting] = useState(false);
  const started = useRef(false);
  const listRef = useRef<FlatList>(null);

  const start = async () => {
    setStarting(true);
    const r = await recorder.start();
    setStarting(false);
    if (!r.ok) {
      if (r.reason === 'permission') router.replace({ pathname: '/mic-permission', params: { denied: '1' } });
      else toast(r.message);
    }
  };

  useEffect(() => {
    if (autostart === '1' && !started.current && useRecording.getState().status === 'idle') {
      started.current = true;
      start();
    }
  }, [autostart]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: marks } = useQuery(async () => (noteId ? listMarks(noteId) : []), [noteId]);
  const detected = useMemo(() => findReferences(draft).at(-1), [draft]);

  const stampLine = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    await recorder.mark('note', text);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const insertVerse = async () => {
    if (!detected) return;
    const text = await passageText(detected.ref);
    setDraft('');
    await recorder.mark('verse', `${formatRef(detected.ref)} — ${text}`);
  };

  const stop = () =>
    confirm({
      title: 'End recording?',
      message: `You’ve recorded ${formatClock(elapsedMs)}.`,
      confirmLabel: 'End and save',
      destructive: false,
      onConfirm: async () => {
        const id = await recorder.stop();
        if (!id) return;
        router.replace({ pathname: '/note/[id]', params: { id } });
        const s = useSettings.getState();
        if (elapsedMs < 30_000) {
          toast('That was a short recording. Keep it or delete it from the note.');
          return;
        }
        if (s.aiConsent && !s.askBeforeSendingAudio) {
          handleGenerateBlock(await generateNotes(id), id);
        } else if (!s.aiConsent) {
          router.push({ pathname: '/consent', params: { noteId: id } });
        }
        toast('Saved. Add the speaker and series?', { label: 'Add details', onPress: () => router.push({ pathname: '/note/[id]/details', params: { id } }) });
      },
    });

  const quiet = quietSince && Date.now() - quietSince > 60_000;
  const meterBars = Array.from({ length: 24 }, (_, i) => {
    const norm = Math.max(0, Math.min(1, (level + 60) / 60));
    const h = 4 + norm * 28 * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + elapsedMs / 300)));
    return h;
  });

  if (status === 'idle' && !starting) {
    return (
      <SafeAreaView style={[styles.root, { justifyContent: 'center', padding: space.xl }]}>
        <IconButton name="close" label="Close" color={c.ink} onPress={() => router.back()} style={{ position: 'absolute', top: 60, left: space.md }} />
        <View style={{ gap: space.lg, alignItems: 'center' }}>
          <Text variant="display" color={c.ink} center>
            Ready when the message starts
          </Text>
          <Text color={c.muted} center>
            Keep your phone face up. Kept keeps recording with the screen locked.
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Start recording" onPress={start} style={[styles.bigRecord, { backgroundColor: c.record }]}>
            <Icon name="mic" size={34} color="#fff" />
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Row style={{ paddingHorizontal: space.md, paddingVertical: space.sm }}>
          <IconButton name="chevronDown" label="Minimise. Recording continues" color={c.ink} onPress={() => router.back()} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text variant="caption" color={c.muted}>
              Keeps recording with your phone locked
            </Text>
          </View>
          <View style={{ width: 40 }} />
        </Row>

        {interrupted ? (
          <Banner icon="pause" text="Recording paused by a call or another app. What you have so far is safe." action="Resume" onPress={() => recorder.resume()} />
        ) : quiet && status === 'recording' ? (
          <Banner icon="speaker" text="We can barely hear the speaker. Move closer if you can." />
        ) : null}

        <FlatList
          ref={listRef}
          data={marks ?? []}
          keyExtractor={(m) => m.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: space.xl, gap: space.md }}
          ListEmptyComponent={
            <View style={{ gap: space.sm, paddingTop: space.xl }}>
              <Text variant="title" color={c.ink}>
                Your notes
              </Text>
              <Text color={c.muted}>
                Type anything you want to remember. Each line gets a timestamp. Tap Mark to bookmark a moment without typing.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
              <Text variant="mono" color={c.accent} style={{ width: 52 }}>
                {formatClock(item.t_ms)}
              </Text>
              <View style={{ flex: 1, gap: 2 }}>
                {item.kind !== 'note' ? (
                  <Text variant="label" color={c.gold}>
                    {TAGS.find((t) => t.kind === item.kind)?.label ?? 'Moment'}
                  </Text>
                ) : null}
                <Text color={c.ink}>{item.text ?? 'Marked moment'}</Text>
              </View>
            </Row>
          )}
        />

        {detected ? (
          <Pressable accessibilityRole="button" onPress={insertVerse} style={[styles.versePrompt, { backgroundColor: c.goldSoft }]}>
            <Icon name="book" size={16} color={c.gold} />
            <Text color={c.gold} style={{ fontWeight: '600' }}>
              Insert {formatRef(detected.ref)} (KJV)
            </Text>
          </Pressable>
        ) : null}

        <View style={[styles.inputRow, { borderColor: c.line }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Type a note… (return to stamp it)"
            placeholderTextColor={c.faint}
            onSubmitEditing={stampLine}
            returnKeyType="done"
            blurOnSubmit={false}
            style={{ flex: 1, color: c.ink, fontSize: 16, paddingVertical: 10 }}
          />
        </View>

        <View style={[styles.bar, { backgroundColor: c.surface }]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Text variant="mono" color={c.ink} style={{ fontSize: 28, lineHeight: 34, fontWeight: '600' }} accessibilityLabel={`Elapsed ${formatClock(elapsedMs)}`}>
                {formatClock(elapsedMs)}
              </Text>
              <Text variant="caption" color={status === 'paused' ? c.gold : c.record}>
                {status === 'paused' ? 'Paused' : starting || status === 'starting' ? 'Starting…' : '● Recording'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 2, height: 36, alignItems: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {meterBars.map((h, i) => (
                <View key={i} style={{ width: 3, height: status === 'recording' ? h : 4, borderRadius: 2, backgroundColor: c.accent }} />
              ))}
            </View>
          </Row>
          {lastMark && Date.now() - lastMark.at < 2500 ? (
            <Text variant="caption" color={c.accent} center>
              Marked {formatClock(lastMark.tMs)}
            </Text>
          ) : null}
          <Row gap={space.md}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={status === 'paused' ? 'Resume recording' : 'Pause recording'}
              onPress={() => (status === 'paused' ? recorder.resume() : recorder.pause())}
              style={[styles.round, { backgroundColor: c.surface2 }]}>
              <Icon name={status === 'paused' ? 'play' : 'pause'} size={22} color={c.ink} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mark this moment"
              accessibilityHint="Long press to choose a tag"
              disabled={status !== 'recording'}
              onPress={() => recorder.mark()}
              onLongPress={() => showActions(TAGS.map((t) => ({ label: t.label, onPress: () => recorder.mark(t.kind) })), 'Mark as…')}
              style={({ pressed }) => [styles.mark, { backgroundColor: c.accent, opacity: status !== 'recording' ? 0.4 : pressed ? 0.85 : 1 }]}>
              <Icon name="bookmark" size={20} color={c.onAccent} />
              <Text variant="bodyStrong" color={c.onAccent}>
                Mark
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Stop recording" onPress={stop} style={[styles.round, { backgroundColor: c.record }]}>
              <Icon name="stop" size={20} color="#fff" />
            </Pressable>
          </Row>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Banner({ icon, text, action, onPress }: { icon: 'pause' | 'speaker'; text: string; action?: string; onPress?: () => void }) {
  return (
    <Row gap={space.md} style={{ marginHorizontal: space.lg, padding: space.md, borderRadius: radius.md, backgroundColor: c.goldSoft }}>
      <Icon name={icon} size={18} color={c.gold} />
      <Text color={c.ink} style={{ flex: 1 }}>
        {text}
      </Text>
      {action ? <Button title={action} size="md" onPress={onPress} /> : null}
    </Row>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  bigRecord: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginTop: space.xl },
  versePrompt: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', marginHorizontal: space.lg, marginBottom: space.sm, paddingHorizontal: space.md, paddingVertical: 8, borderRadius: radius.pill },
  inputRow: { marginHorizontal: space.lg, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.xs },
  bar: { marginHorizontal: space.md, marginBottom: space.sm, borderRadius: radius.xl, padding: space.lg, gap: space.md },
  round: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  mark: { flex: 1, height: 56, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
