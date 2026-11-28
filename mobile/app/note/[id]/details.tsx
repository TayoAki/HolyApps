import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useQuery } from '@/src/db/client';
import { distinctValues, getNote, reindexNoteMeta, updateNote } from '@/src/db/repo';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, Row, Text } from '@/src/ui';

/** CAP-04 details sheet: optional, remembered, never blocks saving. */
export default function Details() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const set = useSettings((s) => s.set);
  const { data } = useQuery(async () => ({ note: await getNote(id), preachers: await distinctValues('preacher'), series: await distinctValues('series'), churches: await distinctValues('church') }), [id]);
  const [title, setTitle] = useState('');
  const [preacher, setPreacher] = useState('');
  const [church, setChurch] = useState('');
  const [series, setSeries] = useState('');
  useEffect(() => {
    if (!data?.note) return;
    setTitle(data.note.title);
    setPreacher(data.note.preacher ?? '');
    setChurch(data.note.church ?? '');
    setSeries(data.note.series ?? '');
  }, [data?.note]);
  if (!data?.note) return null;
  const input = [styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }];
  const save = async () => {
    await updateNote(id, { title: title.trim() || data.note!.title, title_edited: title.trim() !== data.note!.title ? 1 : data.note!.title_edited, preacher: preacher.trim() || null, church: church.trim() || null, series: series.trim() || null });
    await reindexNoteMeta(id);
    set({ lastPreacher: preacher.trim() || undefined, lastSeries: series.trim() || undefined, defaultChurch: church.trim() || undefined });
    router.back();
  };
  const Suggest = ({ values, onPick }: { values: string[]; onPick: (v: string) => void }) =>
    values.length ? (
      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        {values.slice(0, 6).map((v) => (
          <Chip key={v} label={v} onPress={() => onPick(v)} />
        ))}
      </Row>
    ) : null;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: space.xl, gap: space.md }} keyboardShouldPersistTaps="handled">
      <Text variant="title">Sermon details</Text>
      <Text variant="label">Title</Text>
      <TextInput value={title} onChangeText={setTitle} style={input} />
      <Text variant="label">Speaker</Text>
      <TextInput value={preacher} onChangeText={setPreacher} placeholder="Who preached?" placeholderTextColor={colors.faint} style={input} />
      <Suggest values={data.preachers} onPick={setPreacher} />
      <Text variant="label">Church</Text>
      <TextInput value={church} onChangeText={setChurch} placeholder="Church name" placeholderTextColor={colors.faint} style={input} />
      <Suggest values={data.churches} onPick={setChurch} />
      <Text variant="label">Series</Text>
      <TextInput value={series} onChangeText={setSeries} placeholder="e.g. Romans: Life in the Spirit" placeholderTextColor={colors.faint} style={input} />
      <Suggest values={data.series} onPick={setSeries} />
      <View style={{ height: space.sm }} />
      <Button title="Save" onPress={save} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16 },
});
