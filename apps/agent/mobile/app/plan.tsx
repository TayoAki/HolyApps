import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, ApiError, friendlyError } from '@/src/api/client';
import type { Locale, PlanResponse } from '@/src/api/contract';
import { FileBadge } from '@/src/components/bits';
import { ModeSheet } from '@/src/components/Composer';
import { useT } from '@/src/i18n';
import { credits as fmt, estimateText, startState } from '@/src/lib/format';
import { refreshMe } from '@/src/services/account';
import { useComposer } from '@/src/store/composer';
import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { useTasks } from '@/src/store/tasks';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Chip, Icon, IconButton, Row, Text, toast } from '@/src/ui';
import { Skeleton } from '@/src/ui/sheet';

/**
 * RUN-01: the plan sheet. Steps, the files you'll get, a credit range and the time, up to two
 * clarifying questions, Edit plan, and Start. With `taskId` it plans a follow-up (RUN-09).
 */
export default function PlanSheet() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const params = useLocalSearchParams<{ taskId?: string; prompt?: string }>();
  const followUp = params.taskId ?? null;
  const c = useComposer();
  const plan = useSession((s) => s.me?.plan ?? 'free');
  const mode = useComposer((s) => s.mode);
  const [outLang, setOutLang] = useState<'auto' | Locale>('auto');
  const [res, setRes] = useState<PlanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [starting, setStarting] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = followUp
        ? await api.followup(followUp, params.prompt ?? '')
        : await api.plan({
            prompt: c.prompt,
            fileIds: c.attachments.filter((a) => a.fileId).map((a) => a.fileId!),
            links: c.links,
            mode,
            locale,
            outputLanguage: outLang,
            ...(c.templateId ? { templateId: c.templateId } : {}),
            ...(c.useSample ? { useSample: true } : {}),
          });
      setRes(r);
      setSteps(r.steps.map((s) => s.title));
      setTitle(r.title);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'plan_required') {
        router.replace({ pathname: '/paywall', params: { tier: 'pro', reason: 'best' } });
        return;
      }
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
    // The composer is read at the time of planning; mode and language changes re-plan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, outLang, followUp]);

  useEffect(() => {
    void load();
  }, [load]);

  const state = res ? startState(res, answers) : null;

  const start = async (queue = false) => {
    if (!res) return;
    setStarting(true);
    try {
      const edited = editing || steps.join('\n') !== res.steps.map((s) => s.title).join('\n') ? steps.filter((s) => s.trim()) : undefined;
      const { task } = followUp
        ? await api.startRun(followUp, res.draftId)
        : await api.start({ draftId: res.draftId, ...(Object.keys(answers).length ? { answers } : {}), ...(edited ? { editedSteps: edited } : {}), ...(title !== res.title ? { title } : {}), ...(queue ? { queue: true } : {}) });
      useTasks.getState().setTask(task);
      if (!followUp) c.reset();
      void refreshMe();
      void useTasks.getState().refreshList().catch(() => {});
      // ACT-05: priming at the first Start, when the reason is concrete.
      if (!useSettings.getState().notifyPrimed) router.replace({ pathname: '/notify', params: { next: task.id } });
      else router.replace({ pathname: '/task/[id]', params: { id: task.id } });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'insufficient_credits') router.push({ pathname: '/credits', params: { need: String(res.estimate.creditsHigh), fast: res.fastEstimate ? String(res.fastEstimate.creditsHigh) : '' } });
      else if (e instanceof ApiError && e.code === 'parallel_limit') setRes({ ...res, parallel: { ...res.parallel, running: res.parallel.limit } });
      else if (e instanceof ApiError && e.code === 'not_found') {
        toast(t('plan.expired'));
        void load();
      } else toast(friendlyError(e));
    } finally {
      setStarting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, paddingVertical: space.sm }}>
        <IconButton name="close" label={t('common.close')} onPress={() => router.back()} />
        <Text variant="heading" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>
          {followUp ? t('plan.change') : t('home.plan')}
        </Text>
        <View style={{ width: 40 }} />
      </Row>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.xl, maxWidth: 640, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {loading ? (
          <View style={{ gap: space.md }} accessibilityLabel={t('plan.planning')}>
            <Text variant="caption">{t('plan.planning')}</Text>
            <Skeleton height={28} width="70%" />
            {[0, 1, 2, 3].map((i) => (
              <Row key={i}>
                <Skeleton width={24} height={24} style={{ borderRadius: 12 }} />
                <Skeleton height={18} width={`${80 - i * 10}%`} />
              </Row>
            ))}
            <Skeleton height={56} />
            <Skeleton height={40} width="60%" />
          </View>
        ) : error ? (
          <View style={{ gap: space.md, paddingTop: space.xl }}>
            <Text variant="heading">{t('plan.failed')}</Text>
            <Text muted>{error}</Text>
            <Button title={t('common.tryAgain')} variant="secondary" onPress={load} />
          </View>
        ) : res?.refusal ? (
          <View style={{ gap: space.md, paddingTop: space.lg }}>
            <Icon name="info" size={28} color={colors.warn} />
            <Text variant="heading">{res.refusal.reason}</Text>
            <Text variant="label">{t('plan.refusalTry')}</Text>
            {res.refusal.suggestions.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="button"
                onPress={() => {
                  c.setPrompt(s);
                  c.clearTemplate();
                  void load();
                }}
                style={({ pressed }) => [styles.suggestion, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.8 : 1 }]}>
                <Icon name="sparkles" size={14} color={colors.accent} />
                <Text style={{ flex: 1 }}>{s}</Text>
              </Pressable>
            ))}
          </View>
        ) : res ? (
          <>
            <View style={{ gap: space.xs }}>
              {editing ? (
                <TextInput value={title} onChangeText={setTitle} accessibilityLabel={t('plan.title')} style={[styles.titleInput, { color: colors.ink, borderColor: colors.line }]} />
              ) : (
                <Text variant="title">{title}</Text>
              )}
              {res.free ? <Badge label={t('plan.freeFirst')} tone="success" /> : null}
            </View>

            {res.inputs.length ? (
              <View style={{ gap: space.sm }}>
                <Text variant="label">{t('plan.using')}</Text>
                <Row style={{ flexWrap: 'wrap' }}>
                  {res.inputs.map((i) => (
                    <Chip key={i.fileId} label={i.name} icon={i.kind === 'image' ? 'photo' : 'doc'} />
                  ))}
                </Row>
              </View>
            ) : null}

            <View style={{ gap: space.sm }}>
              <Text variant="label">{t('plan.steps')}</Text>
              {steps.map((s, i) => (
                <Row key={i} style={{ alignItems: 'flex-start' }}>
                  <View style={[styles.num, { backgroundColor: colors.accentSoft }]}>
                    <Text variant="captionStrong" color={colors.accent}>
                      {i + 1}
                    </Text>
                  </View>
                  {editing ? (
                    <Row style={{ flex: 1 }}>
                      <TextInput value={s} onChangeText={(v) => setSteps(steps.map((x, j) => (j === i ? v : x)))} style={[styles.stepInput, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]} accessibilityLabel={`${t('plan.steps')} ${i + 1}`} />
                      {i > 0 ? <IconButton name="chevronUp" label={t('plan.moveUp')} size={16} onPress={() => setSteps(steps.map((x, j) => (j === i - 1 ? steps[i]! : j === i ? steps[i - 1]! : x)))} /> : null}
                      <IconButton name="trash" label={t('plan.removeStep')} size={16} color={colors.danger} onPress={() => steps.length > 1 && setSteps(steps.filter((_, j) => j !== i))} />
                    </Row>
                  ) : (
                    <Text style={{ flex: 1, paddingTop: 2 }}>{s}</Text>
                  )}
                </Row>
              ))}
              {editing ? <Button title={t('plan.addStep')} icon="plus" variant="ghost" size="md" onPress={() => setSteps([...steps, ''])} /> : null}
            </View>

            <View style={{ gap: space.sm }}>
              <Text variant="label">{t('plan.youllGet')}</Text>
              {res.outputs.map((o) => (
                <Row key={o.name} style={[styles.output, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                  <FileBadge kind={o.kind} size={28} />
                  <Text variant="bodyStrong" style={{ flex: 1 }}>
                    {o.name}
                  </Text>
                </Row>
              ))}
            </View>

            {res.clarify?.length ? (
              <View style={{ gap: space.md }}>
                {res.clarify.map((q) => (
                  <View key={q.id} style={{ gap: space.sm }}>
                    <Text variant="bodyStrong">{q.question}</Text>
                    <Row style={{ flexWrap: 'wrap' }}>
                      {q.options.map((o) => (
                        <Chip key={o} label={o} selected={answers[q.id] === o} onPress={() => setAnswers({ ...answers, [q.id]: o })} />
                      ))}
                    </Row>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={[styles.cost, { backgroundColor: res.free ? colors.successSoft : colors.surface, borderColor: res.free ? 'transparent' : colors.line }]}>
              <Text variant="label">{t('plan.costTime')}</Text>
              <Text variant="heading" color={res.free ? colors.success : colors.ink}>
                {res.free ? t('plan.freeFirst') : estimateText(res.estimate, locale)}
              </Text>
              {res.free ? <Text variant="caption">{t('plan.freeSub', { min: res.estimate.minutes })}</Text> : null}
              <Text variant="caption">{t('plan.charged')}</Text>
              <Row gap={6}>
                <Icon name="cloud" size={13} color={colors.muted} />
                <Text variant="caption">{t('plan.lock')}</Text>
              </Row>
            </View>

            <Row style={{ flexWrap: 'wrap' }}>
              <Text variant="caption">{t('plan.outputLanguage')}</Text>
              {(['auto', 'en', 'zh-Hans'] as const).map((l) => (
                <Chip key={l} label={l === 'auto' ? t('plan.auto') : l === 'en' ? 'English' : '中文'} selected={outLang === l} onPress={() => setOutLang(l)} />
              ))}
              {!followUp ? <Chip label={t(`mode.${mode}`)} icon="sliders" onPress={() => setModeOpen(true)} /> : null}
            </Row>
          </>
        ) : null}
      </ScrollView>

      {res && !res.refusal && !loading ? (
        <View style={[styles.footer, { borderTopColor: colors.line }]}>
          {state?.kind === 'needs_credits' ? (
            <Button
              title={t('plan.needs', { n: fmt(state.needed, locale), have: fmt(state.have, locale) })}
              variant="accent"
              onPress={() => router.push({ pathname: '/credits', params: { need: String(state.needed), fast: res.fastEstimate && mode !== 'fast' ? String(res.fastEstimate.creditsHigh) : '' } })}
            />
          ) : state?.kind === 'queue' ? (
            <View style={{ gap: space.sm }}>
              <Text variant="caption" center>
                {t('plan.parallel', { n: state.running, plan: t(`me.plans.${plan}`) })}
              </Text>
              <Button title={t('plan.queue')} onPress={() => start(true)} loading={starting} />
            </View>
          ) : (
            <View style={{ gap: space.sm }}>
              {state?.kind === 'answer_first' ? (
                <Text variant="caption" center>
                  {t('plan.answerFirst')}
                </Text>
              ) : null}
              <Button title={t('plan.start')} icon="bolt" onPress={() => start()} loading={starting} disabled={state?.kind === 'answer_first'} />
            </View>
          )}
          {!followUp ? <Button title={editing ? t('plan.doneEditing') : t('plan.editPlan')} variant="ghost" size="md" onPress={() => setEditing(!editing)} /> : null}
        </View>
      ) : null}
      <ModeSheet visible={modeOpen} onClose={() => setModeOpen(false)} value={mode} onChange={c.setMode} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  output: { gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  cost: { gap: 6, padding: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, gap: space.xs, borderTopWidth: StyleSheet.hairlineWidth, maxWidth: 640, width: '100%', alignSelf: 'center' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  titleInput: { fontSize: 22, fontWeight: '700', borderBottomWidth: 1, paddingVertical: 4 },
  stepInput: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 8, fontSize: 15 },
});
