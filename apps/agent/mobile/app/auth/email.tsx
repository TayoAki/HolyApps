import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Text, TopBar } from '@/src/ui';
import { Field } from '@/src/ui/sheet';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** ACT-02 email: one field and "Send code". */
export default function EmailScreen() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const last = useSettings((s) => s.lastEmail);
  const set = useSettings((s) => s.set);
  const [email, setEmail] = useState(last);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = EMAIL.test(email.trim());
  const send = async () => {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await api.emailStart(email.trim(), locale);
      set({ lastEmail: email.trim() });
      router.push({ pathname: '/auth/code', params: { email: email.trim() } });
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, paddingHorizontal: space.xl, gap: space.lg, paddingTop: space.lg, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          <Text variant="title">{t('auth.emailTitle')}</Text>
          <Text muted>{t('auth.emailBody')}</Text>
          <Field
            value={email}
            onChangeText={setEmail}
            placeholder={t('auth.emailPlaceholder')}
            autoFocus
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={send}
            accessibilityLabel={t('auth.emailTitle')}
          />
          {error ? <Text color={colors.danger}>{error}</Text> : null}
        </View>
        <View style={{ paddingHorizontal: space.xl, paddingBottom: space.md, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          <Button title={t('auth.sendCode')} onPress={send} disabled={!valid} loading={busy} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
