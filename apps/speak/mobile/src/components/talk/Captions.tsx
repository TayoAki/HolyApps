import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, View } from 'react-native';

import { api } from '@/src/api/client';
import type { Correction } from '@/src/api/contract';
import { nativeNameInUi } from '@/src/content/languages';
import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { playPhrase } from '@/src/talk/audio';
import type { LifelineCard, Line } from '@/src/talk/engine';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, IconButton, Row, Text } from '@/src/ui';

const wordCache = new Map<string, string>();

/**
 * TALK-06: the partner's last line in large text with replay, slow and translate. Any word can
 * be tapped for its meaning (one cheap model call, cached). "You cut me off" sits on the caption
 * for 5 seconds after the partner starts (TALK-02).
 */
export function PartnerCaption({
  line,
  captions,
  onReplay,
  showCutMeOff,
  onCutMeOff,
}: {
  line: Line | undefined;
  captions: boolean;
  onReplay: (slow: boolean) => void;
  showCutMeOff: boolean;
  onCutMeOff: () => void;
}) {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const [showNative, setShowNative] = useState(false);
  const [native, setNative] = useState<string | null>(null);
  const [word, setWord] = useState<{ w: string; meaning: string | null } | null>(null);

  useEffect(() => {
    setShowNative(false);
    setNative(line?.native || null);
    setWord(null);
  }, [line?.id, line?.native]);

  if (!line) return null;
  const target = s.uiLanguage === 'en' ? s.nativeLanguage : s.uiLanguage;

  const translateLine = async () => {
    setShowNative((v) => !v);
    if (!native && target !== 'en') {
      try {
        const r = await api.translate({ text: line.text, kind: 'line', to: target });
        setNative(r.translation);
      } catch {
        setNative('…');
      }
    }
  };

  const tapWord = async (raw: string) => {
    const w = raw.replace(/[^A-Za-z'-]/g, '');
    if (!w || target === 'en') return;
    const key = `${w.toLowerCase()}|${target}`;
    setWord({ w, meaning: wordCache.get(key) ?? null });
    if (wordCache.has(key)) return;
    try {
      const r = await api.translate({ text: w, kind: 'word', to: target, context: line.text });
      wordCache.set(key, r.translation);
      setWord((cur) => (cur?.w === w ? { w, meaning: r.translation } : cur));
    } catch {
      setWord(null);
    }
  };

  return (
    <View style={{ gap: space.sm }}>
      {captions ? (
        <Text variant="large" style={{ fontSize: 24, lineHeight: 33 }} accessibilityLiveRegion="polite">
          {line.text.split(/(\s+)/).map((part, i) =>
            /\s+/.test(part) ? (
              part
            ) : (
              <Text key={i} variant="large" style={{ fontSize: 24, lineHeight: 33 }} onPress={() => tapWord(part)} suppressHighlighting>
                {part}
              </Text>
            ),
          )}
        </Text>
      ) : (
        <Text variant="large" color={colors.faint}>
          • • •
        </Text>
      )}
      {word ? (
        <Pressable onPress={() => setWord(null)} style={[styles.word, { backgroundColor: colors.surface2 }]}>
          <Text variant="caption" color={colors.muted}>
            {t('conv.meaning')}
          </Text>
          <Text variant="bodyStrong">
            {word.w}: {word.meaning ?? '…'}
          </Text>
        </Pressable>
      ) : null}
      {showNative && native ? (
        <Text color={colors.muted} style={{ fontSize: 17, lineHeight: 24 }}>
          {native}
        </Text>
      ) : null}
      <Row gap={space.xs}>
        <IconButton name="refresh" label={t('common.play')} onPress={() => onReplay(false)} filled />
        <IconButton name="slow" label={t('drill.slow')} onPress={() => onReplay(true)} filled />
        <IconButton name="translate" label={t('conv.translation')} onPress={translateLine} filled color={showNative ? colors.accent : undefined} />
        <View style={{ flex: 1 }} />
        {showCutMeOff ? (
          <Pressable accessibilityRole="button" onPress={onCutMeOff} style={[styles.cut, { borderColor: colors.gold }]}>
            <Icon name="hand" size={14} color={colors.gold} />
            <Text variant="caption" color={colors.gold} style={{ fontWeight: '600' }}>
              {t('conv.cutMeOff')}
            </Text>
          </Pressable>
        ) : null}
      </Row>
    </View>
  );
}

/** The learner's caption: what we heard. Tap to fix a mis-hearing. */
export function LearnerCaption({ line, onPress, onCorrection, listening }: { line: Line | undefined; onPress: () => void; onCorrection: (c: Correction) => void; listening: boolean }) {
  const { colors } = useTheme();
  const t = useT();
  if (!line)
    return listening ? (
      <Text color={colors.faint} style={{ fontSize: 17 }}>
        {t('conv.you')}…
      </Text>
    ) : null;
  return (
    <View style={{ gap: space.sm }}>
      <Pressable accessibilityRole="button" accessibilityHint={t('conv.notWhatISaid')} onPress={onPress} disabled={line.pending}>
        <Text color={line.pending ? colors.faint : colors.muted} style={{ fontSize: 18, lineHeight: 25 }}>
          {t('conv.you')}: {line.text}
          {line.pending ? ' …' : ''}
        </Text>
      </Pressable>
      {line.correction ? (
        <Pressable accessibilityRole="button" onPress={() => onCorrection(line.correction!)} style={[styles.chip, { backgroundColor: colors.recordSoft }]}>
          <Text variant="caption" color={colors.muted} style={{ textDecorationLine: 'line-through' }} numberOfLines={1}>
            {line.correction.said}
          </Text>
          <Icon name="chevronRight" size={12} color={colors.muted} />
          <Text variant="caption" color={colors.success} style={{ fontWeight: '700', flexShrink: 1 }} numberOfLines={2}>
            {line.correction.better}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * TALK-03 lifeline card: the learner's own words in grey, the English large, a slow play
 * button and a Saved check; it turns green with "You said it".
 */
export function LifelineCardView({ card, characterId }: { card: LifelineCard; characterId: string }) {
  const { colors } = useTheme();
  const t = useT();
  const y = useRef(new Animated.Value(40)).current;
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    y.setValue(40);
    Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 8 }).start();
  }, [card.id, y]);
  const done = card.saidBack;
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[styles.lifeline, { backgroundColor: done ? colors.successSoft : colors.goldSoft, borderColor: done ? colors.success : colors.gold, transform: [{ translateY: y }] }]}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text color={colors.muted} style={{ fontSize: 16 }}>
          {card.nativeText}
        </Text>
        <Text variant="title" style={{ fontSize: 24, lineHeight: 30 }}>
          {card.englishText}
        </Text>
        <Row gap={6}>
          <Icon name={done ? 'checkCircle' : card.phraseSaved ? 'check' : 'circle'} size={14} color={done ? colors.success : colors.gold} />
          <Text variant="caption" color={done ? colors.success : colors.gold} style={{ fontWeight: '600' }}>
            {done ? t('conv.saidIt') : card.phraseSaved ? t('conv.saved') : ' '}
          </Text>
        </Row>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.play')}
        onPress={async () => {
          setBusy(true);
          await playPhrase(card.englishText, { characterId, slow: true }).catch(() => {});
          setBusy(false);
        }}
        style={[styles.lifePlay, { backgroundColor: colors.surface }]}>
        {busy ? <ActivityIndicator color={colors.ink} /> : <Icon name="speaker" size={22} color={colors.ink} />}
      </Pressable>
    </Animated.View>
  );
}

