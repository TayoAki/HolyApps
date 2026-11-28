import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { passageText } from '@/src/bible/db';
import { formatRef, type ScriptureRef } from '@/src/bible/reference';
import { markMemorized } from '@/src/db/repo';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, IconButton, ProgressBar, Row, Text } from '@/src/ui';

/** REV-02: read, then rounds that blank more words each time, ending with first letters only. */
const ROUNDS = [0.25, 0.5, 0.8, 1] as const;

function seeded(n: number) {
  let x = n;
  return () => ((x = (x * 9301 + 49297) % 233280) / 233280);
}

export default function Memorize() {
  const p = useLocalSearchParams<{ book: string; chapter: string; vs: string; ve: string }>();
  const { colors } = useTheme();
  const ref: ScriptureRef = { book: Number(p.book), chapter: Number(p.chapter), verseStart: Number(p.vs), verseEnd: Math.min(Number(p.ve), Number(p.vs) + 2) };
  const [text, setText] = useState('');
  const [round, setRound] = useState(-1); // -1 = read
  const [filled, setFilled] = useState<Record<number, string>>({});
  const [wrong, setWrong] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    passageText(ref).then(setText);
  }, [p.book, p.chapter, p.vs]); // eslint-disable-line react-hooks/exhaustive-deps

  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const blanks = useMemo(() => {
    if (round < 0) return [] as number[];
    const rand = seeded(round + 7);
    const candidates = words.map((w, i) => ({ i, w })).filter((x) => x.w.replace(/\W/g, '').length > 2);
    const n = Math.max(1, Math.round(candidates.length * ROUNDS[round]));
    return candidates.sort(() => rand() - 0.5).slice(0, n).map((x) => x.i).sort((a, b) => a - b);
  }, [round, words]);
  const nextBlank = blanks.find((i) => !(i in filled));
  const bank = useMemo(() => {
    const rand = seeded(round + 3);
    return blanks.filter((i) => !(i in filled)).map((i) => words[i]).sort(() => rand() - 0.5);
  }, [blanks, filled, words, round]);
  const firstLetters = round === ROUNDS.length - 1;

  const pick = (w: string) => {
    if (nextBlank === undefined) return;
    if (w === words[nextBlank]) {
      setFilled({ ...filled, [nextBlank]: w });
      setWrong(null);
    } else setWrong(w);
  };

  const finishRound = async () => {
    if (round + 1 >= ROUNDS.length) {
      await markMemorized(ref);
      setDone(true);
    } else {
      setRound(round + 1);
      setFilled({});
    }
  };

  if (done) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl, justifyContent: 'center', gap: space.lg }}>
        <Icon name="checkCircle" size={44} color={colors.accent} />
        <Text variant="display">You know {formatRef(ref)}</Text>
        <Text muted>It’s in your verses. We’ll bring it back in your review so it stays.</Text>
        <Button title="Done" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md }}>
        <IconButton name="close" label="Close" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <ProgressBar value={(round + 1) / (ROUNDS.length + 1)} />
        </View>
        <View style={{ width: 40 }} />
      </Row>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        <Text variant="label">{round < 0 ? 'Read it twice, slowly' : firstLetters ? 'First letters only' : `Round ${round + 1} · fill the blanks`}</Text>
        <Text variant="title">{formatRef(ref)}</Text>
        <Text style={{ fontSize: 20, lineHeight: 34 }}>
          {words.map((w, i) => {
            const isBlank = blanks.includes(i) && !(i in filled);
            const shown = isBlank ? (firstLetters ? `${w[0]}${'_'.repeat(Math.max(1, w.length - 1))}` : '_'.repeat(Math.max(3, w.length))) : w;
            return (
              <Text key={i} style={{ fontSize: 20, lineHeight: 34, color: isBlank ? (i === nextBlank ? colors.accent : colors.faint) : colors.ink, fontWeight: i in filled ? '700' : '400' }}>
                {shown}{' '}
              </Text>
            );
          })}
        </Text>
        {round >= 0 && nextBlank !== undefined ? (
          <View style={styles.bank}>
            {bank.map((w, idx) => (
              <Pressable key={`${w}-${idx}`} accessibilityRole="button" onPress={() => pick(w)} style={[styles.tile, { backgroundColor: wrong === w ? colors.recordSoft : colors.surface, borderColor: colors.line }]}>
                <Text variant="bodyStrong">{w.replace(/[^\w'’-]/g, '')}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {round >= 0 && nextBlank !== undefined ? (
          <Text variant="caption" color={colors.accent} onPress={() => pick(words[nextBlank])}>
            Show the next word
          </Text>
        ) : null}
      </ScrollView>
      <View style={{ padding: space.xl }}>
        {round < 0 ? <Button title="Start practising" onPress={() => setRound(0)} /> : nextBlank === undefined ? <Button title={round + 1 >= ROUNDS.length ? 'Finish' : 'Next round'} onPress={finishRound} /> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bank: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { paddingHorizontal: space.md, paddingVertical: 10, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
});
