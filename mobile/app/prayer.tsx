import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { confirm, prompt, showActions } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { addPrayer, deletePrayer, listPrayers, markAnswered, prayFor } from '@/src/db/repo';
import { formatDate, plural } from '@/src/lib/util';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Card, Chip, Icon, Row, Screen, Segmented, Text, TopBar, toast } from '@/src/ui';

/** DAY-08: Praying / Answered segments, inline add, "Mark answered" with a note. Local only. */
export default function Prayer() {
  const { colors } = useTheme();
  const [tab, setTab] = useState<'praying' | 'answered'>('praying');
  const [draft, setDraft] = useState('');
  const { data } = useQuery(() => listPrayers(), [], ['prayers']);
  const list = (data ?? []).filter((p) => (tab === 'praying' ? !p.answered_at : !!p.answered_at));
  const examples = ['My family’s health', 'Wisdom for a decision at work', 'A friend who is grieving'];

  return (
    <Screen padded={false}>
      <TopBar title="Prayer list" />
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        <Segmented
          options={[
            { value: 'praying', label: 'Praying' },
            { value: 'answered', label: 'Answered' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'praying' ? (
          <Row>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Add a request"
              placeholderTextColor={colors.faint}
              onSubmitEditing={async () => {
                if (!draft.trim()) return;
                await addPrayer(draft.trim());
                setDraft('');
              }}
              returnKeyType="done"
              style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]}
            />
            <Button title="Add" size="md" disabled={!draft.trim()} onPress={async () => { await addPrayer(draft.trim()); setDraft(''); }} />
          </Row>
        ) : null}
        {data && !data.length && tab === 'praying' ? (
          <View style={{ gap: space.sm }}>
            <Text muted>Keep track of what you’re praying for, and see how God answers.</Text>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {examples.map((e) => (
                <Chip key={e} label={`+ ${e}`} onPress={() => addPrayer(e)} />
              ))}
            </Row>
          </View>
        ) : null}
        {list.map((p) => (
          <Card key={p.id}>
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="heading">{p.title}</Text>
                <Text variant="caption">
                  {p.answered_at ? `Answered ${formatDate(p.answered_at)}` : p.prayed_count ? `Prayed ${plural(p.prayed_count, 'time')}` : `Added ${formatDate(p.created_at)}`}
                </Text>
                {p.answer_note ? <Text muted>{p.answer_note}</Text> : null}
              </View>
              <Pressable
                accessibilityLabel="More"
                hitSlop={10}
                onPress={() =>
                  showActions([
                    ...(p.answered_at ? [] : [{ label: 'Mark answered', icon: 'checkCircle' as const, onPress: () => prompt({ title: 'How was it answered?', message: 'Optional, but you’ll be glad you wrote it down.', multiline: true, confirmLabel: 'Mark answered', onSubmit: (v) => markAnswered(p.id, v).then(() => toast('Praise God')) }) }]),
                    { label: 'Delete', icon: 'trash', destructive: true, onPress: () => confirm({ title: 'Delete this request?', confirmLabel: 'Delete', onConfirm: () => deletePrayer(p.id) }) },
                  ], p.title)
                }>
                <Icon name="more" color={colors.faint} />
              </Pressable>
            </Row>
            {!p.answered_at ? <Button title="Pray" size="md" variant="secondary" icon="hands" onPress={() => prayFor(p.id).then(() => toast('Amen'))} /> : null}
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 11, fontSize: 16 },
});
