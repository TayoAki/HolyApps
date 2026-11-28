import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isSandboxPurchases } from '@/src/config';
import { plural, timeUntil } from '@/src/lib/format';
import { loadOfferings, purchasePack, purchasePlan, useStore, type PackOption } from '@/src/services/purchases';
import { useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Row, Text, toast, TopBar } from '@/src/ui';

/** PAY-02: one sheet that names the exact shortfall. Previews come with plans; packs are seconds. */
export default function TopUp() {
  const { colors } = useTheme();
  const { need, kind } = useLocalSearchParams<{ need?: string; kind?: string; seconds?: string }>();
  const me = useSession((s) => s.me);
  const { plans, packs, loading } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    void loadOfferings();
  }, []);

  const previews = kind === 'previews';
  const short = Number(need) || 0;
  const plusM = plans.find((p) => p.id === 'plus_monthly');
  const plus = me?.catalog.plans.find((p) => p.id === 'plus');
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const buyPack = async (p: PackOption) => {
    setBusy(p.productId);
    setMessage(null);
    const r = await purchasePack(p);
    setBusy(null);
    if (r.result === 'purchased') {
      toast(`Added ${p.seconds} seconds. You have ${r.me?.balance.seconds ?? ''} now.`);
      close();
    } else if (r.message) setMessage(r.message);
  };

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title={previews ? 'More previews' : 'More seconds'} close />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg }}>
        {isSandboxPurchases() ? <Badge label="Sandbox · purchases are simulated" tone="gold" /> : null}
        <View style={{ gap: space.xs }}>
          <Text variant="display">
            {previews ? "You're out of previews for today" : short ? `You need ${plural(short, 'more second')} for this clip.` : 'Get more seconds'}
          </Text>
          <Text muted>
            {previews
              ? `Free previews come back in ${timeUntil(me?.balance.resetsAt)}. Plans include hundreds a month.`
              : `You have ${plural(me?.balance.seconds ?? 0, 'second')}. Seconds you buy never expire.`}
          </Text>
        </View>

        {me?.plan === 'free' ? (
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              if (!plusM) return router.push('/paywall');
              setBusy('plus');
              const r = await purchasePlan(plusM);
              setBusy(null);
              if (r.result === 'purchased') {
                toast(`You have ${plural(r.me?.balance.seconds ?? 0, 'second')}.`);
                close();
              } else if (r.message) setMessage(r.message);
            }}
            style={[styles.plus, { backgroundColor: colors.ink }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="title" color={colors.bg}>
                Plus
              </Text>
              <Text variant="caption" color={colors.bg} style={{ opacity: 0.8 }}>
                {plus?.secondsPerMonth ?? 150} seconds and {plus?.previewsPerMonth ?? 400} previews every month for {plusM?.priceString ?? '$14.99'}
              </Text>
            </View>
            {busy === 'plus' ? <ActivityIndicator color={colors.bg} /> : <Text variant="bodyStrong" color={colors.accent}>Get Plus</Text>}
          </Pressable>
        ) : null}

        {!previews || me?.plan !== 'free' ? (
          <View style={{ gap: space.sm }}>
            <Text variant="label">Seconds packs</Text>
            {loading && !packs.length ? <ActivityIndicator /> : null}
            {packs.map((p) => (
              <Pressable
                key={p.productId}
                testID={`pack-${p.seconds}`}
                accessibilityRole="button"
                accessibilityLabel={`${p.seconds} seconds for ${p.priceString}`}
                onPress={() => buyPack(p)}
                style={[styles.pack, { backgroundColor: colors.surface, borderColor: p.seconds === 120 ? colors.accent : colors.line, borderWidth: p.seconds === 120 ? 2 : StyleSheet.hairlineWidth }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Row gap={space.sm}>
                    <Text variant="title">{p.seconds} s</Text>
                    {p.seconds === 120 ? <Badge label="Best value" /> : null}
                  </Row>
                  <Text variant="caption">{short && p.seconds >= short ? 'Covers this clip' : `About ${Math.round(p.seconds / 6)} six-second clips`}</Text>
                </View>
                {busy === p.productId ? <ActivityIndicator /> : <Text variant="bodyStrong">{p.priceString}</Text>}
              </Pressable>
            ))}
            <Text variant="caption">Seconds you buy never expire and work on any plan. They're used after today's free seconds and your plan's.</Text>
          </View>
        ) : null}
        {message ? <Text color={colors.danger}>{message}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  plus: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  pack: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
});
