import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { ScheduleDetailResponse } from '@/src/api/contract';
import { confirm } from '@/src/components/Sheets';
import { useT } from '@/src/i18n';
import { credits as fmt, ruleText, shortDate, time } from '@/src/lib/format';
import { space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, Row, Text, TopBar, toast } from '@/src/ui';

/** AUTO-02: run history (date, status, credits, open file), Run now, Edit, Delete. */
export default function ScheduleDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { t, locale } = useT();
  const [d, setD] = useState<ScheduleDetailResponse | null>(null);
  const load = useCallback(() => {
    api.scheduleDetail(id).then(setD).catch((e) => toast(friendlyError(e)));
  }, [id]);
  useFocusEffect(load);
  if (!d) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}><TopBar /></SafeAreaView>;
  const s = d.schedule;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar title={s.title} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge, gap: space.md, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        <Text variant="heading">{ruleText(s.rule, locale)}</Text>
        {s.paused ? <Badge label={t('repeat.paused')} tone="muted" /> : s.nextRunAt ? <Text variant="caption">{t('repeat.next', { when: `${shortDate(s.nextRunAt, locale)} ${time(s.nextRunAt, locale)}` })}</Text> : null}
        <Row>
          <Button
            title={t('repeat.runNow')}
            icon="play"
            size="md"
            style={{ flex: 1 }}
            onPress={async () => {
              try {
                const r = await api.runSchedule(s.id);
                toast(t('repeat.started'));
                if (r.taskId) router.push({ pathname: '/task/[id]', params: { id: r.taskId } });
              } catch (e) {
                toast(friendlyError(e));
              }
            }}
          />
          <Button title={t('repeat.edit')} icon="pencil" size="md" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/repeat/[taskId]', params: { taskId: s.taskId, scheduleId: s.id } })} />
        </Row>
        <Text variant="label" style={{ marginTop: space.md }}>
          {t('repeat.runs')}
        </Text>
        {d.runs.length ? null : <Text muted>{t('repeat.noRuns')}</Text>}
        {d.runs.map((r) => (
          <Pressable key={r.taskId} onPress={() => router.push(r.mainOutputId ? { pathname: '/file/[id]', params: { id: r.mainOutputId } } : { pathname: '/task/[id]', params: { id: r.taskId } })} style={[styles.row, { borderBottomColor: colors.line }]}>
            <Icon name={r.status === 'done' ? 'checkCircle' : r.status === 'failed' ? 'warning' : 'clock'} size={16} color={r.status === 'done' ? colors.success : r.status === 'failed' ? colors.danger : colors.muted} />
            <Text style={{ flex: 1 }}>
              {shortDate(r.at, locale)} {time(r.at, locale)}
            </Text>
            <Text variant="caption">{t('common.credits', { n: fmt(r.credits, locale) })}</Text>
          </Pressable>
        ))}
        <Button
          title={t('repeat.delete')}
          variant="ghost"
          onPress={() =>
            confirm({
              title: t('repeat.deleteTitle'),
              message: t('repeat.deleteBody'),
              confirmLabel: t('common.delete'),
              onConfirm: async () => {
                await api.deleteSchedule(s.id).catch(() => {});
                router.back();
              },
            })
          }
        />
        <View />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth } });
