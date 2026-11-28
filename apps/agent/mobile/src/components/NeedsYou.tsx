import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { api, friendlyError } from '@/src/api/client';
import type { Approval, Question, Task } from '@/src/api/contract';
import { useT } from '@/src/i18n';
import { time } from '@/src/lib/format';
import { refreshMe } from '@/src/services/account';
import { useTasks } from '@/src/store/tasks';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text, toast } from '@/src/ui';
import { router } from 'expo-router';

async function after(task: Task | null) {
  if (task) useTasks.getState().setTask(task);
  void useTasks.getState().refreshList().catch(() => {});
}

/**
 * RUN-05: the question card. Lettered full-width options, an "Other" field and Skip. The same
 * card sits pinned on the task screen and, compact, in Home → Needs you.
 */
export function QuestionCard({ taskId, question, compact, title }: { taskId: string; question: Question; compact?: boolean; title?: string }) {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const [other, setOther] = useState('');
  const [showOther, setShowOther] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const send = async (answer: string | null, skip = false) => {
    setBusy(answer ?? 'skip');
    try {
      const { task } = await api.answer(taskId, { questionId: question.id, answer, skip });
      await after(task);
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setBusy(null);
    }
  };
  if (question.decidedAt) {
    const line = question.answeredBy === 'skip' ? t('task.question.skipped') : question.answeredBy === 'default' ? t('task.question.defaulted', { a: question.answer ?? question.default ?? '' }) : t('task.question.answered', { a: question.answer ?? '' });
    return (
      <Row style={[styles.log, { borderColor: colors.line }]}>
        <Icon name="checkCircle" size={14} color={colors.success} />
        <Text variant="caption" style={{ flex: 1 }}>
          {question.prompt} · {line} · {time(question.decidedAt, locale)}
        </Text>
      </Row>
    );
  }
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.warn }]} accessibilityRole="summary">
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={6} style={{ flex: 1 }}>
          <Icon name="question" size={15} color={colors.warn} />
          <Text variant="label" color={colors.warn} numberOfLines={1} style={{ flex: 1 }}>
            {title ?? t('plan.question')}
          </Text>
        </Row>
        {compact ? (
          <Pressable onPress={() => router.push({ pathname: '/task/[id]', params: { id: taskId } })} hitSlop={8} accessibilityRole="link">
            <Icon name="chevronRight" size={14} color={colors.muted} />
          </Pressable>
        ) : null}
      </Row>
      <Text variant="bodyStrong">{question.prompt}</Text>
      <View style={{ gap: space.sm }}>
        {question.options.map((o, i) => (
          <Pressable
            key={o}
            accessibilityRole="button"
            disabled={!!busy}
            onPress={() => send(o)}
            style={({ pressed }) => [styles.option, { borderColor: colors.line, backgroundColor: pressed ? colors.surface2 : colors.bg, opacity: busy && busy !== o ? 0.5 : 1 }]}>
            <View style={[styles.letter, { backgroundColor: colors.warnSoft }]}>
              <Text variant="captionStrong" color={colors.warn}>
                {String.fromCharCode(65 + i)}
              </Text>
            </View>
            <Text style={{ flex: 1 }}>{o}</Text>
            {o === question.default ? <Text variant="caption">{t('task.question.defaultTag')}</Text> : null}
          </Pressable>
        ))}
        {showOther ? (
          <Row>
            <TextInput
              autoFocus
              value={other}
              onChangeText={setOther}
              placeholder={t('task.question.otherPlaceholder')}
              placeholderTextColor={colors.faint}
              onSubmitEditing={() => other.trim() && send(other.trim())}
              style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.bg }]}
            />
            <Button title={t('common.send')} size="md" disabled={!other.trim()} loading={busy === other.trim()} onPress={() => send(other.trim())} />
          </Row>
        ) : (
          <Row style={{ justifyContent: 'space-between' }}>
            <Pressable onPress={() => setShowOther(true)} hitSlop={8} accessibilityRole="button">
              <Text variant="captionStrong" color={colors.accent}>
                {t('task.question.other')}
              </Text>
            </Pressable>
            <Pressable onPress={() => send(null, true)} hitSlop={8} accessibilityRole="button" accessibilityHint={t('task.question.skipHint')}>
              <Text variant="captionStrong" color={colors.muted}>
                {t('task.question.skip')} · {t('task.question.skipHint')}
              </Text>
            </Pressable>
          </Row>
        )}
      </View>
      {!compact && question.default ? <Text variant="caption">{t('task.question.deadline', { a: question.default })}</Text> : null}
    </View>
  );
}

/** RUN-06: the approval card. Says the exact effect; spending approvals are never "always". */
export function ApprovalCard({ taskId, approval, compact }: { taskId: string; approval: Approval; compact?: boolean }) {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const [busy, setBusy] = useState<'approve' | 'deny' | null>(null);
  const decide = async (decision: 'approve' | 'deny') => {
    setBusy(decision);
    try {
      const { task } = await api.approve(taskId, { approvalId: approval.id, decision });
      await after(task);
      void refreshMe();
    } catch (e) {
      const msg = friendlyError(e);
      if ((e as { code?: string }).code === 'insufficient_credits') router.push({ pathname: '/credits', params: { need: String(approval.extraCredits ?? 0) } });
      else toast(msg);
    } finally {
      setBusy(null);
    }
  };
  if (approval.decision) {
    const what = approval.decision === 'approve' ? approval.approveLabel : approval.denyLabel;
    return (
      <Row style={[styles.log, { borderColor: colors.line }]}>
        <Icon name={approval.decision === 'approve' ? 'checkCircle' : 'close'} size={14} color={approval.decision === 'approve' ? colors.success : colors.muted} />
        <Text variant="caption" style={{ flex: 1 }}>
          {t(approval.decision === 'approve' ? 'task.approval.approved' : 'task.approval.denied', { what, time: approval.decidedAt ? time(approval.decidedAt, locale) : '' })}
        </Text>
      </Row>
    );
  }
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.warn }]}>
      <Row gap={6}>
        <Icon name={approval.kind === 'spend' ? 'sparkles' : 'shield'} size={15} color={colors.warn} />
        <Text variant="label" color={colors.warn}>
          {approval.title}
        </Text>
      </Row>
      <Text variant={compact ? 'body' : 'bodyStrong'}>{approval.detail}</Text>
      <View style={{ gap: space.sm }}>
        <Button title={approval.approveLabel} variant="accent" size="md" loading={busy === 'approve'} disabled={!!busy} onPress={() => decide('approve')} />
        <Button title={approval.denyLabel} variant="secondary" size="md" loading={busy === 'deny'} disabled={!!busy} onPress={() => decide('deny')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1.5, padding: space.lg, gap: space.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12 },
  letter: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 16 },
  log: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, alignItems: 'flex-start' },
});
