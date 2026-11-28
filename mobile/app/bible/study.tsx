import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { StudyResponse } from '@/src/api/contract';
import { passageText, validateRef } from '@/src/bible/db';
import { formatRef, type ScriptureRef } from '@/src/bible/reference';
import { VerseChip } from '@/src/components/VerseChip';
import { getStudy, saveStudy, updateStudyReflection } from '@/src/db/repo';
import { requirePremium } from '@/src/lib/gates';
import { useSettings } from '@/src/store/settings';
import { fonts, radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, IconButton, Row, Text, toast } from '@/src/ui';

const STEPS = ['Reading the surrounding chapter', 'Finding cross-references', 'Writing your study'];

export default function Study() {
  const p = useLocalSearchParams<{ book?: string; chapter?: string; vs?: string; ve?: string; id?: string }>();
  const { colors } = useTheme();
  const translation = useSettings((s) => s.translation);
  const [ref, setRef] = useState<ScriptureRef | null>(p.book ? { book: Number(p.book), chapter: Number(p.chapter), verseStart: Number(p.vs), verseEnd: Number(p.ve) } : null);
  const [text, setText] = useState('');
  const [study, setStudy] = useState<StudyResponse | null>(null);
  const [savedId, setSavedId] = useState<string | null>(p.id ?? null);
  const [reflection, setReflection] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState<Record<string, boolean>>({ context: true });

  const generate = async (r: ScriptureRef, passage: string) => {
    if (!requirePremium('Renew to study passages with AI.')) return;
    setError(null);
    setStudy(null);
    const t = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 2200);
    try {
      const res = await api.study({ ref: r, passageText: passage, translation });
      const cross = [];
      for (const x of res.crossReferences) {
        const v = await validateRef(x.ref);
        if (v) cross.push({ ...x, ref: v });
      }
      setStudy({ ...res, crossReferences: cross });
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      clearInterval(t);
    }
  };

  useEffect(() => {
    (async () => {
      if (p.id) {
        const s = await getStudy(p.id);
        if (!s) return;
        setRef(s.ref);
        setText(await passageText(s.ref));
        setStudy(JSON.parse(s.body));
        setReflection(s.reflection ?? '');
        return;
      }
      if (!ref) return;
      const valid = (await validateRef(ref)) ?? ref;
      setRef(valid);
      const passage = await passageText(valid);
      setText(passage);
      generate(valid, passage);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ref) return null;

  const save = async () => {
    if (!study) return;
    if (savedId) {
      await updateStudyReflection(savedId, reflection);
      toast('Saved');
      return;
    }
    setSavedId(await saveStudy(ref, study.title, study, reflection));
    toast('Saved to your studies');
  };

  const section = (key: string, title: string, body: React.ReactNode) => (
    <View key={key} style={[styles.section, { borderColor: colors.line }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: !!open[key] }} onPress={() => setOpen({ ...open, [key]: !open[key] })} style={styles.sectionHead}>
        <Text variant="heading">{title}</Text>
        <Icon name="chevronDown" size={15} color={colors.faint} style={{ transform: [{ rotate: open[key] ? '180deg' : '0deg' }] }} />
      </Pressable>
      {open[key] ? <View style={{ gap: space.sm }}>{body}</View> : null}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md }}>
        <IconButton name="chevronLeft" label="Back" onPress={() => router.back()} />
        <View style={{ flex: 1 }} />
        {study ? <IconButton name="share" label="Share study" onPress={() => Share.share({ message: `${study.title} (${formatRef(ref)})\n\n${study.meaning}\n\n${study.application}` })} /> : null}
      </Row>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md, paddingBottom: 120 }}>
        <Text variant="label">
          {formatRef(ref)} · {translation}
        </Text>
        <Text variant="display">{study?.title ?? formatRef(ref)}</Text>
        <View style={[styles.passage, { backgroundColor: colors.goldSoft }]}>
          <Text style={{ fontFamily: fonts.scripture, fontSize: 17, lineHeight: 28 }}>{text}</Text>
        </View>
        <Badge label="AI-generated study · check it against Scripture" tone="muted" />
        {!study && !error ? (
          <View style={{ gap: space.md, paddingVertical: space.lg }}>
            {STEPS.map((s, i) => (
              <Row key={s} gap={space.md}>
                {i < step ? <Icon name="checkCircle" size={18} color={colors.accent} /> : i === step ? <ActivityIndicator size="small" /> : <Icon name="info" size={18} color={colors.faint} />}
                <Text color={i <= step ? colors.ink : colors.faint}>{s}…</Text>
              </Row>
            ))}
          </View>
        ) : null}
        {error ? (
          <View style={{ gap: space.sm }}>
            <Text color={colors.danger}>{error}</Text>
            <Button title="Try again" variant="secondary" onPress={() => generate(ref, text)} />
          </View>
        ) : null}
        {study ? (
          <>
            {section('context', 'Context', <Text>{study.context}</Text>)}
            {section('meaning', 'What it means', <Text>{study.meaning}</Text>)}
            {study.keyWords.length ? section('words', 'Key words', study.keyWords.map((k) => (
              <Text key={k.word}>
                <Text variant="bodyStrong">{k.word}</Text> · {k.note}
              </Text>
            ))) : null}
            {study.crossReferences.length ? section('cross', 'Cross-references', study.crossReferences.map((x) => (
              <Row key={`${x.ref.book}.${x.ref.chapter}.${x.ref.verseStart}`} style={{ alignItems: 'flex-start' }}>
                <VerseChip refValue={x.ref} short />
                <Text muted style={{ flex: 1 }}>{x.note}</Text>
              </Row>
            ))) : null}
            {section('apply', 'Apply it', <Text>{study.application}</Text>)}
            {section('reflect', 'Reflect', (
              <>
                {study.reflectionQuestions.map((q) => (
                  <Text key={q} variant="bodyStrong">
                    {q}
                  </Text>
                ))}
                <TextInput value={reflection} onChangeText={setReflection} placeholder="Your reflection" placeholderTextColor={colors.faint} multiline style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]} />
              </>
            ))}
            {section('prayer', 'Prayer', <Text style={{ fontFamily: fonts.scripture, fontSize: 17, lineHeight: 27 }}>{study.prayer}</Text>)}
            <Row gap={space.sm}>
              <Button title={savedId ? 'Save reflection' : 'Save to my studies'} icon="bookmark" onPress={save} style={{ flex: 1 }} />
              <Button title="Ask more" variant="secondary" onPress={() => router.push({ pathname: '/ask', params: { book: String(ref.book), chapter: String(ref.chapter), vs: String(ref.verseStart), ve: String(ref.verseEnd) } })} style={{ flex: 1 }} />
            </Row>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  passage: { borderRadius: radius.lg, padding: space.lg },
  section: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, gap: space.sm },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 16, minHeight: 90, textAlignVertical: 'top' },
});
