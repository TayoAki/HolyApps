import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { LedgerItem } from '@/src/api/contract';
import { useT } from '@/src/i18n';
import { credits as fmt, dayKey, relative, shortDate } from '@/src/lib/format';
import { refreshMe } from '@/src/services/account';
import { useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Row, Text, TopBar } from '@/src/ui';

/** ACC-02: balance by source, renew date, and a ledger by day with refunds and grants in green. */
export default function Usage() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const me = useSession((s) => s.me);
  const [items, setItems] = useState<LedgerItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void refreshMe();
    api
      .ledger()
      .then((r) => setItems(r.items))
      .catch((e) => setError(friendlyError(e)));
  }, []);
  const groups = useMemo(() => {
    const out: { key: string; label: string; rows: LedgerItem[] }[] = [];
    for (const it of items ?? []) {
      const k = dayKey(it.at);
      let g = out.find((x) => x.key === k);
      if (!g) {
        const rel = relative(it.at, locale);
        g = { key: k, label: /ago|now|前|刚/.test(rel) ? t('common.today') : rel === t('common.yesterday') ? rel : shortDate(it.at, locale), rows: [] };
        out.push(g);
      }
      g.rows.push(it);
    }
    return out;
  }, [items, locale, t]);
  const c = me?.credits;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <TopBar title={t('usage.title')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge, gap: space.lg, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        {c ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text variant="label">{t('usage.balance')}</Text>
            <Text variant="display">{fmt(c.balance, locale)}</Text>
            <Row style={{ flexWrap: 'wrap' }} gap={space.lg}>
              {c.monthlyGrant ? <Split label={t('usage.monthly')} value={t('usage.ofMonthly', { n: fmt(c.buckets.monthly, locale), total: fmt(c.monthlyGrant, locale) })} /> : null}
              <Split label={t('usage.packs')} value={fmt(c.buckets.packs, locale)} />
              <Split label={t('usage.starter')} value={fmt(c.buckets.starter, locale)} />
              {c.buckets.referral ? <Split label={t('usage.referral')} value={fmt(c.buckets.referral, locale)} /> : null}
            </Row>
            {c.renewsAt ? <Text variant="caption">{t('usage.renews', { date: shortDate(c.renewsAt, locale) })}</Text> : null}
            {c.held ? <Text variant="caption">{t('usage.held', { n: fmt(c.held, locale) })}</Text> : null}
            <Button title={t('usage.getMore')} size="md" variant="secondary" icon="sparkles" onPress={() => router.push('/credits')} />
          </View>
        ) : null}
        <Text variant="caption">{t('usage.howBody')}</Text>
        <Text variant="label">{t('usage.history')}</Text>
        {items === null && !error ? <ActivityIndicator /> : null}
        {error ? <Text color={colors.danger}>{error}</Text> : null}
        {items && !items.length ? <Text muted>{t('usage.empty')}</Text> : null}
        {groups.map((g) => (
          <View key={g.key} style={{ gap: 2 }}>
            <Text variant="captionStrong" color={colors.muted}>
              {g.label}
            </Text>
            {g.rows.map((r) => {
              const green = r.delta > 0 || r.reason === 'refund';
              return (
                <Pressable key={r.id} disabled={!r.taskId} onPress={() => r.taskId && router.push({ pathname: '/task/[id]', params: { id: r.taskId } })} style={[styles.row, { borderBottomColor: colors.line }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text numberOfLines={1}>{r.title}</Text>
                    <Text variant="caption">{t(`usage.reasons.${r.reason}`)}</Text>
                  </View>
                  <Text variant="bodyStrong" color={green ? colors.success : r.reason === 'hold' ? colors.muted : colors.ink} style={{ fontVariant: ['tabular-nums'] }}>
                    {r.delta > 0 ? '+' : r.delta === 0 ? '+' : '−'}
                    {fmt(Math.abs(r.delta), locale)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Split({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text variant="caption">{label}</Text>
      <Text variant="bodyStrong">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
});
