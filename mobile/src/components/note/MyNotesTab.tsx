import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { usePlayer } from '@/src/components/MiniPlayer';
import { showActions } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { deleteMark, listMarks, reindexNoteMeta, updateNote, type Note } from '@/src/db/repo';
import { formatClock } from '@/src/lib/util';
import { radius, space, useTheme } from '@/src/theme';
import { Row, Section, Text } from '@/src/ui';

/** NOTE-04: your own marks and typed lines, free notes and a closing reflection, autosaved. */
export function MyNotesTab({ note }: { note: Note }) {
  const { colors } = useTheme();
  const { seek, player } = usePlayer();
  const { data: marks } = useQuery(() => listMarks(note.id), [note.id]);

  return (
    <View style={{ paddingHorizontal: space.xl }}>
      <Section title="Marked during the sermon">
        {marks?.length ? (
          marks.map((m) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              onPress={() => player && seek(m.t_ms)}
              onLongPress={() => showActions([{ label: 'Delete', icon: 'trash', destructive: true, onPress: () => deleteMark(m.id) }])}
              style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
              <Row gap={space.md} style={{ alignItems: 'flex-start', paddingVertical: 6 }}>
                <Text variant="mono" color={colors.accent} style={{ width: 52 }}>
                  {formatClock(m.t_ms)}
                </Text>
                <Text style={{ flex: 1 }}>{m.text ?? (m.kind === 'moment' ? 'Marked moment' : m.kind)}</Text>
              </Row>
            </Pressable>
          ))
        ) : (
          <Text variant="caption">Nothing marked. Next time, tap Mark while recording to bookmark a moment.</Text>
        )}
      </Section>
      <AutoSaveField label="My notes" placeholder="Anything you want to keep from this sermon…" initial={note.my_notes ?? ''} onSave={async (v) => { await updateNote(note.id, { my_notes: v }); await reindexNoteMeta(note.id); }} />
      <AutoSaveField label="My reflection" placeholder="What is God saying to you through this sermon?" initial={note.reflection ?? ''} onSave={(v) => updateNote(note.id, { reflection: v })} />
    </View>
  );
}

function AutoSaveField({ label, placeholder, initial, onSave }: { label: string; placeholder: string; initial: string; onSave: (v: string) => Promise<void> }) {
  const { colors } = useTheme();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => setValue(initial), [initial]);
  const change = (v: string) => {
    setValue(v);
    setSaved(false);
    if (timer.current) clearTimeout(timer.current);
    // Debounced autosave: typing is never lost (a top complaint about Spirit Notes).
    timer.current = setTimeout(() => onSave(v).then(() => setSaved(true)), 600);
  };
  return (
    <Section title={label} action={<Text variant="caption">{saved ? 'Saved' : 'Saving…'}</Text>}>
      <TextInput value={value} onChangeText={change} placeholder={placeholder} placeholderTextColor={colors.faint} multiline style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]} />
    </Section>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 16, lineHeight: 23, minHeight: 120, textAlignVertical: 'top' },
});
