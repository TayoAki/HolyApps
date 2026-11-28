import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { FileRef, Step, Task } from '@/src/api/contract';
import { CreditsPill, FileBadge, StatusDot } from '@/src/components/bits';
import { ApprovalCard, QuestionCard } from '@/src/components/NeedsYou';
import { confirm, showActions } from '@/src/components/Sheets';
import { useNow } from '@/src/components/TaskRows';
import { useT } from '@/src/i18n';
import { bytes, clock, credits as fmt, duration, FILE_LABEL } from '@/src/lib/format';
import { currentStep, isLive, isQuiet, needsYou } from '@/src/lib/live';
import { refreshMe } from '@/src/services/account';
import { useTaskLive } from '@/src/services/live';
import { notificationPermission, openSystemSettings } from '@/src/services/notifications';
import { useComposer } from '@/src/store/composer';
import { useSession } from '@/src/store/session';
import { useTasks } from '@/src/store/tasks';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, EmptyState, Icon, IconButton, Row, Text, toast } from '@/src/ui';
import { Sheet } from '@/src/ui/sheet';

export default function TaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { t, locale } = useT();
  const task = useTasks((s) => s.details[id]);
  const [error, setError] = useState<string | null>(null);
  const [notifOff, setNotifOff] = useState(false);
  const [stopOpen, setStopOpen] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  useTaskLive(id);

  useEffect(() => {
    useTasks
      .getState()
      .loadTask(id)
      .then(() => setError(null))
      .catch((e) => setError(friendlyError(e)));
    void notificationPermission().then((p) => setNotifOff(p === 'denied'));
  }, [id]);

  if (!task) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <Row style={{ padding: space.md }}>
          <IconButton name="chevronLeft" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} />
        </Row>
        {error ? <EmptyState icon="warning" title={t('task.loadFailed')} body={error} actions={<Button title={t('common.tryAgain')} variant="secondary" onPress={() => useTasks.getState().loadTask(id).catch((e) => setError(friendlyError(e)))} />} /> : null}
      </SafeAreaView>
    );
  }

  const live = isLive(task.status);
  const ny = needsYou(task);
  const version = task.version;
  const steps = task.steps.filter((s) => s.runVersion === version);
  const done = task.status === 'done';
  const failed = task.status === 'failed' || task.status === 'canceled';

  const menu = () =>
    showActions(
      [
        ...(done ? [{ label: t('task.menu.repeat'), icon: 'repeat' as const, onPress: () => router.push({ pathname: '/repeat/[taskId]', params: { taskId: task.id } }) }] : []),
        {
          label: task.favourite ? t('task.menu.unfavourite') : t('task.menu.favourite'),
          icon: 'star' as const,
          onPress: async () => {
            const { task: next } = await api.patchTask(task.id, { favourite: !task.favourite });
            useTasks.getState().setTask(next);
          },
        },
        {
          label: t('task.menu.archive'),
          icon: 'archive' as const,
          onPress: async () => {
            await api.patchTask(task.id, { archived: true });
            void useTasks.getState().refreshList();
            router.back();
          },
        },
        {
          label: t('task.menu.delete'),
          icon: 'trash' as const,
          destructive: true,
          onPress: () =>
            confirm({
              title: t('task.menu.deleteTitle'),
              message: t('task.menu.deleteBody'),
              confirmLabel: t('common.delete'),
              onConfirm: async () => {
                await api.deleteTask(task.id).catch(() => {});
                useTasks.getState().remove(task.id);
                toast(t('task.menu.deleted'));
                router.replace('/(tabs)');
              },
            }),
        },
      ],
      task.title,
    );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, paddingVertical: space.sm }}>
        <IconButton name="chevronLeft" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} />
        <View style={{ flex: 1 }} />
        <CreditsPill />
        <IconButton name="more" label={t('common.more')} onPress={menu} />
      </Row>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xxl, gap: space.lg, maxWidth: 680, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: space.sm }}>
            <Text variant="title">{task.title}</Text>
            <StatusLine task={task} />
            {live ? (
              <Row gap={6}>
                <Icon name="cloud" size={14} color={colors.muted} />
                <Text variant="caption">{t('task.runningLine')}</Text>
              </Row>
            ) : null}
            {live && notifOff && Platform.OS !== 'web' ? (
              <Pressable onPress={openSystemSettings} style={[styles.banner, { backgroundColor: colors.warnSoft }]} accessibilityRole="button">
                <Text variant="caption" color={colors.warn} style={{ flex: 1 }}>
                  {t('notify.offBanner')}
                </Text>
                <Text variant="captionStrong" color={colors.warn}>
                  {t('notify.openSettings')}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {done && !showSteps ? (
            <Pressable onPress={() => setShowSteps(true)} accessibilityRole="button" style={[styles.collapsed, { borderColor: colors.line }]}>
              <Icon name="checkCircle" size={16} color={colors.success} />
              <Text variant="caption" style={{ flex: 1 }}>
                {t('task.stepsSummary', { n: steps.length, time: duration(task.elapsedMs, locale), cost: task.free ? t('common.free') : t('common.credits', { n: fmt(task.cost.charged - task.cost.refunded, locale) }) })}
              </Text>
              <Icon name="chevronDown" size={13} color={colors.muted} />
            </Pressable>
          ) : (
            <StepList steps={steps} task={task} />
          )}

          {failed && task.failure ? <FailureCard task={task} /> : null}
          {done ? <ResultCard task={task} /> : null}

          {task.questions.filter((q) => q.decidedAt).map((q) => <QuestionCard key={q.id} taskId={task.id} question={q} />)}
          {task.approvals.filter((a) => a.decision).map((a) => <ApprovalCard key={a.id} taskId={task.id} approval={a} />)}
          {task.notes.length ? (
            <View style={{ gap: 4 }}>
              {task.notes.map((n) => (
                <Row key={n.id} gap={6}>
                  <Icon name="pencil" size={12} color={colors.muted} />
                  <Text variant="caption">{n.text}</Text>
                </Row>
              ))}
            </View>
          ) : null}
          {task.inputs.length ? (
            <View style={{ gap: space.sm }}>
              <Text variant="label">{t('task.inputs')}</Text>
              <Row style={{ flexWrap: 'wrap' }}>
                {task.inputs.map((f) => (
                  <Pressable key={f.id} onPress={() => router.push({ pathname: '/file/[id]', params: { id: f.id } })} style={[styles.inputChip, { borderColor: colors.line, backgroundColor: colors.surface }]}>
                    {f.previewUrl && f.kind === 'image' ? <Image source={{ uri: f.previewUrl }} style={{ width: 22, height: 22, borderRadius: 4 }} /> : <FileBadge kind={f.kind} size={18} />}
                    <Text variant="caption" color={colors.ink} numberOfLines={1} style={{ maxWidth: 160 }}>
                      {f.name}
                    </Text>
                  </Pressable>
                ))}
              </Row>
            </View>
          ) : null}
        </ScrollView>

        {ny ? (
          <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
            {ny.kind === 'question' ? <QuestionCard taskId={task.id} question={ny.item} /> : <ApprovalCard taskId={task.id} approval={ny.item} />}
          </View>
        ) : null}
        <BottomBar task={task} onStop={() => setStopOpen(true)} />
      </KeyboardAvoidingView>
      <StopSheet task={task} visible={stopOpen} onClose={() => setStopOpen(false)} />
    </SafeAreaView>
  );
}

