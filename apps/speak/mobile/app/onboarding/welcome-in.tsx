import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { config } from '@/src/config';
import { useT } from '@/src/i18n';
import { addDays, formatDate } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Text } from '@/src/ui';

/** ACT-07 step 6: "You're in" with the reminder date, then the reminder ask (ACT-09). */
export default function WelcomeIn() {
  const { colors } = useTheme();
  const t = useT();
  const { trial } = useLocalSearchParams<{ trial?: string }>();
  const ui = useSettings((s) => s.uiLanguage);
  const start = useSettings((s) => s.trialStartedAt) ?? Date.now();
  const end = formatDate(addDays(new Date(start), config.trialDays).getTime(), ui, { weekday: 'long', month: 'long', day: 'numeric' });
  const remind = formatDate(addDays(new Date(start), config.trialDays - 1).getTime(), ui, { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <OnboardingFrame back={false} footer={<Button title={t('common.continue')} onPress={() => router.replace('/onboarding/reminder')} />}>
      <View style={[styles.hero, { backgroundColor: colors.successSoft }]}>
        <Icon name="checkCircle" size={40} color={colors.success} />
      </View>
      <Text variant="display">{t('pay.inTitle')}</Text>
      <Text style={{ fontSize: 18, lineHeight: 27 }}>{trial === '1' ? t('pay.inBody', { date: end, reminder: remind }) : t('pay.inBodyNoTrial')}</Text>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  hero: { width: 84, height: 84, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: space.huge },
});
