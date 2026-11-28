import * as StoreReview from 'expo-store-review';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Lifeline } from '@/src/api/contract';
import { api } from '@/src/api/client';
import { PlayButton } from '@/src/components/common';
import { useQuery } from '@/src/db/client';
import { getConversation } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { requirePro } from '@/src/lib/gates';
import { formatSpoken } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { finishRecap } from '@/src/talk/engine';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, IconButton, Row, Section, Text, toast } from '@/src/ui';

const FACES = ['😞', '😕', '😐', '🙂', '😄'];

/**
 * TALK-10 Recap: the instant part from local events (tasks, time spoken, turns, the phrases
 * from lifelines), then fixes and wins from the server, saved to SQLite. ACT-11 rating ask.
 */
export default function RecapScreen() {
  const { colors } = useTheme();
  const t = useT();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const { data: conv, loading } = useQuery((db) => getConversation(db, id), [id], ['conversations']);
  const [showTranscript, setShowTranscript] = useState(false);
  const [rated, setRated] = useState<number | null>(null);
  const [retrying, setRetrying] = useState(false);
  const onboarding = from === 'onboarding';

  if (!conv)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        {loading ? <ActivityIndicator /> : <Text muted>{t('common.error')}</Text>}
      </SafeAreaView>
    );

  const recap = conv.recap;
  const tasks = recap?.tasks ?? conv.scenario.tasks.map((x) => ({ id: x.id, label: x.label, done: conv.events.some((e) => e.type === 'task_done' && (e.payload as { taskId?: string })?.taskId === x.id) }));
  const tasksDone = tasks.filter((x) => x.done).length;
  const native = new Map(conv.scenario.tasks.map((x) => [x.id, x.labelNative]));
  const lifelinePhrases = conv.events.filter((e) => e.type === 'lifeline').map((e) => e.payload as Lifeline);
  const phrases = recap?.phrases.length ? recap.phrases : lifelinePhrases.map((l) => ({ en: l.englishText, native: l.nativeText, source: 'lifeline' as const }));
  const short = conv.learnerTurns < 2;
  const spokenSec = recap?.spokenSec ?? conv.spokenSec;

  const done = () => {
    if (onboarding) {
      useSettings.getState().set({ trialConversationUsed: true, firstConversationId: conv.id });
      router.replace('/onboarding/plan');
    } else router.replace({ pathname: '/session-complete', params: { id: conv.id } });
  };

  const tryAgain = () => {
    if (onboarding) return done();
    const params: Record<string, string> = conv.kind === 'custom' ? { kind: 'custom', customId: conv.scenario.id } : conv.kind === 'free' ? { kind: 'free', characterId: conv.scenario.characterId } : { kind: 'scenario', scenarioId: conv.scenario.id };
    if (!requirePro(conv.scenario.title)) return;
    router.replace({ pathname: '/conversation', params });
  };

  // ACT-11: ask for a rating after a good session (all tasks done, no "cut me off"), the third one.
  const rate = async (n: number) => {
    setRated(n);
    api.feedback({ sessionId: conv.sessionId ?? undefined, kind: 'rating', rating: n }).catch(() => {});
    const s = useSettings.getState();
    if (n >= 4) {
      const good = s.goodSessions + (tasksDone === tasks.length && !conv.cutMeOff ? 1 : 0);
      s.set({ goodSessions: good });
      if (good >= 3 && !s.ratingAskedAt && Platform.OS !== 'web' && (await StoreReview.isAvailableAsync().catch(() => false))) {
        s.set({ ratingAskedAt: Date.now() });
        StoreReview.requestReview().catch(() => {});
      } else toast(t('recap.thanks'));
    } else {
      router.push({ pathname: '/settings/report', params: { sessionId: conv.sessionId ?? '' } });
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.md }}>
        <View style={{ width: 40 }} />
        <Text variant="caption">{conv.scenario.title}</Text>
        <IconButton name="close" label={t('common.close')} onPress={done} />
      </Row>
      <View style={{ flex: 1 }}>
        <ScrollContent>
          <View style={{ gap: space.sm, alignItems: 'center', marginTop: space.md }}>
            <View style={[styles.badge, { backgroundColor: colors.successSoft }]}>
              <Icon name="checkCircle" size={34} color={colors.success} />
            </View>
            <Text variant="display" center>
              {tasks.length && tasksDone === 0 ? t('recap.titleStart') : t('recap.title')}
            </Text>
            {recap?.summaryNative ? (
              <Text muted center>
                {recap.summaryNative}
              </Text>
            ) : null}
          </View>

          <View style={styles.stats}>
            {tasks.length ? <Stat value={`${tasksDone}/${tasks.length}`} label={t('recap.statTasks')} /> : null}
            <Stat value={formatSpoken(spokenSec)} label={t('recap.statSpoke')} />
            <Stat value={String(conv.learnerTurns)} label={t('recap.statTurns')} />
          </View>

          {tasks.length ? (
            <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.line }]}>
              {tasks.map((x) => (
                <Row key={x.id} gap={space.md} style={{ alignItems: 'flex-start' }}>
                  <Icon name={x.done ? 'checkCircle' : 'circle'} size={20} color={x.done ? colors.success : colors.faint} />
                  <View style={{ flex: 1 }}>
                    <Text>{x.label}</Text>
                    {native.get(x.id) ? <Text variant="caption">{native.get(x.id)}</Text> : null}
                  </View>
                </Row>
              ))}
            </View>
          ) : null}

          {short ? (
            <View style={[styles.box, { backgroundColor: colors.accentSoft, borderColor: 'transparent' }]}>
              <Text>{t('recap.short')}</Text>
              <Button title={t('recap.tryAgain')} onPress={tryAgain} />
            </View>
          ) : null}

          <Section title={t('recap.phrases')}>
            {phrases.length ? (
              phrases.map((p) => (
                <View key={p.en} style={[styles.phrase, { backgroundColor: p.source === 'lifeline' ? colors.goldSoft : colors.surface, borderColor: colors.line }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">{p.en}</Text>
                    {p.native ? <Text variant="caption">{p.native}</Text> : null}
                  </View>
                  <Row gap={4}>
                    <Icon name="check" size={14} color={colors.success} />
                    <Text variant="caption" color={colors.success}>
                      {t('recap.saved')}
                    </Text>
                  </Row>
                  <PlayButton text={p.en} characterId={conv.scenario.characterId} />
                </View>
              ))
            ) : (
              <Text muted>{t('recap.noPhrases')}</Text>
            )}
          </Section>

          {conv.recapStatus === 'pending' && !short ? (
            <Row gap={space.sm} style={{ marginTop: space.lg }}>
              <ActivityIndicator size="small" />
              <Text muted>{t('recap.finishing')}</Text>
            </Row>
          ) : conv.recapStatus === 'queued' || conv.recapStatus === 'failed' ? (
            <View style={[styles.box, { backgroundColor: colors.surface2, borderColor: 'transparent', marginTop: space.lg }]}>
              <Text muted>{t('recap.queued')}</Text>
              {conv.sessionId ? (
                <Button
                  title={t('common.tryAgain')}
                  variant="secondary"
                  size="md"
                  loading={retrying}
                  onPress={async () => {
                    setRetrying(true);
                    await finishRecap(conv);
                    setRetrying(false);
                  }}
                />
              ) : null}
            </View>
          ) : null}

          {recap && recap.fixes.length && !short ? (
            <Section title={t('recap.fixes')}>
              {recap.fixes.map((f) => (
                <View key={f.said + f.better} style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                  <Text color={colors.muted} style={{ textDecorationLine: 'line-through' }}>
                    {f.said}
                  </Text>
                  <Row gap={space.sm}>
                    <Text variant="bodyStrong" color={colors.success} style={{ flex: 1 }}>
                      {f.better}
                    </Text>
                    <PlayButton text={f.better} characterId={conv.scenario.characterId} size={16} />
                  </Row>
                  <Text variant="caption">{f.whyNative}</Text>
                </View>
              ))}
            </Section>
          ) : null}

          {recap?.wins.length ? (
            <Section title={t('recap.wins')}>
              {recap.wins.map((w) => (
                <Row key={w} gap={space.md} style={{ alignItems: 'flex-start' }}>
                  <Icon name="star" size={16} color={colors.gold} />
                  <Text style={{ flex: 1 }}>{w}</Text>
                </Row>
              ))}
            </Section>
          ) : null}

          <Section title={t('recap.how')}>
            <Row style={{ justifyContent: 'space-between' }}>
              {FACES.map((f, i) => (
                <Pressable key={f} accessibilityRole="button" accessibilityLabel={`${i + 1} / 5`} onPress={() => rate(i + 1)} style={[styles.face, { backgroundColor: rated === i + 1 ? colors.accentSoft : colors.surface, borderColor: colors.line }]}>
                  <Text style={{ fontSize: 26 }}>{f}</Text>
                </Pressable>
              ))}
            </Row>
          </Section>

          {!onboarding && phrases.length ? (
            <Button
              title={t('recap.pocket')}
              icon="cards"
              variant="secondary"
              style={{ marginTop: space.lg }}
              onPress={() => requirePro(conv.scenario.title) && router.push({ pathname: '/pocket/[id]', params: { id: 'new', conversationId: conv.id } })}
            />
          ) : null}

          <Pressable accessibilityRole="button" onPress={() => setShowTranscript((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xl }}>
            <Text variant="bodyStrong">{t('recap.transcript')}</Text>
            <Icon name={showTranscript ? 'chevronUp' : 'chevronDown'} size={14} color={colors.muted} />
          </Pressable>
          {showTranscript
            ? conv.turns.map((tu) => (
                <View key={tu.i} style={{ gap: 2 }}>
                  <Text variant="label">{tu.role === 'partner' ? conv.scenario.partnerName : t('conv.you')}</Text>
                  <Text color={tu.role === 'partner' ? colors.ink : colors.muted}>{tu.text}</Text>
                </View>
              ))
            : null}
        </ScrollContent>
      </View>
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.sm }}>
        {onboarding ? (
          <Button title={t('common.continue')} onPress={done} />
        ) : (
          <>
            {phrases.length ? <Button title={t('recap.practise')} onPress={() => requirePro() && router.push({ pathname: '/review', params: { conversationId: conv.id } })} /> : null}
            <Row gap={space.sm}>
              {!short ? <Button title={t('recap.tryAgain')} variant="secondary" style={{ flex: 1 }} onPress={tryAgain} /> : null}
              <Button title={t('recap.done')} variant={phrases.length ? 'secondary' : 'primary'} style={{ flex: 1 }} onPress={done} />
            </Row>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

function ScrollContent({ children }: { children: ReactNode }) {
  return <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xxl, gap: space.md }}>{children}</ScrollView>;
}

function Stat({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="caption" center numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  stat: { flex: 1, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.md, alignItems: 'center', gap: 2 },
  box: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
  phrase: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.md },
  face: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
});