/** Status chip, the timer and the heartbeat dot (RUN-02). */
function StatusLine({ task }: { task: Task }) {
  const { colors } = useTheme();
  const { t } = useT();
  const now = useNow();
  const tone = task.status === 'needs_you' ? 'warn' : task.status === 'done' ? 'success' : task.status === 'failed' ? 'danger' : task.status === 'canceled' ? 'muted' : 'accent';
  const elapsed = task.status === 'running' && task.startedAt ? now - Date.parse(task.runs.at(-1)?.createdAt ?? task.startedAt) : task.elapsedMs;
  const cur = currentStep(task);
  const quiet = task.status === 'running' && isQuiet(task.lastEventAt, now);
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ flexWrap: 'wrap' }}>
        <Badge label={task.partial && task.status === 'done' ? t('task.status.partial') : t(`task.status.${task.status}`)} tone={tone} />
        {task.status === 'running' ? (
          <Row gap={6}>
            <StatusDot color={colors.success} pulse />
            <Text variant="mono" color={colors.muted}>
              {t('task.working', { t: clock(elapsed) })}
            </Text>
          </Row>
        ) : null}
        {task.status === 'queued' ? <Text variant="caption">{t('task.queued')}</Text> : null}
        {task.version > 1 ? <Badge label={t('task.result.version', { n: task.version })} tone="muted" /> : null}
      </Row>
      {quiet && cur ? <Text variant="caption">{t('task.stillWorking', { n: cur.idx + 1 })}</Text> : null}
    </View>
  );
}

