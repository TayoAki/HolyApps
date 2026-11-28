import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { Schedule } from '@/src/api/contract';
import { useT } from '@/src/i18n';
import { relative, ruleText, shortDate, time } from '@/src/lib/format';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, EmptyState, Icon, Row, Text, toast } from '@/src/ui';

/** AUTO-02: each schedule with its rule, next run, last result and a pause toggle. */
export default function Repeat() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const [items, setItems] = useState<Schedule[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setItems((await api.schedules()).items);
      setError(null);
    } catch (e) {
      setError(friendlyError(e));
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const toggle = async (s: Schedule) => {
    try {
      const { schedule } = await api.patchSchedule(s.id, { paused: !s.paused });
      setItems((list) => list?.map((x) => (x.id === s.id ? schedule : x)) ?? null);
    } catch (e) {
      if ((e as { code?: string }).code === 'plan_required') router.push({ pathname: '/paywall', params: { reason: 'repeat' } });
      else toast(friendlyError(e));
    }
  };
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: 140, gap: space.md, paddingTop: space.md, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        <Text variant="title">{t('repeat.title')}</Text>
        {error && !items ? <EmptyState icon="cloud" title={t('common.error')} body={error} actions={<Button title={t('common.tryAgain')} variant="secondary" onPress={load} />} /> : null}
        {items && !items.length ? <EmptyState icon="repeat" title={t('repeat.emptyTitle')} body={t('repeat.emptyBody')} /> : null}
        {items?.map((s) => (
          <Pressable key={s.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/schedule/[id]', params: { id: s.id } })} style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{s.title}</Text>
                <Text variant="caption">{ruleText(s.rule, locale)}</Text>
              </View>
              <Switch value={!s.paused} onValueChange={() => toggle(s)} accessibilityLabel={s.paused ? t('repeat.paused') : t('repeat.title')} />
            </Row>
            <Row style={{ flexWrap: 'wrap' }}>
              {s.paused ? <Badge label={s.pausedReason === 'plan' ? t('repeat.pausedPlan') : t('repeat.paused')} tone="muted" /> : s.nextRunAt ? <Text variant="caption">{t('repeat.next', { when: `${shortDate(s.nextRunAt, locale)} ${time(s.nextRunAt, locale)}` })}</Text> : null}
              {s.lastRun ? (
                <Row gap={4}>
                  <Icon name={s.lastRun.status === 'done' ? 'checkCircle' : s.lastRun.status === 'failed' ? 'warning' : 'clock'} size={13} color={s.lastRun.status === 'done' ? colors.success : s.lastRun.status === 'failed' ? colors.danger : colors.muted} />
                  <Text variant="caption">
                    {t('repeat.last')} · {relative(s.lastRun.at, locale)}
                  </Text>
                </Row>
              ) : null}
            </Row>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
});
