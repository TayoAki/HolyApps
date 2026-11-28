import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { passageText } from '@/src/bible/db';
import { formatRef } from '@/src/bible/reference';
import { useQuery } from '@/src/db/client';
import { completeWeekDay, getNote, listWeekPlan, type WeekDay } from '@/src/db/repo';
import { addDays, formatDate } from '@/src/lib/util';
import { fonts, radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Card, Icon, Row, Text, TopBar } from '@/src/ui';

const KIND_LABEL = { verse: 'Key verse', point: 'Key point', deeper: 'Go deeper', apply: 'Live it out', pray: 'Pray it', recap: 'Recap' } as const;

/** REV-05: six short days built from the user's own sermon. Missed days roll forward. */
export default function SermonWeek() {
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  const { colors } = useTheme();
  const { data } = useQuery(async () => ({ note: await getNote(id), plan: await listWeekPlan(id) }), [id], ['notes', 'today']);
  const [open, setOpen] = useState<number | null>(day ? Number(day) : null);
  if (!data?.note) return null;
  const { note, plan } = data;
  const start = new Date(note.recorded_at);
  const current = plan.find((d) => d.day === open);

  if (current) return <DayView note={note} d={current} date={addDays(start, current.day)} onBack={() => setOpen(null)} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar title="Sermon week" />
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        <Text variant="title">{note.title}</Text>
        <Text muted>Six short steps from Sunday’s sermon, one a day. Each takes about three minutes.</Text>
        {plan.map((d) => (
          <Card key={d.day} onPress={() => setOpen(d.day)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="label">
                {formatDate(addDays(start, d.day).getTime(), { weekday: 'long' })} · {KIND_LABEL[d.kind]}
              </Text>
              {d.completed_at ? <Icon name="checkCircle" size={18} color={colors.accent} /> : null}
            </Row>
            <Text variant="heading">{d.title}</Text>
            <Text muted numberOfLines={2}>
              {d.body}
            </Text>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function DayView({ note, d, date, onBack }: { note: { id: string; title: string }; d: WeekDay; date: Date; onBack: () => void }) {
  const { colors } = useTheme();
  const [verse, setVerse] = useState('');
  const [answer, setAnswer] = useState(d.answer ?? '');
  useEffect(() => {
    if (d.ref) passageText(d.ref).then(setVerse);
  }, [d.ref]);
  const action =
    d.kind === 'verse'
      ? { title: 'Review cards', onPress: () => router.push({ pathname: '/note/[id]/cards', params: { id: note.id } }) }
      : d.kind === 'recap'
        ? { title: 'Take the quiz', onPress: () => router.push({ pathname: '/note/[id]/quiz', params: { id: note.id } }) }
        : d.kind === 'deeper' && d.ref
          ? { title: 'Read the chapter', onPress: () => router.push({ pathname: '/bible', params: { book: String(d.ref!.book), chapter: String(d.ref!.chapter), verse: String(d.ref!.verseStart) } }) }
          : null;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar title={formatDate(date.getTime(), { weekday: 'long' })} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        <Badge label={`Day ${d.day} of 6 · ${KIND_LABEL[d.kind]}`} tone="accent" />
        <Text variant="display">{d.title}</Text>
        <Text style={{ fontSize: 17, lineHeight: 26 }}>{d.body}</Text>
        {d.ref ? (
          <View style={[styles.verse, { backgroundColor: colors.goldSoft }]}>
            <Text variant="label" color={colors.gold}>
              {formatRef(d.ref)} · KJV
            </Text>
            <Text style={{ fontFamily: fonts.scripture, fontSize: 18, lineHeight: 29 }}>{verse}</Text>
          </View>
        ) : null}
        {d.question ? (
          <View style={{ gap: space.sm }}>
            <Text variant="bodyStrong">{d.question}</Text>
            <TextInput value={answer} onChangeText={setAnswer} placeholder="Write a sentence or two" placeholderTextColor={colors.faint} multiline style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]} />
          </View>
        ) : null}
        {action ? <Button title={action.title} variant="secondary" onPress={action.onPress} /> : null}
        <Text variant="caption">From “{note.title}”</Text>
      </ScrollView>
      <View style={{ padding: space.xl }}>
        {d.completed_at ? (
          <Button title="Done for today" variant="secondary" onPress={onBack} />
        ) : (
          <Button
            title="Amen · mark done"
            onPress={async () => {
              await completeWeekDay(note.id, d.day, answer || null);
              onBack();
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  verse: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 16, minHeight: 90, textAlignVertical: 'top' },
});
