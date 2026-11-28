import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TaskSummary } from '@/src/api/contract';
import { FileBadge, Ring, StatusDot } from '@/src/components/bits';
import { useT } from '@/src/i18n';
import { clock, credits, relative } from '@/src/lib/format';
import { useTasks } from '@/src/store/tasks';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, Row, Text } from '@/src/ui';

const open = (id: string) => router.push({ pathname: '/task/[id]', params: { id } });

export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** TASK-01 Running row: title, current step, elapsed time, a small progress ring. */
export function RunningRow({ task }: { task: TaskSummary }) {
  const { colors } = useTheme();
  const { t } = useT();
  const now = useNow();
  const elapsed = task.startedAt ? now - Date.parse(task.startedAt) : 0;
  const step = task.step;
  return (
    <Pressable accessibilityRole="button" onPress={() => open(task.id)} style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}>
      <Ring value={step ? step.idx / step.total : 0} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {task.title}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {task.status === 'queued' ? t('task.queued') : step ? `${step.idx + 1}/${step.total} · ${step.detail ?? step.title}` : t('task.status.running')}
        </Text>
      </View>
      {task.status === 'running' ? (
        <Text variant="mono" color={colors.muted}>
          {clock(elapsed)}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** TASK-01 Recent row: file-type icon, title, the one-line headline, time, star. */
export function RecentRow({ task, onLongPress }: { task: TaskSummary; onLongPress?: () => void }) {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const failed = task.status === 'failed' || task.status === 'canceled';
  const refunded = task.cost.refunded > 0 && task.cost.refunded >= task.cost.charged;
  const costText = task.free ? t('common.free') : refunded ? t('task.refunded') : task.cost.charged ? t('common.credits', { n: credits(task.cost.charged, locale) }) : '';
  return (
    <Pressable accessibilityRole="button" onPress={() => open(task.id)} onLongPress={onLongPress} style={({ pressed }) => [styles.recent, { opacity: pressed ? 0.7 : 1 }]}>
      {task.mainOutput ? (
        <FileBadge kind={task.mainOutput.kind} size={32} />
      ) : (
        <View style={[styles.failIcon, { backgroundColor: failed ? colors.dangerSoft : colors.surface2 }]}>
          <Icon name={failed ? 'warning' : 'doc'} size={16} color={failed ? colors.danger : colors.muted} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Row gap={6}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {task.title}
          </Text>
          {task.favourite ? <Icon name="star" size={12} color={colors.warn} /> : null}
          {task.scheduleId ? <Icon name="repeat" size={12} color={colors.muted} /> : null}
        </Row>
        <Text variant="caption" numberOfLines={1} color={failed ? colors.danger : undefined}>
          {failed ? (task.status === 'canceled' ? t('task.status.canceled') : t('task.status.failed')) : task.partial ? `${t('task.status.partial')} · ${task.headline ?? ''}` : (task.headline ?? task.mainOutput?.name ?? '')}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text variant="caption">{relative(task.finishedAt ?? task.updatedAt, locale)}</Text>
        {costText ? (
          <Text variant="caption" color={refunded || task.free ? colors.success : colors.faint}>
            {costText}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * RUN-03 in-app "Running" bar above the tab bar: how many tasks run and the frontmost one's
 * step. (The lock-screen Live Activity needs a native widget target; pushes cover the locked phone.)
 */
export function RunningBar() {
  const { colors } = useTheme();
  const { t } = useT();
  const path = usePathname();
  const list = useTasks((s) => s.list);
  const now = useNow();
  const running = list.filter((x) => x.status === 'running' || x.status === 'queued' || x.status === 'needs_you');
  if (!running.length || path.startsWith('/task/')) return null;
  const front = running.find((x) => x.status === 'needs_you') ?? running[0]!;
  const needs = front.status === 'needs_you';
  const elapsed = front.startedAt ? now - Date.parse(front.startedAt) : 0;
  return (
    <Pressable accessibilityRole="button" onPress={() => open(front.id)} style={[styles.bar, { backgroundColor: needs ? colors.warnSoft : colors.ink }]}>
      <StatusDot color={needs ? colors.warn : colors.success} pulse />
      <View style={{ flex: 1 }}>
        <Text variant="captionStrong" color={needs ? colors.warn : colors.bg} numberOfLines={1}>
          {running.length > 1 ? `${running.length} · ` : ''}
          {front.title}
        </Text>
        <Text variant="caption" color={needs ? colors.warn : colors.faint} numberOfLines={1}>
          {needs ? t('task.status.needs_you') : front.step ? `${front.step.idx + 1}/${front.step.total} · ${front.step.detail ?? front.step.title}` : t('task.queued')}
        </Text>
      </View>
      {!needs && front.status === 'running' ? (
        <Text variant="mono" color={colors.faint}>
          {clock(elapsed)}
        </Text>
      ) : null}
      <Icon name="chevronRight" size={13} color={needs ? colors.warn : colors.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  recent: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  failIcon: { width: 32, height: 38, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: space.md, marginBottom: space.sm, paddingHorizontal: space.lg, paddingVertical: 10, borderRadius: radius.lg },
});
