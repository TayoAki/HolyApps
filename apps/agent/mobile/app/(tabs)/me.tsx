import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { confirm, showActions } from '@/src/components/Sheets';
import { config } from '@/src/config';
import { useT } from '@/src/i18n';
import { credits as fmt, shortDate } from '@/src/lib/format';
import { refreshMe, signOut } from '@/src/services/account';
import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Divider, ListRow, ProgressBar, Row, Text } from '@/src/ui';

/** ACC-01: plan and credits on top, then Usage, Invite, Language, Notifications, Data & privacy, Help. */
export default function Me() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const me = useSession((s) => s.me);
  const user = useSession((s) => s.user);
  const appearance = useSettings((s) => s.appearance);
  const set = useSettings((s) => s.set);
  useFocusEffect(
    useCallback(() => {
      void refreshMe();
    }, []),
  );
  const c = me?.credits;
  const plan = me?.plan ?? 'free';
  const monthly = c?.monthlyGrant ?? 0;
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: 140, gap: space.lg, paddingTop: space.md, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        <Text variant="title">{t('me.title')}</Text>
        <View style={[styles.plan, { backgroundColor: colors.ink }]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color={colors.faint} numberOfLines={1}>
                {user?.email ?? ''}
              </Text>
              <Text variant="title" color={colors.bg}>
                {t(`me.plans.${plan}`)}
              </Text>
            </View>
            <Button title={plan === 'free' ? t('me.upgrade') : t('me.manage')} size="md" variant="accent" onPress={() => router.push(plan === 'free' ? '/paywall' : '/subscription')} />
          </Row>
          {c ? (
            <View style={{ gap: 6 }}>
              <Text variant="heading" color={colors.bg}>
                {t('me.balance', { n: fmt(c.balance, locale) })}
              </Text>
              {monthly ? (
                <>
                  <ProgressBar value={c.buckets.monthly / monthly} color={colors.accent} />
                  <Text variant="caption" color={colors.faint}>
                    {t('me.bar', { n: fmt(c.buckets.monthly, locale), total: fmt(monthly, locale), date: c.renewsAt ? shortDate(c.renewsAt, locale) : '—' })}
                  </Text>
                </>
              ) : (
                <Text variant="caption" color={colors.faint}>
                  {t('me.starter', { n: fmt(c.starterLeft, locale) })}
                </Text>
              )}
            </View>
          ) : null}
        </View>

        <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <ListRow icon="sparkles" title={t('me.usage')} onPress={() => router.push('/usage')} />
          <Divider />
          <ListRow icon="gift" title={t('me.invite')} subtitle={t('me.inviteSub')} onPress={() => router.push('/invite')} />
          <Divider />
          <ListRow icon="globe" title={t('me.language')} subtitle={locale === 'zh-Hans' ? '简体中文' : 'English'} onPress={() => router.push('/language')} />
          <Divider />
          <ListRow icon="bell" title={t('me.notifications')} onPress={() => router.push('/notifications')} />
          <Divider />
          <ListRow
            icon="moon"
            title={t('me.appearance')}
            subtitle={t(`me.${appearance}`)}
            onPress={() =>
              showActions(
                (['system', 'light', 'dark'] as const).map((a) => ({ label: t(`me.${a}`), onPress: () => set({ appearance: a }) })),
                t('me.appearance'),
              )
            }
          />
        </View>

        <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <ListRow icon="shield" title={t('me.privacy')} onPress={() => router.push('/privacy')} />
          <Divider />
          <ListRow icon="question" title={t('me.help')} onPress={() => router.push('/help')} />
          <Divider />
          <ListRow icon="doc" title={t('me.terms')} onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)} />
          <Divider />
          <ListRow icon="lock" title={t('me.privacyPolicy')} onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)} />
        </View>

        <Button
          title={t('me.signOut')}
          variant="secondary"
          onPress={() =>
            confirm({
              title: t('me.signOutTitle'),
              message: t('me.signOutBody'),
              confirmLabel: t('me.signOut'),
              onConfirm: async () => {
                await signOut();
                router.replace('/welcome');
              },
            })
          }
        />
        <Text variant="caption" center>
          {t('me.version', { v: config.version })}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  plan: { borderRadius: radius.xl, padding: space.xl, gap: space.lg },
  group: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg },
});
