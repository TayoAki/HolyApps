import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import type { FeedbackKind } from '@/src/api/contract';
import { api } from '@/src/api/client';
import { useT, type StringKey } from '@/src/i18n';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, Screen, Text, TopBar, toast } from '@/src/ui';

const KINDS: { kind: FeedbackKind; key: StringKey }[] = [
  { kind: 'cut_me_off', key: 'rep.cutMeOff' },
  { kind: 'didnt_understand', key: 'rep.didntUnderstand' },
  { kind: 'bad_correction', key: 'rep.badCorrection' },
  { kind: 'too_fast', key: 'rep.tooFast' },
  { kind: 'too_hard', key: 'rep.tooHard' },
  { kind: 'too_easy', key: 'rep.tooEasy' },
  { kind: 'other', key: 'rep.other' },
];

/** ACC-06 Report a problem: chips specific to voice AI, an optional note, the session attached. */
export default function Report() {
  const { colors } = useTheme();
  const t = useT();
  const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Screen edges={['top', 'bottom']} padded={false}>
      <TopBar title={t('rep.title')} close />
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.xl }}>
        <View style={styles.chips}>
          {KINDS.map((k) => (
            <Chip key={k.kind} label={t(k.key)} selected={kind === k.kind} onPress={() => setKind(k.kind)} />
          ))}
        </View>
        <TextInput value={note} onChangeText={setNote} placeholder={t('rep.note')} placeholderTextColor={colors.faint} multiline style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]} />
        <Button
          title={t('rep.send')}
          disabled={!kind}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            await api.feedback({ kind: kind!, ...(sessionId ? { sessionId } : {}), ...(note.trim() ? { note: note.trim() } : {}) }).catch(() => {});
            setBusy(false);
            toast(t('rep.sent'));
            router.back();
          }}
          style={{ marginTop: space.lg }}
        />
        <Text variant="caption" style={{ marginTop: space.md }}>
          {t('recap.thanks')}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  input: { minHeight: 110, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 16, textAlignVertical: 'top', marginTop: space.lg },
});
