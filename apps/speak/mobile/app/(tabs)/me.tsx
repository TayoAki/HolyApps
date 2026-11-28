import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { config } from '@/src/config';
import { useT } from '@/src/i18n';
import { formatDate } from '@/src/lib/util';
import { useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Card, Divider, ListRow, Row, Screen, Section, Segmented, Text, Icon } from '@/src/ui';

/** ACC-01 Settings hub: Pro status first, then every place a support ticket would be about. */
export default function Me() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const ent = useEntitlement();
  const date = (ts: number | null) => (ts ? formatDate(ts, s.uiLanguage, { month: 'short', day: 'numeric' }) : '');
  const status = ent.premium ? (ent.inTrial ? t('me.proTrial', { date: date(ent.expiresAt) }) : ent.willRenew ? t('me.proActive', { date: date(ent.expiresAt) }) : t('me.proCancelled', { date: date(ent.expiresAt) })) : t('me.proNone');
  return (
    <Screen>
      <Text variant="display" style={{ marginTop: space.lg }} accessibilityRole="header">
        {t('me.title')}
      </Text>
      <Card tone={ent.premium ? 'accent' : 'surface'} onPress={() => router.push('/settings/subscription')} style={{ marginTop: space.lg }}>
        <Row gap={space.md}>
          <Icon name="star" size={22} color={ent.premium ? colors.accent : colors.gold} />
          <View style={{ flex: 1 }}>
            <Text variant="heading">{t('me.pro')}</Text>
            <Text variant="caption">{status}</Text>
          </View>
          <Icon name="chevronRight" size={14} color={colors.faint} />
        </Row>
      </Card>
      <Section>
        <ListRow icon="chart" title={t('me.progress')} onPress={() => router.push('/progress')} />
        <Divider />
        <ListRow icon="bell" title={t('me.reminders')} onPress={() => router.push('/settings/reminders')} />
        <Divider />
        <ListRow icon="speaker" title={t('me.voice')} onPress={() => router.push('/settings/voice')} />
        <Divider />
        <ListRow icon="globe" title={t('me.languages')} onPress={() => router.push('/settings/languages')} />
        <Divider />
        <ListRow icon="shield" title={t('me.privacy')} onPress={() => router.push('/settings/privacy')} />
        <Divider />
        <ListRow icon="question" title={t('me.help')} onPress={() => router.push('/settings/help')} />
      </Section>
      <Section title={t('me.appearance')}>
        <Segmented
          value={s.appearance}
          onChange={(v) => s.set({ appearance: v })}
          options={[
            { value: 'system', label: t('me.system') },
            { value: 'light', label: t('me.light') },
            { value: 'dark', label: t('me.dark') },
          ]}
        />
      </Section>
      <Section>
        <ListRow title={t('me.terms')} onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)} />
        <Divider />
        <ListRow title={t('me.policy')} onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)} />
      </Section>
      <Text variant="caption" center style={{ marginTop: space.xl }}>
        {t('me.version', { v: config.version })}
      </Text>
    </Screen>
  );
}
