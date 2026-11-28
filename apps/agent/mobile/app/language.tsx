import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/src/api/client';
import type { Locale } from '@/src/api/contract';
import { useT } from '@/src/i18n';
import { refreshMe } from '@/src/services/account';
import { useSettings } from '@/src/store/settings';
import { useTemplates } from '@/src/store/templates';
import { space, useTheme } from '@/src/theme';
import { Icon, Text, TopBar } from '@/src/ui';
import { OptionRow } from '@/src/ui/sheet';

/** ACT-08: English or 简体中文, saved on the device and the account (templates follow). */
export default function Language() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const set = useSettings((s) => s.set);
  const workType = useSettings((s) => s.workType);
  const pick = (l: Locale) => {
    set({ locale: l });
    api.patchMe({ locale: l }).then(() => refreshMe()).catch(() => {});
    void useTemplates.getState().load(l, workType);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <TopBar title={t('language.title')} />
      <View style={{ paddingHorizontal: space.xl, gap: space.md, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        {(['en', 'zh-Hans'] as Locale[]).map((l) => (
          <OptionRow key={l} title={l === 'en' ? t('language.en') : t('language.zh')} selected={locale === l} onPress={() => pick(l)} right={locale === l ? <Icon name="check" size={16} color={colors.accent} /> : undefined} />
        ))}
        <Text variant="caption">{t('language.note')}</Text>
      </View>
    </SafeAreaView>
  );
}
