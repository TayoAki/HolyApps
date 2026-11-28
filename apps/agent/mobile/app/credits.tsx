import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/src/i18n';
import { credits as fmt } from '@/src/lib/format';
import { loadPlans, purchase, usePlans } from '@/src/services/purchases';
import { useComposer } from '@/src/store/composer';
import { useSession } from '@/src/store/session';
import { space, useTheme } from '@/src/theme';
import { Text, TopBar, toast } from '@/src/ui';
import { OptionRow } from '@/src/ui/sheet';

/** ACC-03: "This task needs ~45 credits. You have 20." Plans in order, the pack, and Fast when it fits. */
export default function OutOfCredits() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const { need, fast } = useLocalSearchParams<{ need?: string; fast?: string }>();
  const me = useSession((s) => s.me);
  const plans = usePlans((s) => s.plans);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void loadPlans('out_of_credits');
  }, []);
  const balance = Math.max(0, me?.credits.balance ?? 0);
  const plan = me?.plan ?? 'free';
  const pack = plans.find((p) => p.id === 'credits_600');
  const plus = plans.find((p) => p.id === 'plus_monthly');
  const pro = plans.find((p) => p.id === 'pro_monthly');
  const fastN = Number(fast || 0);
  const buyPack = async () => {
    if (!pack) return;
    setBusy(true);
    const r = await purchase(pack);
    setBusy(false);
    if (r.result === 'purchased') {
      toast(t('credits.bought', { n: fmt(600, locale) }));
      router.back();
    } else if (r.result === 'failed') toast(t('paywall.failed'));
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar close />
      <View style={{ paddingHorizontal: space.xl, gap: space.md, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <Text variant="title">{need ? t('credits.title', { n: fmt(Number(need), locale) }) : t('credits.titleGeneric')}</Text>
        <Text muted>{t('credits.have', { n: fmt(balance, locale) })}</Text>
        {plan === 'free' && plus ? <OptionRow icon="bolt" title={t('credits.plus', { price: plus.priceString })} onPress={() => router.replace({ pathname: '/paywall', params: { tier: 'plus' } })} /> : null}
        {plan !== 'pro' && pro ? <OptionRow icon="star" title={t('credits.pro', { price: pro.priceString })} onPress={() => router.replace({ pathname: '/paywall', params: { tier: 'pro' } })} /> : null}
        {pack ? <OptionRow icon="sparkles" title={t('credits.pack', { price: pack.priceString })} subtitle={t('credits.packSub')} onPress={buyPack} disabled={busy} /> : null}
        {fastN > 0 && fastN <= balance ? (
          <OptionRow
            icon="bolt"
            title={t('credits.fast', { n: fmt(fastN, locale) })}
            subtitle={t('credits.fastSub')}
            onPress={() => {
              useComposer.getState().setMode('fast');
              router.back();
            }}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}