/** RUN-02: plan steps as live rows; tap a row to see its tool calls; files appear under the step that made them. */
function StepList({ steps, task }: { steps: Step[]; task: Task }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={{ gap: 2 }}>
      {steps.map((s, i) => {
        const icon = s.status === 'done' ? <Icon name="checkCircle" size={20} color={colors.success} /> : s.status === 'warning' ? <Icon name="warning" size={18} color={colors.warn} /> : s.status === 'running' ? <Spinner /> : s.status === 'skipped' ? <Icon name="close" size={16} color={colors.faint} /> : <Icon name="circle" size={20} color={colors.faint} />;
        const files = task.outputs.filter((f) => s.fileIds.includes(f.id));
        const expanded = open === s.id;
        return (
          <View key={s.id}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setOpen(expanded ? null : s.id)} style={styles.step}>
              <View style={{ width: 22, alignItems: 'center' }}>{icon}</View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant={s.status === 'running' ? 'bodyStrong' : 'body'} color={s.status === 'pending' ? colors.muted : colors.ink}>
                  {s.title}
                </Text>
                {s.detail && (s.status === 'running' || s.status === 'warning') ? (
                  <Text variant="caption" numberOfLines={2} color={s.status === 'warning' ? colors.warn : colors.muted}>
                    {s.detail}
                  </Text>
                ) : null}
              </View>
              {s.toolCalls.length ? <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={12} color={colors.faint} /> : null}
            </Pressable>
            {expanded && s.toolCalls.length ? (
              <View style={[styles.calls, { borderLeftColor: colors.line }]}>
                {s.toolCalls.map((c) => (
                  <Row key={c.id} gap={6}>
                    <Icon name={c.status === 'failed' ? 'warning' : c.tool === 'web_search' ? 'search' : c.tool === 'fetch_page' ? 'globe' : c.tool.startsWith('make_') ? 'doc' : 'sparkles'} size={12} color={c.status === 'failed' ? colors.warn : colors.muted} />
                    <Text variant="caption" style={{ flex: 1 }} numberOfLines={2}>
                      {c.label}
                    </Text>
                  </Row>
                ))}
              </View>
            ) : null}
            {files.length && task.status !== 'done' ? (
              <Row style={{ paddingLeft: 34, flexWrap: 'wrap', paddingBottom: 6 }}>
                {files.map((f) => (
                  <Pressable key={f.id} onPress={() => router.push({ pathname: '/file/[id]', params: { id: f.id } })} style={[styles.inputChip, { borderColor: colors.line, backgroundColor: colors.surface }]}>
                    <FileBadge kind={f.kind} size={18} />
                    <Text variant="caption" color={colors.ink}>
                      {f.name}
                    </Text>
                  </Pressable>
                ))}
              </Row>
            ) : null}
            {i < steps.length - 1 ? <View style={[styles.connector, { backgroundColor: colors.line }]} /> : null}
          </View>
        );
      })}
    </View>
  );
}

function Spinner() {
  const { colors } = useTheme();
  return (
    <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2.5, borderColor: colors.accentSoft, borderTopColor: colors.accent }} accessibilityLabel="Running" />
  );
}

