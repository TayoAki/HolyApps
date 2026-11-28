import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { Portrait } from '@/src/components/common';
import { config } from '@/src/config';
import { nativeNameInUi } from '@/src/content/languages';
import { useT } from '@/src/i18n';
import { refreshUsage, useUsage } from '@/src/services/usage';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text } from '@/src/ui';

/**
 * ACT-05 Free first conversation: before any price or account. The pharmacy scene is scripted
 * to create one natural freeze, so most people meet the lifeline in the first minute.
 */
export default function FirstConversation() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const usage = useUsage((u) => u.usage);
  useEffect(() => {
    refreshUsage().catch(() => {});
  }, []);
  const used = s.trialConversationUsed || usage?.trialConversationUsed;
  const lang = nativeNameInUi(s.nativeLanguage, s.uiLanguage);

  if (used)
    return (
      <OnboardingFrame progress={0.7} footer={<Button title={t('common.continue')} onPress={() => router.replace('/onboarding/plan')} />}>
        <View style={[styles.card, { backgroundColor: colors.accentSoft, marginTop: space.xxl }]}>
          <Icon name="face" size={28} color={colors.accent} />
          <Text variant="title">{t('first.welcomeBack')}</Text>
        </View>
      </OnboardingFrame>
    );

  return (
    <OnboardingFrame
      progress={0.7}
      footer={
        <>
          <Button
            title={t('first.start')}
            icon="mic"
            onPress={() => router.push({ pathname: '/conversation', params: { kind: 'trial', scenarioId: config.trialScenarioId, from: 'onboarding' } })}
          />
          <Button title={t('first.skip')} variant="ghost" size="md" onPress={() => router.push('/onboarding/plan')} />
        </>
      }>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth, marginTop: space.lg }]}>
        <Row gap={space.md}>
          <Portrait characterId="ana" size={56} />
          <View style={{ flex: 1 }}>
            <Text variant="heading">{t('welcome.partner')}</Text>
            <Text variant="caption">{t('first.free')}</Text>
          </View>
        </Row>
      </View>
      <Text variant="title">{t('first.title')}</Text>
      <Text style={{ fontSize: 18, lineHeight: 27 }}>{t('first.body', { lang })}</Text>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: space.xl, gap: space.md },
});
