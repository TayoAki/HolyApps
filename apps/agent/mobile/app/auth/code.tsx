import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, ApiError, friendlyError } from '@/src/api/client';
import { useT } from '@/src/i18n';
import { completeSignIn } from '@/src/services/account';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Text, TopBar, toast } from '@/src/ui';
import { Field } from '@/src/ui/sheet';

/** ACT-02: a 6-box code with paste support, "Resend in 30 s" and "Use a different email". */
export default function CodeScreen() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(30);
  const [invite, setInvite] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    const id = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(id);
  }, []);

  const verify = async (value: string) => {
    if (value.length !== 6 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await completeSignIn(await api.emailVerify(email, value, locale, invite.trim() || undefined));
      router.dismissAll?.();
      router.replace(res.isNew || !useSettings.getState().onboardingDone ? '/onboarding/need' : '/(tabs)');
    } catch (e) {
      setError(friendlyError(e));
      if (e instanceof ApiError && e.code === 'code_expired') setWait(30);
      setCode('');
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const onChange = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6) void verify(digits);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar />
      <View style={{ flex: 1, paddingHorizontal: space.xl, gap: space.lg, paddingTop: space.lg, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <Text variant="title">{t('auth.codeTitle')}</Text>
        <Text muted>{t('auth.codeBody', { email })}</Text>
        <Pressable onPress={() => input.current?.focus()} accessibilityLabel={t('auth.codeTitle')} style={styles.boxes}>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={[styles.box, { borderColor: i === code.length ? colors.accent : colors.line, backgroundColor: colors.surface }]}>
              <Text style={{ fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{code[i] ?? ''}</Text>
            </View>
          ))}
          <TextInput
            ref={input}
            value={code}
            onChangeText={onChange}
            autoFocus
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={6}
            style={styles.hidden}
            accessibilityLabel={t('auth.codeTitle')}
            testID="code-input"
          />
        </Pressable>
        {error ? <Text color={colors.danger}>{error}</Text> : null}
        <View style={{ gap: space.sm }}>
          <Button
            title={wait ? t('auth.resendIn', { s: wait }) : t('auth.resend')}
            variant="secondary"
            size="md"
            disabled={wait > 0}
            onPress={async () => {
              try {
                await api.emailStart(email, locale);
                setWait(30);
                setError(null);
                toast(t('auth.newCodeSent'));
              } catch (e) {
                toast(friendlyError(e));
              }
            }}
          />
          <Button title={t('auth.differentEmail')} variant="ghost" size="md" onPress={() => router.back()} />
          {showInvite ? (
            <Field value={invite} onChangeText={setInvite} placeholder={t('auth.inviteCode')} autoCapitalize="characters" />
          ) : (
            <Text variant="caption" center onPress={() => setShowInvite(true)}>
              {t('auth.inviteCode')}
            </Text>
          )}
        </View>
      </View>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.md, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <Button title={t('common.continue')} onPress={() => verify(code)} disabled={code.length !== 6} loading={busy} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  box: { flex: 1, aspectRatio: 0.82, maxWidth: 56, borderWidth: 1.5, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
