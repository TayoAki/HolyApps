import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/src/api/client';
import { Clip } from '@/src/components/Clip';
import { config, isSandboxPurchases } from '@/src/config';
import { plural } from '@/src/lib/format';
import { loadOfferings, purchasePack, purchasePlan, restore, useStore, type PlanOption } from '@/src/services/purchases';
import { useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, IconButton, Row, Text, toast } from '@/src/ui';

const WELCOME_CLIP = require('@/assets/welcome/welcome.mp4');

/**
 * ACT-04: plans priced in seconds of video and previews, not credits. Numbers come from the
 * server's plan table (/v1/me catalog), prices from the store. Free stays a visible choice.
 */
export default function Paywall() {
  const { colors } = useTheme();
  const { reason } = useLocalSearchParams<{ reason?: string; from?: string }>();
  const me = useSession((s) => s.me);
  const { plans, packs, loading, error } = useStore();
  const [pick, setPick] = useState<'plus' | 'pro'>(me?.plan === 'plus' ? 'pro' : 'plus');
  const [yearly, setYearly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [lastClip, setLastClip] = useState<string | null>(null);

  useEffect(() => {
    void loadOfferings();
    api
      .library({ filter: 'video' })
      .then((p) => setLastClip(p.items.find((i) => i.status === 'ready' && i.mediaUrl)?.mediaUrl ?? null))
      .catch(() => {});
  }, []);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const cat = me?.catalog;
  const plusRules = cat?.plans.find((p) => p.id === 'plus');
  const proRules = cat?.plans.find((p) => p.id === 'pro');
  const plusM = plans.find((p) => p.id === 'plus_monthly');
  const plusY = plans.find((p) => p.id === 'plus_annual');
  const proM = plans.find((p) => p.id === 'pro_monthly');
  const savePct = plusM && plusY ? Math.round((1 - plusY.price / (plusM.price * 12)) * 100) : 0;
  const perSecond = plusM && plusRules ? plusM.price / plusRules.secondsPerMonth : 0;
  const alreadyPlus = me?.plan === 'plus';
  const alreadyPro = me?.plan === 'pro';
  const chosen: PlanOption | undefined = pick === 'pro' ? proM : yearly ? plusY : plusM;

  const buy = async () => {
    if (!chosen) return;
    setBusy(true);
    setMessage(null);
    const res = await purchasePlan(chosen);
    setBusy(false);
    if (res.result === 'purchased') {
      toast(`You have ${plural(res.me?.balance.seconds ?? 0, 'second')}.`);
      close();
    } else if (res.result === 'pending' || res.result === 'failed') setMessage(res.message ?? 'The purchase did not go through. You were not charged.');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.md, height: 48 }}>
        <IconButton name="close" label="Close" onPress={close} color={colors.muted} />
        <Text
          variant="captionStrong"
          color={colors.muted}
          accessibilityRole="button"
          onPress={async () => {
            setBusy(true);
            const r = await restore();
            setBusy(false);
            if (r === 'restored') close();
            else toast(r === 'none' ? 'No active plan found for this account.' : 'Restore failed. Check your connection and try again.');
          }}>
          Restore
        </Text>
      </Row>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg }}>
        {isSandboxPurchases() ? <Badge label="Sandbox · purchases are simulated" tone="gold" /> : null}
        <Row gap={space.md}>
          <View style={[styles.clip, { backgroundColor: colors.surface2 }]}>
            <Clip uri={lastClip ?? WELCOME_CLIP} style={{ flex: 1 }} rounded={false} />
          </View>
          <View style={{ flex: 1, gap: space.xs }}>
            <Text variant="display">Make more like this.</Text>
            <Text muted>{reason ? reason : 'Pay in seconds of video. The price is always on the button.'}</Text>
          </View>
        </Row>

        {loading && !plans.length ? (
          <ActivityIndicator />
        ) : error && !plans.length ? (
          <View style={{ gap: space.sm }}>
            <Text muted>Prices didn't load. {error}</Text>
            <Button title="Try again" variant="secondary" onPress={() => loadOfferings()} />
          </View>
        ) : (
          <View style={{ gap: space.md }} accessibilityRole="radiogroup">
            {!alreadyPlus && !alreadyPro ? (
              <PlanCard
                testID="plan-plus"
                selected={pick === 'plus'}
                onPress={() => setPick('plus')}
                name="Plus"
                price={yearly ? `${plusY?.priceString ?? '$99.99'}/year` : `${plusM?.priceString ?? '$14.99'}/month`}
                lines={[
                  `${plusRules?.secondsPerMonth ?? 150} seconds of video a month`,
                  `${(plusRules?.previewsPerMonth ?? 400).toLocaleString()} previews`,
                  'Clean exports, no mark',
                  `Clips up to ${plusRules?.maxDurationS ?? 10} s`,
                  `${plusRules?.missRefundsPerMonth ?? 5} misses refunded a month`,
                ]}
                footer={
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text variant="caption" style={{ flex: 1 }}>
                      Pay yearly: {plusY?.priceString ?? '$99.99'}
                      {savePct ? ` (save ${savePct}%)` : ''}
                    </Text>
                    <Switch trackColor={{ true: colors.free, false: colors.line }} thumbColor="#FFFFFF" value={yearly} onValueChange={(v) => { setYearly(v); setPick('plus'); }} accessibilityLabel="Pay yearly" />
                  </Row>
                }
              />
            ) : null}
            {!alreadyPro ? (
              <PlanCard
                testID="plan-pro"
                selected={pick === 'pro'}
                onPress={() => setPick('pro')}
                name="Pro"
                price={`${proM?.priceString ?? '$34.99'}/month`}
                lines={[
                  `${proRules?.secondsPerMonth ?? 400} seconds of video a month`,
                  `${(proRules?.previewsPerMonth ?? 1000).toLocaleString()} previews`,
                  'Best quality (3 seconds per second)',
                  `${proRules?.missRefundsPerMonth ?? 15} misses refunded a month`,
                ]}
              />
            ) : (
              <Text muted>You're on Pro. Top up with seconds that never expire:</Text>
            )}
            <Text variant="caption">
              {perSecond ? `About $${perSecond.toFixed(2)} per second on Plus. ` : ''}Seconds you don't use reset on renewal. Bought seconds never expire.
            </Text>
            {alreadyPlus || alreadyPro ? (
              <View style={{ gap: space.sm }}>
                <Text variant="label">Seconds packs</Text>
                {packs.map((p) => (
                  <Button key={p.productId} title={`${p.seconds} seconds · ${p.priceString}`} variant="secondary" onPress={async () => { setBusy(true); const r = await purchasePack(p); setBusy(false); if (r.result === 'purchased') { toast(`Added ${p.seconds} seconds.`); close(); } else if (r.message) setMessage(r.message); }} />
                ))}
              </View>
            ) : null}
          </View>
        )}

        {/* Google Photos pattern: Free stays a visible, honest choice. */}
        {!alreadyPlus && !alreadyPro ? (
          <View style={[styles.free, { borderColor: colors.line }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">Keep using Free</Text>
              <Text variant="caption">
                {cat?.free.secondsPerDay ?? 4} seconds and {cat?.free.previewsPerDay ?? 8} previews a day, small mark on exports
              </Text>
            </View>
            <Button title="Keep Free" size="md" variant="secondary" onPress={close} testID="keep-free" />
          </View>
        ) : null}
        {message ? <Text color={colors.danger}>{message}</Text> : null}
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingTop: space.sm }}>
        {!alreadyPro ? <Button title={`Continue with ${pick === 'pro' ? 'Pro' : 'Plus'}`} loading={busy} disabled={!chosen} onPress={buy} testID="paywall-continue" /> : null}
        <Row style={{ justifyContent: 'center', flexWrap: 'wrap' }} gap={space.md}>
          <Text variant="caption" onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)}>
            Terms
          </Text>
          <Text variant="caption" onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)}>
            Privacy
          </Text>
          <Text variant="caption">Cancel anytime in Me, Plan</Text>
        </Row>
      </View>
    </SafeAreaView>
  );
}

function PlanCard({ name, price, lines, selected, onPress, footer, testID }: { name: string; price: string; lines: string[]; selected: boolean; onPress: () => void; footer?: React.ReactNode; testID?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: selected ? colors.accent : colors.line, borderWidth: selected ? 2 : StyleSheet.hairlineWidth }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="title">{name}</Text>
        <Text variant="bodyStrong">{price}</Text>
      </Row>
      {lines.map((l) => (
        <Row key={l} gap={space.sm}>
          <Icon name="check" size={14} color={selected ? colors.accent : colors.muted} />
          <Text variant="caption" color={colors.ink} style={{ flex: 1 }}>
            {l}
          </Text>
        </Row>
      ))}
      {footer}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  clip: { width: 96, height: 150, borderRadius: radius.md, overflow: 'hidden' },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  free: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed' },
});
