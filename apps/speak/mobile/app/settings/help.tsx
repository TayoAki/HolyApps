import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { config } from '@/src/config';
import { useT, type StringKey } from '@/src/i18n';
import { space, useTheme } from '@/src/theme';
import { Divider, Icon, ListRow, Screen, Section, Text, TopBar } from '@/src/ui';

/** ACC-06 Help: report a problem with a conversation, a short FAQ in their language, email. */
export default function Help() {
  const { colors } = useTheme();
  const t = useT();
  const [open, setOpen] = useState<number | null>(1);
  return (
    <Screen edges={['top', 'bottom']} padded={false}>
      <TopBar title={t('help.title')} />
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.xl }}>
        <ListRow icon="hand" title={t('help.report')} onPress={() => router.push('/settings/report')} />
        <Divider />
        <ListRow icon="mail" title={t('help.email')} subtitle={config.supportEmail} onPress={() => Linking.openURL(`mailto:${config.supportEmail}`)} />
        <Section title={t('help.faq')}>
          {[1, 2, 3, 4].map((n) => (
            <View key={n} style={{ gap: space.xs }}>
              <Pressable accessibilityRole="button" onPress={() => setOpen(open === n ? null : n)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm }}>
                <Text variant="bodyStrong" style={{ flex: 1 }}>
                  {t(`help.q${n}` as StringKey)}
                </Text>
                <Icon name={open === n ? 'chevronUp' : 'chevronDown'} size={14} color={colors.muted} />
              </Pressable>
              {open === n ? <Text muted>{t(`help.a${n}` as StringKey)}</Text> : null}
              <Divider />
            </View>
          ))}
        </Section>
      </View>
    </Screen>
  );
}
