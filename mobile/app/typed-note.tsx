import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { passageText } from '@/src/bible/db';
import { findReferences, formatRef } from '@/src/bible/reference';
import { createNote } from '@/src/db/repo';
import { handleGenerateBlock } from '@/src/lib/gates';
import { formatDate } from '@/src/lib/util';
import { tidyTypedNote } from '@/src/services/jobs';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text, TopBar } from '@/src/ui';

/** CAP-11: typed notes with "John 3:16" auto-insert (Spirit Notes' most-loved feature). */
export default function TypedNote() {
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [inserted, setInserted] = useState<string[]>([]);
  const refs = useMemo(() => findReferences(body).filter((r) => !inserted.includes(r.raw)), [body, inserted]);
  const last = refs.at(-1);

  const save = async (tidy: boolean) => {
    const s = useSettings.getState();
    const id = await createNote({ source: 'typed', title: title.trim() || `Notes · ${formatDate(Date.now())}`, status: tidy ? 'processing' : 'saved', myNotes: body, church: s.defaultChurch ?? null });
    router.replace({ pathname: '/note/[id]', params: { id } });
    if (tidy) handleGenerateBlock(await tidyTypedNote(id), id);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <TopBar title="Type notes" close right={<Button title="Save" size="md" variant="ghost" disabled={!body.trim()} onPress={() => save(false)} />} />
        <View style={{ flex: 1, paddingHorizontal: space.xl, gap: space.md }}>
          <TextInput value={title} onChangeText={setTitle} placeholder="Sermon title (optional)" placeholderTextColor={colors.faint} style={{ fontSize: 22, fontWeight: '600', color: colors.ink }} />
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder={'Write as you listen…\nType a reference like John 3:16 to insert the verse.'}
            placeholderTextColor={colors.faint}
            multiline
            style={{ flex: 1, fontSize: 17, lineHeight: 25, color: colors.ink, textAlignVertical: 'top' }}
          />
        </View>
        {last ? (
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              const text = await passageText(last.ref);
              setBody((b) => `${b.slice(0, last.index + last.length)} — “${text}”${b.slice(last.index + last.length)}`);
              setInserted((x) => [...x, last.raw]);
            }}
            style={[styles.chip, { backgroundColor: colors.goldSoft }]}>
            <Icon name="book" size={15} color={colors.gold} />
            <Text color={colors.gold} style={{ fontWeight: '600' }}>
              Insert {formatRef(last.ref)} (KJV)
            </Text>
          </Pressable>
        ) : null}
        <Row style={{ padding: space.lg }}>
          <Button title="Tidy my notes with AI" icon="sparkles" variant="secondary" disabled={body.trim().length < 40} onPress={() => save(true)} style={{ flex: 1 }} />
        </Row>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', marginHorizontal: space.xl, paddingHorizontal: space.md, paddingVertical: 8, borderRadius: radius.pill },
});
