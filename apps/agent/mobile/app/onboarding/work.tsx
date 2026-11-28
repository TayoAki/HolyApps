import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@/src/api/client';
import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { useT, type TKey } from '@/src/i18n';
import { space } from '@/src/theme';
import { Button, Chip, Text } from '@/src/ui';

const ROLES = ['sales', 'consulting', 'realestate', 'recruiting', 'marketing', 'student', 'operations', 'other'] as const;

/** ACT-03, optional second screen: work chips, used only to rank templates. Skippable. */
export default function Work() {
  const { t } = useT();
  const [role, setRole] = useState<string | null>(null);
  const next = (r: string | null) => {
    if (r) api.patchMe({ workRole: r }).catch(() => {});
    router.push('/onboarding/how');
  };
  return (
    <OnboardingFrame
      progress={2 / 3}
      footer={
        <>
          <Button title={t('common.continue')} onPress={() => next(role)} disabled={!role} />
          <Button title={t('common.skip')} variant="ghost" onPress={() => next(null)} />
        </>
      }>
      <Text variant="title">{t('onboarding.workTitle')}</Text>
      <Text muted>{t('onboarding.workSub')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {ROLES.map((r) => (
          <Chip key={r} label={t(`onboarding.roles.${r}` as TKey)} selected={role === r} onPress={() => setRole(r)} />
        ))}
      </View>
    </OnboardingFrame>
  );
}
