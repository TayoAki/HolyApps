import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';

import { config } from '@/src/config';
import { useQuery } from '@/src/db/client';
import { getNote } from '@/src/db/repo';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, Row, Screen, Text, TopBar, toast } from '@/src/ui';

const KINDS = ['Wrong verse', 'Misrepresents the sermon', 'Theological concern', 'App problem', 'Other'];

/** NOTE-07: a visible way to flag AI mistakes. Sends an email with context (no content unless typed). */
export default function Report() {
  const { colors } = useTheme();
  const { noteId, section } = useLocalSearchParams<{ noteId?: string; section?: string }>();
  const { data: note } = useQuery(async () => (noteId ? getNote(noteId) : null), [noteId]);
  const [kind, setKind] = useState<string | null>(null);
  const [text, setText] = useState('');
  const send = async () => {
    const body = `${kind}\n\n${text}\n\n—\nSermon: ${note?.title ?? 'n/a'}${section ? ` (section: ${section})` : ''}\nVersion ${Constants.expoConfig?.version}`;
    try {
      await Linking.openURL(`mailto:${config.supportEmail}?subject=${encodeURIComponent(`Report: ${kind}`)}&body=${encodeURIComponent(body)}`);
      router.back();
    } catch {
      toast(`Email us at ${config.supportEmail}`);
    }
  };
  return (
    <Screen padded={false}>
      <TopBar title="Report a problem" close />
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        {note ? <Text muted>About “{note.title}”</Text> : null}
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {KINDS.map((k) => (
            <Chip key={k} label={k} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </Row>
        <TextInput value={text} onChangeText={setText} placeholder="What went wrong? (optional)" placeholderTextColor={colors.faint} multiline style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]} />
        <Text variant="caption">This opens an email to our team. Nothing from your notes is included unless you type it here.</Text>
        <Button title="Send report" disabled={!kind} onPress={send} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 16, minHeight: 120, textAlignVertical: 'top' },
});
