import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as StoreReview from 'expo-store-review';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getNote, gradeCard, logActivity, restoreCard, type Card } from '@/src/db/repo';
import { getSettings } from '@/src/store/settings';
import { fonts, radius, space, useTheme } from '@/src/theme';
import { Button, Icon, IconButton, ProgressBar, Row, Text } from '@/src/ui';

const TYPE_LABEL = { scripture: 'Scripture', point: 'Key point', apply: 'Live it out' } as const;

export function FlashcardSession({ cards: initial, title, onClose }: { cards: Card[]; title: string; onClose: () => void }) {
  const { colors } = useTheme();
  const [queue, setQueue] = useState(initial);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<{ card: Card; grade: 'again' | 'good' }[]>([]);
  const [done, setDone] = useState(false);
  const pan = useRef(new Animated.ValueXY()).current;
  const flip = useRef(new Animated.Value(0)).current;
  const clip = useRef<AudioPlayer | null>(null);
  const card = queue[i];

  useEffect(() => () => clip.current?.remove(), []);

  useEffect(() => {
    flip.setValue(0);
    setFlipped(false);
    pan.setValue({ x: 0, y: 0 });
  }, [i, flip, pan]);

  const doFlip = () => {
    Animated.timing(flip, { toValue: flipped ? 0 : 1, duration: 220, useNativeDriver: true }).start();
    setFlipped(!flipped);
    Haptics.selectionAsync().catch(() => {});
  };

  const grade = async (g: 'again' | 'good') => {
    if (!card) return;
    Haptics.impactAsync(g === 'good' ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Rigid).catch(() => {});
    await gradeCard(card, g);
    setResults((r) => [...r, { card, grade: g }]);
    if (i + 1 >= queue.length) finish();
    else setI(i + 1);
  };

  const undo = async () => {
    const last = results.at(-1);
    if (!last) return;
    await restoreCard(last.card);
    setResults((r) => r.slice(0, -1));
    setDone(false);
    setI(Math.max(0, i - (done ? 0 : 1)));
  };

  const finish = async () => {
    setDone(true);
    await logActivity('review');
    const s = getSettings();
    if (!s.checklist.firstReview) {
      s.set({ checklist: { ...s.checklist, firstReview: true } });
      // A success moment: the first finished deck (ACT-05). Apple rate-limits the prompt itself.
      if (s.ratingPrompts < 3 && (await StoreReview.isAvailableAsync().catch(() => false))) {
        s.set({ ratingPrompts: s.ratingPrompts + 1, lastRatingPromptAt: Date.now() });
        StoreReview.requestReview().catch(() => {});
      }
    }
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12,
        onPanResponderMove: Animated.event([null, { dx: pan.x }], { useNativeDriver: false }),
        onPanResponderRelease: (_, g) => {
          if (g.dx > 110) Animated.timing(pan, { toValue: { x: 500, y: 0 }, duration: 160, useNativeDriver: false }).start(() => grade('good'));
          else if (g.dx < -110) Animated.timing(pan, { toValue: { x: -500, y: 0 }, duration: 160, useNativeDriver: false }).start(() => grade('again'));
          else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [i, queue],
  );

  const hear = async () => {
    if (!card?.note_id || card.source_ms == null) return;
    const note = await getNote(card.note_id);
    if (!note?.audio_uri) return;
    clip.current?.remove();
    const p = createAudioPlayer({ uri: note.audio_uri });
    clip.current = p;
    await p.seekTo(Math.max(0, card.source_ms / 1000 - 2));
    p.play();
    setTimeout(() => p.pause(), 20_000);
  };

  if (done || !card) {
    const missed = results.filter((r) => r.grade === 'again');
    const got = results.length - missed.length;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl, gap: space.lg }}>
        <View style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
          <Icon name="checkCircle" size={44} color={colors.accent} />
          <Text variant="display">{missed.length ? 'Nice work.' : 'Way to go!'}</Text>
          <Row gap={space.md}>
            <View style={[styles.result, { backgroundColor: colors.accentSoft }]}>
              <Text variant="title">{got}</Text>
              <Text variant="caption">Got it</Text>
            </View>
            <View style={[styles.result, { backgroundColor: colors.goldSoft }]}>
              <Text variant="title">{missed.length}</Text>
              <Text variant="caption">Needs review</Text>
            </View>
          </Row>
          {missed.length ? (
            <View style={{ gap: space.sm }}>
              <Text variant="label">Coming back soon</Text>
              {missed.map((m) => (
                <Text key={m.card.id} muted numberOfLines={2}>
                  • {m.card.front}
                </Text>
              ))}
            </View>
          ) : (
            <Text muted>These cards come back on a spaced schedule so they stick for good.</Text>
          )}
        </View>
        {missed.length ? (
          <Button
            title="Review the missed cards"
            variant="secondary"
            onPress={() => {
              setQueue(missed.map((m) => m.card));
              setResults([]);
              setI(0);
              setDone(false);
            }}
          />
        ) : null}
        <Button title="Done" onPress={onClose} />
      </SafeAreaView>
    );
  }

  const rotate = pan.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-12deg', '0deg', '12deg'] });
  const front = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 0] });
  const back = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] });
  const goodOpacity = pan.x.interpolate({ inputRange: [0, 120], outputRange: [0, 1], extrapolate: 'clamp' });
  const againOpacity = pan.x.interpolate({ inputRange: [-120, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, paddingTop: space.sm }}>
        <IconButton name="close" label="Close" onPress={onClose} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text variant="caption" center numberOfLines={1}>
            {title} · {i + 1} / {queue.length}
          </Text>
          <ProgressBar value={i / queue.length} height={4} />
        </View>
        <IconButton name="undo" label="Undo last card" onPress={undo} color={results.length ? colors.ink : colors.faint} />
      </Row>

      <View style={{ flex: 1, padding: space.xl, justifyContent: 'center' }}>
        <Animated.View {...responder.panHandlers} style={{ transform: [{ translateX: pan.x }, { rotate }] }}>
          <Pressable accessibilityRole="button" accessibilityHint="Tap to flip the card" onPress={doFlip} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Animated.View style={[styles.stamp, styles.stampGood, { opacity: goodOpacity, borderColor: colors.accent }]}>
              <Text variant="label" color={colors.accent}>
                Got it
              </Text>
            </Animated.View>
            <Animated.View style={[styles.stamp, styles.stampAgain, { opacity: againOpacity, borderColor: colors.gold }]}>
              <Text variant="label" color={colors.gold}>
                Again
              </Text>
            </Animated.View>
            <Text variant="label" color={colors.accent}>
              {TYPE_LABEL[card.type]}
            </Text>
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <Animated.View style={{ opacity: front, position: flipped ? 'absolute' : 'relative' }}>
                <Text variant="title" center>
                  {card.front}
                </Text>
              </Animated.View>
              {flipped ? (
                <Animated.View style={{ opacity: back }}>
                  <Text center style={card.type === 'scripture' ? { fontFamily: fonts.scripture, fontSize: 19, lineHeight: 30 } : { fontSize: 18, lineHeight: 27 }}>
                    {card.back}
                  </Text>
                </Animated.View>
              ) : null}
            </View>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="caption">{flipped ? 'Swipe right if you knew it' : 'Tap to flip'}</Text>
              {card.source_ms != null && card.note_id ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Hear this moment from the sermon" onPress={hear} hitSlop={10}>
                  <Icon name="speaker" size={18} color={colors.accent} />
                </Pressable>
              ) : null}
            </Row>
          </Pressable>
        </Animated.View>
      </View>

      <Row gap={space.md} style={{ paddingHorizontal: space.xl, paddingBottom: space.md }}>
        <Button title="Review again" variant="secondary" onPress={() => grade('again')} style={{ flex: 1 }} />
        <Button title="Got it" onPress={() => grade('good')} style={{ flex: 1 }} />
      </Row>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 380, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.md, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  stamp: { position: 'absolute', top: space.xl, borderWidth: 2, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 4, zIndex: 2 },
  stampGood: { left: space.xl, transform: [{ rotate: '-10deg' }] },
  stampAgain: { right: space.xl, transform: [{ rotate: '10deg' }] },
  result: { flex: 1, borderRadius: radius.lg, padding: space.lg, gap: 2 },
});