/** TALK-03 chip at 6 s of silence: "Stuck? Say it in Spanish". Long-press types it instead. */
export function StuckChip({ onPress, onLongPress, onHint, requested, lifeline }: { onPress: () => void; onLongPress: () => void; onHint: () => void; requested: boolean; lifeline: boolean }) {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const lang = nativeNameInUi(s.nativeLanguage, s.uiLanguage);
  return (
    <Row gap={space.sm} style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
      {lifeline ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('conv.typeInLang', { lang })}
          onPress={onPress}
          onLongPress={onLongPress}
          style={[styles.stuck, { backgroundColor: requested ? colors.gold : colors.goldSoft }]}>
          <Icon name="translate" size={16} color={requested ? colors.bg : colors.gold} />
          <Text variant="bodyStrong" color={requested ? colors.bg : colors.gold}>
            {requested ? t('conv.sayItPrompt', { lang }) : t('conv.stuck', { lang })}
          </Text>
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" onPress={onHint} style={[styles.stuck, { backgroundColor: colors.surface2 }]}>
        <Icon name="lightbulb" size={16} color={colors.ink} />
        <Text variant="bodyStrong">{lifeline ? t('conv.hint') : t('conv.stuckNoLifeline')}</Text>
      </Pressable>
    </Row>
  );
}

const styles = StyleSheet.create({
  word: { alignSelf: 'flex-start', borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 2 },
  cut: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, maxWidth: '100%' },
  lifeline: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.xl, borderWidth: 1.5, padding: space.lg },
  lifePlay: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  stuck: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, maxWidth: '100%' },
});
