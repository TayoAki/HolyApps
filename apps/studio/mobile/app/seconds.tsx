import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/src/api/client';
import type { Bucket, LedgerEntry, LedgerPage } from '@/src/api/contract';
import { PlanCard } from '@/src/components/PlanCard';
import { fmtDateTime, fmtDay, plural, timeUntil } from '@/src/lib/format';
import { cache } from '@/src/lib/storage';
import { refreshMe, useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Card, Divider, Icon, Row, Section, Text, TopBar } from '@/src/ui';

const BUCKET: Record<Bucket, string> = { free: 'free today', plan: 'plan', purchased: 'bought' };

/** PAY-01: what you have, where it came from, when it resets, and every charge and refund. */
export default function SecondsScreen() {
  const { colors } = useTheme();
  const me = useSession((s) => s.me);
  const offline = useSession((s) => s.offline);
  const [ledger, setLedger] = useState<LedgerPage | null>(cache.get<LedgerPage>('ledger'));
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    void refreshMe();
    try {
      const p = await api.ledger();
      setLedger(p);
      cache.set('ledger', p);
    } catch {
      // cached ledger stays (read-only offline)
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const b = me?.balance;
  const plan = me?.catalog.plans.find((p) => p.id === me?.plan);
  const header = (
    <View style={{ gap: space.lg, paddingBottom: space.md }}>
      <View style={{ gap: 2 }}>
        <Text variant="number" testID="seconds-total">
          {b?.seconds ?? '–'}
        </Text>
        <Text muted>seconds of video{offline ? ' · Offline, last known' : ''}</Text>
      </View>
      <Card>
        <BalanceRow label="Free today" value={`${b?.freeSecondsToday ?? 0} s`} note={`refreshes in ${timeUntil(b?.resetsAt)}`} />
        <Divider />
        <BalanceRow
          label={me?.plan === 'free' ? 'Plan' : me?.plan === 'pro' ? 'Pro' : 'Plus'}
          value={me?.plan === 'free' ? '–' : `${b?.planSeconds ?? 0} of ${plan?.secondsPerMonth ?? 0}`}
          note={me?.plan === 'free' ? 'no plan' : `resets ${fmtDay(b?.planResetsAt)}`}
        />
        <Divider />
        <BalanceRow label="Bought" value={`${b?.purchasedSeconds ?? 0} s`} note="never expire" />
        <Text variant="caption" style={{ marginTop: space.xs }}>
          Used in this order: free, plan, bought.
        </Text>
      </Card>
      <Card>
        <BalanceRow label="Previews today" value={`${b?.previewsToday ?? 0}`} note={`refresh in ${timeUntil(b?.resetsAt)}`} />
        <Divider />
        <BalanceRow label="Plan previews" value={me?.plan === 'free' ? '–' : `${b?.planPreviews ?? 0} of ${plan?.previewsPerMonth ?? 0}`} note={me?.plan === 'free' ? 'no plan' : `reset ${fmtDay(b?.planResetsAt)}`} />
        <Divider />
        <BalanceRow
          label="Miss refunds"
          value={`${b?.missRefundsLeft ?? 0} of ${b?.missRefundsCap ?? 0}`}
          note={me?.plan === 'free' ? 'a week' : 'this period'}
        />
        {me?.missCapNote ? <Text variant="caption" color={colors.danger}>{me.missCapNote}</Text> : null}
      </Card>
      <PlanCard />
      <Button title="Get more seconds" onPress={() => router.push('/topup')} testID="get-more-seconds" />
      <Section title="Ledger">
        <Text variant="caption">Every charge, refund, grant and purchase. Refunds are new lines; charges are never edited.</Text>
      </Section>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="Seconds" />
      <FlatList
        data={ledger?.entries ?? []}
        keyExtractor={(e) => e.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge }}
        ItemSeparatorComponent={Divider}
        renderItem={({ item }) => <LedgerRow e={item} />}
        ListEmptyComponent={ledger ? <Text muted>Nothing here yet. Your first clip will show up here with its cost.</Text> : <ActivityIndicator />}
        onEndReached={async () => {
          if (!ledger?.nextCursor || loadingMore) return;
          setLoadingMore(true);
          const more = await api.ledger(ledger.nextCursor).catch(() => null);
          if (more) setLedger({ entries: [...ledger.entries, ...more.entries], ...(more.nextCursor ? { nextCursor: more.nextCursor } : {}) });
          setLoadingMore(false);
        }}
      />
    </SafeAreaView>
  );
}

function BalanceRow({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
      <View style={{ gap: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="caption">{note}</Text>
      </View>
      <Text variant="title">{value}</Text>
    </Row>
  );
}

function LedgerRow({ e }: { e: LedgerEntry }) {
  const { colors } = useTheme();
  const unit = e.seconds !== 0 ? 's' : 'previews';
  const amount = e.seconds !== 0 ? e.seconds : e.previews;
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  const parts = e.parts.length > 1 ? e.parts.map((p) => `${Math.abs(p.seconds || p.previews)} ${BUCKET[p.bucket]}`).join(' · ') : BUCKET[e.bucket];
  const icon = e.kind === 'refund' ? 'refund' : e.kind === 'charge' ? 'video' : e.kind === 'purchase' ? 'card' : e.kind === 'expire' ? 'clock' : 'sparkles';
  return (
    <Row gap={space.md} style={{ paddingVertical: space.md }} testID={`ledger-${e.kind}`}>
      <View style={[styles.thumb, { backgroundColor: colors.surface2 }]}>
        {e.thumbUrl ? <Image source={{ uri: e.thumbUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name={icon} size={16} color={colors.muted} />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={2}>{e.label}</Text>
        <Text variant="caption">
          {fmtDateTime(e.at)} · {parts}
        </Text>
      </View>
      <Text variant="bodyStrong" color={amount > 0 ? colors.free : colors.ink}>
        {sign}
        {Math.abs(amount)} {unit === 's' ? 's' : Math.abs(amount) === 1 ? 'preview' : 'previews'}
      </Text>
    </Row>
  );
}

export { plural };

const styles = StyleSheet.create({
  thumb: { width: 36, height: 48, borderRadius: radius.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
