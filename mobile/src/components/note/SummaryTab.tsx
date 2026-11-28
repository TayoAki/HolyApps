import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { usePlayer } from '@/src/components/MiniPlayer';
import { prompt, showActions } from '@/src/components/Sheets';
import { VerseChip } from '@/src/components/VerseChip';
import { useQuery } from '@/src/db/client';
import { cardsForNote, getRefs, getSections, listQuiz, listWeekPlan, setSection, updateNote, type Note, type SectionKind } from '@/src/db/repo';
import { formatClock, plural } from '@/src/lib/util';
import { bucket } from '@/src/study/srs';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Card, Icon, ListRow, Row, Section, Text, toast } from '@/src/ui';

export function SummaryTab({ note, onAsk }: { note: Note; onAsk: () => void }) {
  const { colors } = useTheme();
  const { seek, player } = usePlayer();
  const { data } = useQuery(
    async () => {
      const [sections, refs, cards, quiz, plan] = await Promise.all([getSections(note.id), getRefs('note', note.id), cardsForNote(note.id), listQuiz(note.id), listWeekPlan(note.id)]);
      return { sections, refs, cards, quiz, plan };
    },
    [note.id],
    ['notes', 'cards'],
  );
  if (!data) return null;
  const { sections, refs, cards, quiz, plan } = data;
  const due = cards.filter((c) => c.due_at <= Date.now()).length;
  const mastered = cards.filter((c) => bucket({ reps: c.reps, intervalDays: c.interval_days }) === 'mastered').length;

  const sectionMenu = (kind: SectionKind, label: string, current: string) =>
    showActions(
      [
        { label: 'Edit', icon: 'pencil', onPress: () => prompt({ title: `Edit ${label.toLowerCase()}`, initial: current, multiline: true, onSubmit: (v) => saveEdit(kind, v) }) },
        { label: 'Copy', icon: 'doc', onPress: () => Clipboard.setStringAsync(current).then(() => toast('Copied')) },
        { label: 'Report a problem', icon: 'info', onPress: () => router.push({ pathname: '/settings/report', params: { noteId: note.id, section: kind } }) },
      ],
      label,
    );

  const saveEdit = async (kind: SectionKind, text: string) => {
    if (kind === 'prayer') return setSection(note.id, 'prayer', text);
    const lines = text.split('\n').map((l) => l.replace(/^[-•\d.)\s]+/, '').trim()).filter(Boolean);
    if (kind === 'key_points') return setSection(note.id, 'key_points', lines.map((t, i) => ({ text: t, startMs: sections.keyPoints[i]?.startMs })));
    return setSection(note.id, kind, lines);
  };

  return (
    <View style={{ paddingHorizontal: space.xl, gap: space.xs }}>
      {note.big_idea ? (
        <Card tone="accent" style={{ marginTop: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="label" color={colors.accent}>
              Big idea
            </Text>
            <Pressable accessibilityLabel="Edit big idea" onPress={() => prompt({ title: 'Edit big idea', initial: note.big_idea ?? '', multiline: true, onSubmit: (v) => updateNote(note.id, { big_idea: v }) })}>
              <Icon name="pencil" size={15} color={colors.accent} />
            </Pressable>
          </Row>
          <Text variant="scripture" style={{ fontSize: 19, lineHeight: 28 }}>
            {note.big_idea}
          </Text>
        </Card>
      ) : null}

      {sections.keyPoints.length ? (
        <Section title="Key points" action={<SectionMore onPress={() => sectionMenu('key_points', 'Key points', sections.keyPoints.map((k) => `• ${k.text}`).join('\n'))} />}>
          {sections.keyPoints.map((k, i) => (
            <Row key={i} gap={space.md} style={{ alignItems: 'flex-start' }}>
              <Text variant="title" color={colors.accent} style={{ width: 22, fontSize: 18 }}>
                {i + 1}
              </Text>
              <View style={{ flex: 1, gap: 4 }}>
                <Text>{k.text}</Text>
                {k.startMs != null && player ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Play from ${formatClock(k.startMs)}`} onPress={() => seek(k.startMs!)} style={styles.time}>
                    <Icon name="play" size={10} color={colors.accent} />
                    <Text variant="caption" color={colors.accent}>
                      {formatClock(k.startMs)}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </Row>
          ))}
        </Section>
      ) : null}

      {refs.length ? (
        <Section title={`Scripture · ${refs.length}`}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {refs.map((r) => (
              <VerseChip key={r.id} refValue={r} refId={r.id} />
            ))}
          </Row>
          <Text variant="caption">Verse text comes from the King James Version in the app. Tap a verse to read it, fix it, or add it to your cards.</Text>
        </Section>
      ) : null}

      {sections.application.length ? (
        <Section title="Live it out" action={<SectionMore onPress={() => sectionMenu('application', 'Live it out', sections.application.map((a) => `• ${a}`).join('\n'))} />}>
          {sections.application.map((a, i) => (
            <Row key={i} gap={space.md} style={{ alignItems: 'flex-start' }}>
              <Icon name="check" size={16} color={colors.accent} />
              <Text style={{ flex: 1 }}>{a}</Text>
            </Row>
          ))}
        </Section>
      ) : null}

      {sections.questions.length ? (
        <Section title="Reflect" action={<SectionMore onPress={() => sectionMenu('questions', 'Reflection questions', sections.questions.join('\n'))} />}>
          {sections.questions.map((q, i) => (
            <ReflectQuestion key={i} q={q} value={sections.answers[q] ?? ''} onSave={(v) => setSection(note.id, 'answers', { ...sections.answers, [q]: v })} />
          ))}
        </Section>
      ) : null}

      {sections.prayer ? (
        <Section title="Prayer" action={<SectionMore onPress={() => sectionMenu('prayer', 'Prayer', sections.prayer)} />}>
          <Text variant="scripture" style={{ fontSize: 17, lineHeight: 27 }}>
            {sections.prayer}
          </Text>
        </Section>
      ) : null}

      <Section title="Remember it">
        {cards.length ? (
          <ListRow icon="cards" title={`Review ${plural(cards.length, 'card')}`} subtitle={due ? `${due} due now · ${mastered} mastered` : `${mastered} mastered`} onPress={() => router.push({ pathname: '/note/[id]/cards', params: { id: note.id } })} />
        ) : null}
        {quiz.length ? <ListRow icon="question" title="Take the quiz" subtitle={plural(quiz.length, 'question')} onPress={() => router.push({ pathname: '/note/[id]/quiz', params: { id: note.id } })} /> : null}
        {plan.length ? (
          <ListRow
            icon="calendar"
            title="Sermon week plan"
            subtitle={`${plan.filter((p) => p.completed_at).length} of ${plan.length} days done`}
            right={<Badge label="6 days" tone="muted" />}
            onPress={() => router.push({ pathname: '/note/[id]/week', params: { id: note.id } })}
          />
        ) : null}
        {refs[0] ? (
          <ListRow
            icon="bookmark"
            title="Memorise the key verse"
            subtitle="Fill in the blanks until you know it"
            onPress={() => router.push({ pathname: '/memorize', params: { book: String(refs[0].book), chapter: String(refs[0].chapter), vs: String(refs[0].verseStart), ve: String(refs[0].verseEnd) } })}
          />
        ) : null}
      </Section>

      <Pressable accessibilityRole="button" onPress={onAsk} style={[styles.ask, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Icon name="sparkles" size={16} color={colors.accent} />
        <Text muted style={{ flex: 1 }}>
          Ask about this sermon…
        </Text>
      </Pressable>
    </View>
  );
}

function SectionMore({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Section options" hitSlop={10} onPress={onPress}>
      <Icon name="more" size={18} color={colors.faint} />
    </Pressable>
  );
}

function ReflectQuestion({ q, value, onSave }: { q: string; value: string; onSave: (v: string) => void }) {
  const { colors } = useTheme();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <View style={{ gap: 6, marginBottom: space.sm }}>
      <Text variant="bodyStrong">{q}</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        onBlur={() => text !== value && onSave(text)}
        placeholder="Your answer (saved on this phone)"
        placeholderTextColor={colors.faint}
        multiline
        style={[styles.answer, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  time: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  ask: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, marginTop: space.xxl },
  answer: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 15, minHeight: 60, textAlignVertical: 'top' },
});
