import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/src/i18n';
import { notificationPermission, openSystemSettings, requestAndRegister } from '@/src/services/notifications';
import { space, useTheme } from '@/src/theme';
import { Badge, Button, Text, TopBar } from '@/src/ui';

/** Me → Notifications: the current permission and a way to turn it on (ACT-05). */
export default function NotificationSettings() {
  const { colors } = useTheme();
  const { t } = useT();
  const [state, setState] = useState<'granted' | 'denied' | 'undetermined' | 'unsupported' | null>(null);
  useEffect(() => {
    void notificationPermission().then(setState);
  }, []);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <TopBar title={t('notifications.title')} />
      <View style={{ paddingHorizontal: space.xl, gap: space.lg, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        {state ? <Badge label={state === 'granted' ? t('notifications.on') : t('notifications.off')} tone={state === 'granted' ? 'success' : 'muted'} /> : null}
        <Text>{t('notifications.body')}</Text>
        {Platform.OS === 'web' ? <Text variant="caption">{t('notify.web')}</Text> : null}
        {state === 'undetermined' ? <Button title={t('notifications.turnOn')} icon="bell" onPress={async () => setState((await requestAndRegister()) ? 'granted' : 'denied')} /> : null}
        {state === 'denied' || state === 'granted' ? <Button title={t('notifications.openSettings')} variant="secondary" onPress={openSystemSettings} /> : null}
      </View>
    </SafeAreaView>
  );
}
