import * as AppleAuthentication from 'expo-apple-authentication';
import * as Google from 'expo-auth-session/providers/google';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, api, friendlyError } from '@/src/api/client';
import type { AuthResponse } from '@/src/api/contract';
import { config } from '@/src/config';
import { plural } from '@/src/lib/format';
import { initPurchases } from '@/src/services/purchases';
import { applyAuth, getAnonymousToken, useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text, toast, TopBar } from '@/src/ui';

WebBrowser.maybeCompleteAuthSession();

/** ACT-05: framed as sync, after use. Apple first, then Google and email. Merges the anonymous account. */
export default function SignIn() {
  const { colors } = useTheme();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const me = useSession((s) => s.me);
  const [step, setStep] = useState<'pick' | 'email' | 'code'>('pick');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const googleConfigured = !!(Platform.select({ ios: config.google.iosClientId, android: config.google.androidClientId, default: config.google.webClientId }));

  const done = async (res: AuthResponse) => {
    const next = await applyAuth(res);
    await initPurchases(next?.userId ?? res.userId);
    if (res.merged) toast(`Added ${plural(res.merged.clips, 'clip')} and ${plural(res.merged.seconds, 'second')}.`);
    else toast('Signed in. Your clips and seconds are saved to your account.');
    if (from === 'welcome') {
      useSettings.getState().set({ onboardingDone: true });
      router.replace('/');
    } else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const apple = async () => {
    setError(null);
    if (Platform.OS !== 'ios') {
      setError('Sign in with Apple works in the iPhone app. Use email here.');
      return;
    }
    try {
      setBusy('apple');
      const cred = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL] });
      if (!cred.identityToken) throw new Error('No identity token');
      await done(await api.apple(cred.identityToken, getAnonymousToken()));
    } catch (e) {
      if ((e as { code?: string }).code !== 'ERR_REQUEST_CANCELED') setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  const sendCode = async () => {
    setError(null);
    setBusy('email');
    try {
      const r = await api.emailStart(email.trim());
      setDevCode(r.devCode ?? null);
      setStep('code');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : friendlyError(e));
    }
    setBusy(null);
  };

  const verify = async () => {
    setError(null);
    setBusy('code');
    try {
      await done(await api.emailVerify(email.trim(), code.trim(), getAnonymousToken()));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : friendlyError(e));
    }
    setBusy(null);
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar close onBack={() => (step === 'pick' ? (router.canGoBack() ? router.back() : router.replace('/')) : setStep(step === 'code' ? 'email' : 'pick'))} />
      <View style={{ flex: 1, paddingHorizontal: space.xl, gap: space.lg }}>
        <View style={{ gap: space.sm }}>
          <Text variant="display">{from === 'welcome' ? 'Welcome back' : 'Keep your clips and seconds on every device.'}</Text>
          <Text muted>
            {me && !me.signedIn && me.balance.seconds > 0
              ? `You have ${plural(me.balance.seconds, 'second')} and your clips on this phone. Signing in keeps them safe.`
              : 'One account, one library, on your phone and anywhere else you sign in.'}
          </Text>
        </View>
        {step === 'pick' ? (
          <View style={{ gap: space.sm }}>
            {Platform.OS === 'ios' ? (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={27}
                style={{ height: 54 }}
                onPress={apple}
              />
            ) : (
              <Button title="Continue with Apple" icon="apple" variant="ink" onPress={apple} loading={busy === 'apple'} />
            )}
            {googleConfigured ? <GoogleButton onToken={async (t) => { try { setBusy('google'); await done(await api.google(t, getAnonymousToken())); } catch (e) { setError(friendlyError(e)); } finally { setBusy(null); } }} busy={busy === 'google'} /> : (
              <Button title="Continue with Google" icon="globe" variant="secondary" onPress={() => setError("Google sign-in isn't set up in this build yet. Use Apple or email.")} />
            )}
            <Button title="Use email" icon="mail" variant="secondary" onPress={() => setStep('email')} testID="use-email" />
            {from !== 'welcome' ? <Button title="Not now" variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
          </View>
        ) : step === 'email' ? (
          <View style={{ gap: space.sm }}>
            <TextInput
              testID="email-input"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholderTextColor={colors.faint}
              style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]}
            />
            <Button title="Send me a code" variant="ink" onPress={sendCode} loading={busy === 'email'} disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} testID="send-code" />
            <Text variant="caption">We email a 6-digit code. No password.</Text>
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            <Text>Enter the code we sent to {email.trim()}.</Text>
            <TextInput
              testID="code-input"
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              placeholderTextColor={colors.faint}
              style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface, letterSpacing: 6, fontSize: 22 }]}
            />
            <Button title="Sign in" variant="ink" onPress={verify} loading={busy === 'code'} disabled={code.length !== 6} testID="verify-code" />
            {devCode ? (
              <Row gap={space.sm}>
                <Icon name="info" size={14} color={colors.muted} />
                <Text variant="caption">Development server: your code is {devCode} (it is also in the server log).</Text>
              </Row>
            ) : null}
            <Text variant="caption" accessibilityRole="button" onPress={sendCode}>
              Send a new code
            </Text>
          </View>
        )}
        {error ? <Text color={colors.danger}>{error}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

function GoogleButton({ onToken, busy }: { onToken: (idToken: string) => void; busy: boolean }) {
  const [, response, promptAsync] = Google.useIdTokenAuthRequest({
    iosClientId: config.google.iosClientId || undefined,
    androidClientId: config.google.androidClientId || undefined,
    webClientId: config.google.webClientId || undefined,
  });
  useEffect(() => {
    if (response?.type === 'success' && response.params.id_token) onToken(response.params.id_token);
  }, [response]);
  return <Button title="Continue with Google" icon="globe" variant="secondary" loading={busy} onPress={() => promptAsync()} />;
}

const styles = StyleSheet.create({
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: 14, fontSize: 17 },
});
