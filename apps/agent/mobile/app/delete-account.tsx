import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import { useT } from '@/src/i18n';
import { signOut } from '@/src/services/account';
import { openManageSubscription } from '@/src/services/purchases';
import { useSession } from '@/src/store/session';
import { space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text, TopBar, toast } from '@/src/ui';
import { Field } from '@/src/ui/sheet';

/** ACC-05: lists what is deleted, says the store subscription is separate, and asks for DELETE. */
export default function DeleteAccount() {
  const { colors } = useTheme();
  const { t } = useT();
  const plan = useSession((s) => s.me?.plan ?? 'free');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar close />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.md, maxWidth: 560, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <Text variant="title">{t('deleteAccount.title')}</Text>
        <Text muted>{t('deleteAccount.body')}</Text>
        <View style={{ gap: 6 }}>
          {t('deleteAccount.items')
            .split('\n')
            .map((line) => (
              <Row key={line}>
                <Icon name="close" size={13} color={colors.danger} />
                <Text>{line}</Text>
              </Row>
            ))}
        </View>
        {plan !== 'free' ? (
          <View style={{ gap: space.sm, backgroundColor: colors.warnSoft, padding: space.md, borderRadius: 14 }}>
            <Text color={colors.warn}>{t('deleteAccount.subscription')}</Text>
            <Button title={t('deleteAccount.cancelSub')} size="md" variant="secondary" onPress={() => void openManageSubscription()} />
          </View>
        ) : (
          <Text variant="caption">{t('deleteAccount.subscription')}</Text>
        )}
        <Text variant="label">{t('deleteAccount.type')}</Text>
        <Field value={typed} onChangeText={setTyped} placeholder="DELETE" autoCapitalize="characters" autoCorrect={false} accessibilityLabel={t('deleteAccount.type')} />
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <Button
          title={t('deleteAccount.confirm')}
          variant="danger"
          disabled={typed.trim() !== 'DELETE'}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await api.deleteMe();
              await signOut();
              toast(t('deleteAccount.done'));
              router.replace('/welcome');
            } catch (e) {
              toast(friendlyError(e));
            } finally {
              setBusy(false);
            }
          }}
        />
      </View>
    </SafeAreaView>
  );
}
