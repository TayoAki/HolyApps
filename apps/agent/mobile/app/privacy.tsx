import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import { confirm } from '@/src/components/Sheets';
import { useT } from '@/src/i18n';
import { refreshMe } from '@/src/services/account';
import { openUrl } from '@/src/services/share';
import { useSession } from '@/src/store/session';
import { useTasks } from '@/src/store/tasks';
import { radius, space, useTheme } from '@/src/theme';
import { Chip, Divider, Icon, ListRow, Row, Text, TopBar, toast } from '@/src/ui';

/** ACC-05: where files go, download my data, auto-delete, delete all, delete account. */
export default function Privacy() {
  const { colors } = useTheme();
  const { t } = useT();
  const prefs = useSession((s) => s.me?.prefs);
  const [busy, setBusy] = useState(false);
  const setAuto = async (d: 30 | 90 | null) => {
    try {
      await api.patchMe({ prefs: { autoDeleteDays: d } });
      void refreshMe();
    } catch (e) {
      toast(friendlyError(e));
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <TopBar title={t('privacy.title')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge, gap: space.lg, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        <View style={[styles.card, { backgroundColor: colors.accentSoft }]}>
          <Icon name="shield" size={20} color={colors.accent} />
          <Text>{t('privacy.card')}</Text>
        </View>
        <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <ListRow
            icon="download"
            title={t('privacy.download')}
            subtitle={busy ? t('common.loading') : t('privacy.downloadSub')}
            onPress={async () => {
              setBusy(true);
              try {
                const { url } = await api.exportData();
                toast(t('privacy.downloadReady'));
                await openUrl(url);
              } catch (e) {
                toast(friendlyError(e));
              } finally {
                setBusy(false);
              }
            }}
          />
          <Divider />
          <View style={{ paddingVertical: space.md, gap: space.sm }}>
            <Text>{t('privacy.autoDelete')}</Text>
            <Row>
              {([30, 90, null] as const).map((d) => (
                <Chip key={String(d)} label={d === 30 ? t('privacy.days30') : d === 90 ? t('privacy.days90') : t('privacy.never')} selected={(prefs?.autoDeleteDays ?? null) === d} onPress={() => setAuto(d)} />
              ))}
            </Row>
          </View>
        </View>
        <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <ListRow
            icon="trash"
            title={t('privacy.deleteAll')}
            destructive
            onPress={() =>
              confirm({
                title: t('privacy.deleteAllTitle'),
                message: t('privacy.deleteAllBody'),
                confirmLabel: t('common.delete'),
                onConfirm: async () => {
                  try {
                    await api.deleteData();
                    useTasks.getState().clear();
                    toast(t('privacy.deleteAllDone'));
                  } catch (e) {
                    toast(friendlyError(e));
                  }
                },
              })
            }
          />
          <Divider />
          <ListRow icon="close" title={t('privacy.deleteAccount')} destructive onPress={() => router.push('/delete-account')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  group: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg },
});
