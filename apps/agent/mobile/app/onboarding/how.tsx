import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text } from '@/src/ui';
import type { IconName } from '@/src/ui/Icon';

/** ACT-04: three facts before trusting an agent with work, and the privacy line. */
export default function How() {
  const { colors } = useTheme();
  const { t } = useT();
  const set = useSettings((s) => s.set);
  const rows: [IconName, string, string][] = [
    ['cloud', t('onboarding.cloudTitle'), t('onboarding.cloudBody')],
    ['shield', t('onboarding.askTitle'), t('onboarding.askBody')],
    ['sparkles', t('onboarding.priceTitle'), t('onboarding.priceBody')],
  ];
  const done = () => {
    set({ onboardingDone: true });
    router.replace('/(tabs)');
  };
  return (
    <OnboardingFrame progress={1} footer={<Button title={t('common.gotIt')} onPress={done} />}>
      <Text variant="title">{t('onboarding.howTitle')}</Text>
      <View style={{ gap: space.xl, marginTop: space.sm }}>
        {rows.map(([icon, title, body]) => (
          <Row key={title} gap={space.lg} style={{ alignItems: 'flex-start' }}>
            <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
              <Icon name={icon} size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{title}</Text>
              <Text muted>{body}</Text>
            </View>
          </Row>
        ))}
      </View>
      <View style={[styles.privacy, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Icon name="lock" size={14} color={colors.muted} />
        <Text variant="caption" style={{ flex: 1 }}>
          {t('onboarding.privacyLine')}{' '}
          <Text variant="captionStrong" color={colors.accent} onPress={() => router.push('/privacy')}>
            {t('onboarding.privacyLink')}
          </Text>
        </Text>
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  privacy: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: space.md, marginTop: space.lg },
});