/** OUT-01: the result card, secondary files, the rating, and suggested follow-ups (RUN-09). */
function ResultCard({ task }: { task: Task }) {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const me = useSession((s) => s.me);
  const [stars, setStars] = useState(task.rating ?? 0);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);
  const [ratio, setRatio] = useState<number | null>(null);
  const [main, ...rest] = task.outputs;
  const run = task.runs.at(-1);
  const prev = task.runs.length > 1 ? task.runs.at(-2) : null;
  if (!main) return null;
  const rate = async (n: number, text?: string) => {
    setStars(n);
    await api.rate(task.id, n, text).catch(() => {});
    if (n >= 4 || text !== undefined) setSent(true);
  };
  return (
    <View style={{ gap: space.md }}>
      <View style={[styles.result, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={main.name} onPress={() => router.push({ pathname: '/file/[id]', params: { id: main.id } })}>
          {main.previewUrl ? (
            <View style={[styles.preview, { backgroundColor: '#FFFFFF' }, sheetLike(main.kind) && ratio ? { aspectRatio: Math.max(ratio, 1.6) } : main.kind === 'pptx' ? { aspectRatio: 16 / 9 } : { height: 220 }]}>
              <Image
                source={{ uri: main.previewUrl }}
                style={{ width: '100%', height: '100%' }}
                contentFit={sheetLike(main.kind) || main.kind === 'pptx' ? 'contain' : 'cover'}
                contentPosition={sheetLike(main.kind) ? 'top left' : 'top'}
                transition={150}
                onLoad={(e) => e.source.height && setRatio(e.source.width / e.source.height)}
              />
            </View>
          ) : null}
        </Pressable>
        <View style={{ padding: space.lg, gap: space.sm }}>
          <Row>
            <FileBadge kind={main.kind} size={30} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {main.name}
              </Text>
              <Text variant="caption">
                {FILE_LABEL[main.kind]} · {bytes(main.size)}
                {main.pages && (main.kind === 'pdf' || main.kind === 'docx') ? ` · ${main.pages} p` : ''}
                {task.version > 1 ? ` · ${t('task.result.version', { n: task.version })}` : ''}
              </Text>
            </View>
          </Row>
          {task.headline ? <Text variant="heading">{task.headline}</Text> : null}
          {run?.changed && task.version > 1 ? <Text variant="caption">{t('task.result.changed', { c: run.changed })}</Text> : null}
          {task.partial ? <Text variant="caption" color={colors.warn}>{t('task.result.partial')}</Text> : null}
          <Row style={{ flexWrap: 'wrap' }}>
            <Button title={t('task.result.open')} icon="expand" size="md" onPress={() => router.push({ pathname: '/file/[id]', params: { id: main.id } })} style={{ flexGrow: 1 }} />
            <Button title={t('task.result.share')} icon="share" size="md" variant="secondary" onPress={() => router.push({ pathname: '/share/[id]', params: { id: main.id } })} style={{ flexGrow: 1 }} />
          </Row>
          <Button title={t('task.result.askChanges')} icon="pencil" size="md" variant="ghost" onPress={() => router.push({ pathname: '/plan', params: { taskId: task.id, prompt: '' } })} />
        </View>
      </View>

      {rest.map((f) => (
        <FileRow key={f.id} f={f} />
      ))}
      {prev ? (
        <Text variant="caption" onPress={() => prev.outputIds[0] && router.push({ pathname: '/file/[id]', params: { id: prev.outputIds[0] } })}>
          {t('task.result.seeVersion', { n: prev.version })}
        </Text>
      ) : null}
      <Text variant="caption">
        {t('task.result.made', { time: duration(task.elapsedMs, locale) })}
        {task.free && me ? ` ${t('task.result.starterNote', { n: me.credits.starterLeft })}` : ''}
      </Text>

      {task.followUps.length ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label">{t('task.result.suggested')}</Text>
          {task.followUps.map((f) => (
            <Pressable key={f} accessibilityRole="button" onPress={() => router.push({ pathname: '/plan', params: { taskId: task.id, prompt: f } })} style={({ pressed }) => [styles.follow, { borderColor: colors.line, backgroundColor: pressed ? colors.surface2 : colors.surface }]}>
              <Icon name="sparkles" size={13} color={colors.accent} />
              <Text style={{ flex: 1 }}>{f}</Text>
              <Icon name="chevronRight" size={12} color={colors.faint} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={[styles.rating, { borderColor: colors.line }]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="caption">{sent ? t('task.result.thanks') : t('task.result.howWasThis')}</Text>
          <Row gap={2}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => rate(n)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${n} stars`}>
                <Icon name={n <= stars ? 'star' : 'starOutline'} size={22} color={n <= stars ? colors.warn : colors.faint} />
              </Pressable>
            ))}
          </Row>
        </Row>
        {stars > 0 && stars <= 3 && !sent ? (
          <View style={{ gap: space.sm }}>
            <TextInput value={comment} onChangeText={setComment} placeholder={t('task.result.comment')} placeholderTextColor={colors.faint} multiline style={[styles.comment, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.bg }]} />
            <Row>
              <Button title={t('task.result.submit')} size="md" onPress={() => rate(stars, comment)} style={{ flex: 1 }} />
              <Button title={t('task.result.redo')} size="md" variant="secondary" icon="refresh" onPress={() => router.push({ pathname: '/plan', params: { taskId: task.id, prompt: comment || task.prompt } })} style={{ flex: 1 }} />
            </Row>
          </View>
        ) : null}
        {sent && stars === 5 ? (
          <Text variant="captionStrong" color={colors.accent} onPress={() => router.push('/invite')}>
            {t('task.result.invitePrompt')} {t('task.result.invite')} →
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function FileRow({ f }: { f: FileRef }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/file/[id]', params: { id: f.id } })} style={[styles.fileRow, { borderColor: colors.line, backgroundColor: colors.surface }]}>
      <FileBadge kind={f.kind} size={26} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {f.name}
        </Text>
        <Text variant="caption">
          {FILE_LABEL[f.kind]} · {bytes(f.size)}
        </Text>
      </View>
      <IconButton name="share" label="Share" onPress={() => router.push({ pathname: '/share/[id]', params: { id: f.id } })} />
    </Pressable>
  );
}

/** RUN-08: what happened in one sentence, what we did about the credits, and cause-specific actions. */
function FailureCard({ task }: { task: Task }) {
  const { colors } = useTheme();
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const f = task.failure!;
  const canceled = f.reason === 'canceled';
  return (
    <View style={[styles.failure, { backgroundColor: canceled ? colors.surface : colors.dangerSoft, borderColor: canceled ? colors.line : 'transparent' }]}>
      <Row gap={6}>
        <Icon name={canceled ? 'stop' : 'warning'} size={16} color={canceled ? colors.muted : colors.danger} />
        <Text variant="bodyStrong" color={canceled ? colors.ink : colors.danger}>
          {canceled ? t('task.status.canceled') : t('task.failure.title')}
        </Text>
      </Row>
      <Text>{f.message}</Text>
      <Text variant="captionStrong" color={colors.success}>
        {task.free ? t('task.failure.freeKept') : f.refunded > 0 ? t('task.failure.refunded', { n: f.refunded }) : t('task.failure.nothing')}
      </Text>
      {f.canRetry || canceled ? (
        <Row>
          <Button
            title={t('task.failure.retry')}
            size="md"
            icon="refresh"
            loading={busy}
            style={{ flex: 1 }}
            onPress={async () => {
              setBusy(true);
              try {
                const { task: next } = await api.retry(task.id);
                useTasks.getState().setTask(next);
                void refreshMe();
              } catch (e) {
                if ((e as { code?: string }).code === 'insufficient_credits') router.push({ pathname: '/credits', params: { need: String(task.estimate.creditsHigh) } });
                else toast(friendlyError(e));
              } finally {
                setBusy(false);
              }
            }}
          />
          <Button
            title={t('task.failure.retryChanges')}
            size="md"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => {
              const c = useComposer.getState();
              c.reset();
              c.setPrompt(`${task.prompt}\n\n(${f.message})`);
              for (const i of task.inputs) useComposer.setState((s) => ({ attachments: [...s.attachments, { localId: i.id, uri: i.previewUrl ?? '', name: i.name, mime: i.mime, size: i.size, kind: i.kind, previewUri: i.kind === 'image' ? i.previewUrl : null, status: 'done', progress: 1, fileId: i.id }] }));
              router.push('/plan');
            }}
          />
        </Row>
      ) : null}
    </View>
  );
}

/** Bottom: a note field while it runs (RUN-07 "change course") with Stop; "Ask for changes" when done (RUN-09). */
function BottomBar({ task, onStop }: { task: Task; onStop: () => void }) {
  const { colors } = useTheme();
  const { t } = useT();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const live = isLive(task.status);
  if (!live && task.status !== 'done') return null;
  const send = async () => {
    const v = text.trim();
    if (!v) return;
    if (!live) {
      setText('');
      router.push({ pathname: '/plan', params: { taskId: task.id, prompt: v } });
      return;
    }
    setBusy(true);
    try {
      const { task: next } = await api.note(task.id, v);
      useTasks.getState().setTask(next);
      setText('');
      toast(t('task.noteSent'));
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[styles.bottom, { borderTopColor: colors.line, backgroundColor: colors.bg }]}>
      <View style={[styles.noteBox, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={live ? t('task.notePlaceholder') : t('task.askChanges')}
          placeholderTextColor={colors.faint}
          onSubmitEditing={send}
          returnKeyType="send"
          style={[{ flex: 1, color: colors.ink, fontSize: 16, paddingVertical: 10 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as never) : null]}
          accessibilityLabel={live ? t('task.notePlaceholder') : t('task.askChanges')}
        />
        {text.trim() ? (
          <Pressable onPress={send} disabled={busy} accessibilityRole="button" accessibilityLabel={t('common.send')} style={[styles.round, { backgroundColor: colors.ink }]}>
            <Icon name="send" size={16} color={colors.bg} />
          </Pressable>
        ) : live ? (
          <Pressable onPress={onStop} accessibilityRole="button" accessibilityLabel={t('task.stop')} style={[styles.round, { backgroundColor: colors.surface2 }]}>
            <Icon name="stop" size={14} color={colors.ink} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** RUN-07: stop safely — keep what's done and pay only for it, or discard and pay nothing. */
function StopSheet({ task, visible, onClose }: { task: Task; visible: boolean; onClose: () => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState<'deliver' | 'discard' | null>(null);
  const used = useMemo(() => Math.max(1, task.cost.charged), [task.cost.charged]);
  const stop = async (mode: 'deliver' | 'discard') => {
    setBusy(mode);
    try {
      const r = await api.cancel(task.id, mode);
      useTasks.getState().setTask(r.task);
      void refreshMe();
      if (mode === 'discard') toast(t('task.stopped'));
      onClose();
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={t('task.stopTitle')}>
      <Text muted>{t('task.stopBody', { n: used })}</Text>
      <Button title={t('task.stopDeliver')} onPress={() => stop('deliver')} loading={busy === 'deliver'} disabled={!!busy} />
      <Button title={`${t('task.stopDiscard')} · ${t('task.stopDiscardSub')}`} variant="secondary" onPress={() => stop('discard')} loading={busy === 'discard'} disabled={!!busy} />
      <Button title={t('task.keepGoing')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

/** A spreadsheet preview is a trimmed, wide crop: size its frame to the image instead of a fixed page window. */
const sheetLike = (kind: string) => kind === 'xlsx' || kind === 'csv';

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: space.sm, alignItems: 'center', borderRadius: radius.md, padding: space.md },
  step: { flexDirection: 'row', gap: space.md, paddingVertical: 10, alignItems: 'flex-start' },
  connector: { position: 'absolute', left: 10.5, top: 32, bottom: -10, width: 1 },
  calls: { marginLeft: 34, borderLeftWidth: 2, paddingLeft: space.md, gap: 6, paddingBottom: space.sm },
  collapsed: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md },
  result: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  preview: { width: '100%', overflow: 'hidden' },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md },
  follow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md },
  rating: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, gap: space.md },
  comment: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, minHeight: 70, fontSize: 15, textAlignVertical: 'top' },
  failure: { borderRadius: radius.lg, padding: space.lg, gap: space.sm, borderWidth: StyleSheet.hairlineWidth },
  bottom: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  noteBox: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, paddingLeft: space.lg, paddingRight: 6, maxWidth: 680, width: '100%', alignSelf: 'center' },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  inputChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 5 },
});
