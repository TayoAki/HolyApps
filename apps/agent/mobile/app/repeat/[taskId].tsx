import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, ApiError, friendlyError } from '@/src/api/client';
import type { ScheduleRule } from '@/src/api/contract';
import { useT, type TKey } from '@/src/i18n';
import { perMonth, ruleText } from '@/src/lib/format';
import { useSession } from '@/src/store/session';
import { useTasks } from '@/src/store/tasks';
import { space, useTheme } from '@/src/theme';
import { Button, Chip, Row, Segmented, Text, TopBar, toast } from '@/src/ui';
import { Field } from '@/src/ui/sheet';

const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

/** AUTO-01: frequency, days, time, the time zone in words, and the cost per run and per month. */
export default function RepeatSheet() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const { taskId, scheduleId } = useLocalSearchParams<{ taskId: string; scheduleId?: string }>();
  const task = useTasks((s) => s.details[taskId]);
  const plan = useSession((s) => s.me?.plan ?? 'free');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const [rule, setRule] = useState<ScheduleRule>({ freq: 'weekly', byDay: ['MO'], time: '08:30', tz });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!scheduleId) return;
    api
      .scheduleDetail(scheduleId)
      .then((d) => setRule(d.schedule.rule))
      .catch(() => {});
  }, [scheduleId]);
  const est = task?.runs[0]?.estimate ?? task?.estimate;
  const mid = est ? Math.round((est.creditsLow + est.creditsHigh) / 2) : 0;
  const validTime = /^([01]?\d|2[0-3]):[0-5]\d$/.test(rule.time);
  const save = async () => {
    if (plan === 'free') return router.replace({ pathname: '/paywall', params: { reason: 'repeat' } });
    setBusy(true);
    try {
      if (scheduleId) await api.patchSchedule(scheduleId, { rule });
      else await api.schedule(taskId, rule);
      toast(t('repeat.saved', { rule: ruleText(rule, locale) }));
      router.back();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'plan_required') router.replace({ pathname: '/paywall', params: { reason: 'repeat' } });
      else toast(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar close title={t('repeat.sheetTitle')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.lg, maxWidth: 560, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {task ? <Text variant="heading">{task.title}</Text> : null}
        <Segmented
          options={[
            { value: 'daily', label: t('repeat.daily') },
            { value: 'weekly', label: t('repeat.weekly') },
            { value: 'monthly', label: t('repeat.monthly') },
          ]}
          value={rule.freq}
          onChange={(freq) => setRule({ ...rule, freq, byDay: freq === 'weekly' ? ['MO'] : freq === 'monthly' ? ['1'] : undefined })}
        />
        {rule.freq === 'weekly' ? (
          <View style={{ gap: space.sm }}>
            <Text variant="label">{t('repeat.on')}</Text>
            <Row style={{ flexWrap: 'wrap' }}>
              {DAYS.map((d) => {
                const on = rule.byDay?.includes(d);
                return <Chip key={d} label={t(`repeat.days.${d}` as TKey)} selected={on} onPress={() => setRule({ ...rule, byDay: on ? (rule.byDay ?? []).filter((x) => x !== d).length ? (rule.byDay ?? []).filter((x) => x !== d) : rule.byDay : [...(rule.byDay ?? []), d] })} />;
              })}
            </Row>
          </View>
        ) : null}
        {rule.freq === 'monthly' ? (
          <View style={{ gap: space.sm }}>
            <Text variant="label">{t('repeat.dayOfMonth')}</Text>
            <Row style={{ flexWrap: 'wrap' }}>
              {['1', '15', '28'].map((d) => (
                <Chip key={d} label={d} selected={rule.byDay?.[0] === d} onPress={() => setRule({ ...rule, byDay: [d] })} />
              ))}
            </Row>
          </View>
        ) : null}
        <View style={{ gap: space.sm }}>
          <Text variant="label">{t('repeat.at')}</Text>
          <Row style={{ flexWrap: 'wrap' }}>
            {['07:30', '08:30', '12:00', '17:00'].map((h) => (
              <Chip key={h} label={h} selected={rule.time === h} onPress={() => setRule({ ...rule, time: h })} />
            ))}
            <Field value={rule.time} onChangeText={(v) => setRule({ ...rule, time: v.slice(0, 5) })} style={{ width: 90 }} accessibilityLabel={t('repeat.at')} />
          </Row>
          <Text variant="caption">{t('repeat.tz', { tz: tz.replace(/_/g, ' ') })}</Text>
        </View>
        <View style={{ gap: 4 }}>
          <Text variant="bodyStrong">{ruleText(rule, locale)}</Text>
          {mid ? <Text variant="caption">{t('repeat.perRun', { n: mid, m: perMonth(rule, mid) })}</Text> : null}
          {plan === 'free' ? <Text variant="caption" color={colors.warn}>{t('repeat.needsPlus')}</Text> : null}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <Button title={t('repeat.save')} icon="repeat" onPress={save} loading={busy} disabled={!validTime} />
      </View>
    </SafeAreaView>
  );
}
