import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useQuery } from '@/src/db/client';
import { addCard, getTranscript, listQuiz, logActivity } from '@/src/db/repo';
import { formatClock } from '@/src/lib/util';
import { radius, space, useTheme } from '@/src/theme';
import { Button, EmptyState, Icon, IconButton, ProgressBar, Row, Text, toast } from '@/src/ui';

/** REV-03: multiple choice with feedback in place and the sermon line that answers it. */
export default function Quiz() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { data } = useQuery(async () => ({ quiz: await listQuiz(id), segs: await getTranscript(id) }), [id]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const close = () => router.back();
  if (!data) return null;
  if (!data.quiz.length) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}><EmptyState icon="question" title="Not enough content for a quiz yet" body="Quizzes are made from sermon notes." actions={<Button title="Close" onPress={close} />} /></SafeAreaView>;

  const q = data.quiz[i];
  const line = q?.source_ms != null ? data.segs.find((s) => q.source_ms! >= s.start_ms && q.source_ms! < s.end_ms)?.text : undefined;

  if (finished) {
    const pct = Math.round((score / data.quiz.length) * 100);
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl, justifyContent: 'center', gap: space.lg }}>
        <View style={[styles.ring, { borderColor: pct >= 60 ? colors.accent : colors.gold }]}>
          <Text variant="display">{pct}%</Text>
        </View>
        <Text variant="title" center>
          {score} of {data.quiz.length} correct
        </Text>
        <Text muted center>
          Questions you missed were added to your review cards.
        </Text>
        <Button title="Done" onPress={close} />
      </SafeAreaView>
    );
  }

  const answer = async (idx: number | -1) => {
    if (picked !== null) return;
    setPicked(idx);
    if (idx === q.answer_index) setScore((s) => s + 1);
    else await addCard({ noteId: id, type: 'point', front: q.question, back: `${q.choices[q.answer_index]}. ${q.explanation}`, sourceMs: q.source_ms });
  };

  const next = async () => {
    if (i + 1 >= data.quiz.length) {
      setFinished(true);
      await logActivity('quiz');
      return;
    }
    setI(i + 1);
    setPicked(null);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, paddingTop: space.sm }}>
        <IconButton name="close" label="Close" onPress={close} />
        <View style={{ flex: 1 }}>
          <ProgressBar value={i / data.quiz.length} />
        </View>
        <Text variant="caption" style={{ width: 48, textAlign: 'center' }}>
          {i + 1}/{data.quiz.length}
        </Text>
      </Row>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        <Text variant="title">{q.question}</Text>
        {q.choices.map((c, idx) => {
          const state = picked === null ? 'idle' : idx === q.answer_index ? 'right' : idx === picked ? 'wrong' : 'idle';
          return (
            <Pressable
              key={c}
              accessibilityRole="button"
              disabled={picked !== null}
              onPress={() => answer(idx)}
              style={[styles.choice, { borderColor: state === 'right' ? colors.accent : state === 'wrong' ? colors.record : colors.line, backgroundColor: state === 'right' ? colors.accentSoft : state === 'wrong' ? colors.recordSoft : colors.surface }]}>
              <Text style={{ flex: 1 }}>{c}</Text>
              {state === 'right' ? <Icon name="checkCircle" color={colors.accent} /> : state === 'wrong' ? <Icon name="close" color={colors.record} /> : null}
            </Pressable>
          );
        })}
        {picked === null ? <Button title="I don’t know" variant="ghost" onPress={() => answer(-1)} /> : null}
        {picked !== null ? (
          <View style={[styles.feedback, { backgroundColor: colors.surface2 }]}>
            <Text variant="bodyStrong">{picked === q.answer_index ? 'That’s right.' : `Answer: ${q.choices[q.answer_index]}`}</Text>
            <Text muted>{q.explanation}</Text>
            {line ? (
              <View style={{ gap: 4, marginTop: space.xs }}>
                <Text variant="label">From the sermon · {formatClock(q.source_ms!)}</Text>
                <Text>“{line}”</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      {picked !== null ? (
        <View style={{ padding: space.xl }}>
          <Button title={i + 1 >= data.quiz.length ? 'See results' : 'Next question'} onPress={next} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1.5 },
  feedback: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  ring: { width: 150, height: 150, borderRadius: 75, borderWidth: 10, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
