import { router } from 'expo-router';

import { api } from '@/src/api/client';
import type { WorkType } from '@/src/api/contract';
import { OnboardingFrame, OptionCard } from '@/src/components/OnboardingFrame';
import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { Text } from '@/src/ui';
import type { IconName } from '@/src/ui/Icon';

/** ACT-03: one question, four cards, advance on tap. The answer picks Home's starters. */
export default function Need() {
  const { t } = useT();
  const { workType, set } = useSettings();
  const pick = (w: WorkType) => {
    set({ workType: w });
    api.patchMe({ workType: w }).catch(() => {});
    router.push('/onboarding/work');
  };
  const options: [WorkType, IconName, string, string][] = [
    ['research', 'chart', t('onboarding.research'), t('onboarding.researchSub')],
    ['spreadsheets', 'table', t('onboarding.spreadsheets'), t('onboarding.spreadsheetsSub')],
    ['slides', 'slides', t('onboarding.slides'), t('onboarding.slidesSub')],
    ['writing', 'doc', t('onboarding.writing'), t('onboarding.writingSub')],
  ];
  return (
    <OnboardingFrame progress={1 / 3} back={false}>
      <Text variant="title">{t('onboarding.needTitle')}</Text>
      <Text muted>{t('onboarding.needSub')}</Text>
      {options.map(([w, icon, label, detail]) => (
        <OptionCard key={w} icon={icon} label={label} detail={detail} selected={workType === w} onPress={() => pick(w)} />
      ))}
      <Text variant="captionStrong" center onPress={() => pick('other')} style={{ paddingVertical: 8 }}>
        {t('onboarding.other')}
      </Text>
    </OnboardingFrame>
  );
}
