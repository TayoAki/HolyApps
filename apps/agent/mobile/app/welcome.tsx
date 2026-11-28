import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { friendlyError } from '@/src/api/client';
import { FileBadge } from '@/src/components/bits';
import { config } from '@/src/config';
import { useT } from '@/src/i18n';
import { appleAvailable, googleConfigured, signInWithApple, signInWithGoogle, SignInCancelled, SignInUnavailable } from '@/src/services/auth';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, ProgressBar, Row, Text, toast } from '@/src/ui';

/** ACT-01: one screen, the outcome drawn as a task card, and the sign-in buttons on it (ACT-02). */
export default function Welcome() {
  const { colors, scheme } = useTheme();
  const { t, locale } = useT();
  const setSettings = useSettings((s) => s.set);
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);
  const [hasApple, setHasApple] = useState(false);
  useEffect(() => {
    void appleAvailable().then(setHasApple);
  }, []);

  const after = (isNew: boolean) => router.replace(isNew || !useSettings.getState().onboardingDone ? '/onboarding/need' : '/(tabs)');

  const apple = async () => {
    if (!hasApple) return toast(t('welcome.appleWeb'));
    setBusy('apple');
    try {
      const r = await signInWithApple();
      after(r.isNew);
    } catch (e) {
      if (e instanceof SignInCancelled) toast(t('welcome.cancelled'));
      else if (e instanceof SignInUnavailable) toast(t('welcome.appleWeb'));
      else toast((e as { code?: string }).code ? friendlyError(e) : t('welcome.network'));
    } finally {
      setBusy(null);
    }
  };
  const google = async () => {
    if (!googleConfigured()) return toast(t('welcome.googleOff'));
    setBusy('google');
    try {
      const r = await signInWithGoogle();
      after(r.isNew);
    } catch (e) {
      if (e instanceof SignInCancelled) toast(t('welcome.cancelled'));
      else toast((e as { code?: string }).code ? friendlyError(e) : t('welcome.network'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={{ flex: 1, paddingHorizontal: space.xl, justifyContent: 'center', gap: space.xxxl, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <DemoCard />
        <View style={{ gap: space.md }}>
          <Text variant="display">{t('welcome.headline')}</Text>
          <Text muted style={{ fontSize: 17, lineHeight: 25 }}>
            {t('welcome.sub')}
          </Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingBottom: space.sm, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        {hasApple ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={27}
            style={{ height: 54 }}
            onPress={apple}
          />
        ) : (
          <Button title={t('welcome.apple')} icon="apple" onPress={apple} loading={busy === 'apple'} />
        )}
        <Button title={t('welcome.google')} icon="google" variant="secondary" onPress={google} loading={busy === 'google'} />
        <Button title={t('welcome.email')} variant="ghost" icon="mail" onPress={() => router.push('/auth/email')} />
        <Row style={{ justifyContent: 'center', marginTop: space.xs }} gap={space.lg}>
          <Text variant="caption" onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)}>
            {t('welcome.terms')}
          </Text>
          <Text variant="caption" onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)}>
            {t('welcome.privacy')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('language.title')}
            onPress={() => setSettings({ locale: locale === 'en' ? 'zh-Hans' : 'en' })}
            style={[styles.lang, { borderColor: colors.line }]}>
            <Icon name="globe" size={12} color={colors.muted} />
            <Text variant="caption">{locale === 'en' ? 'EN / 中文' : '中文 / EN'}</Text>
          </Pressable>
        </Row>
      </View>
    </SafeAreaView>
  );
}

/** A task card going from Planning to "3 of 4 steps" to a finished file, on a 6-second loop. */
function DemoCard() {
  const { colors } = useTheme();
  const { t } = useT();
  const [stage, setStage] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const id = setInterval(() => {
      Animated.sequence([Animated.timing(fade, { toValue: 0.4, duration: 150, useNativeDriver: true }), Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true })]).start();
      setStage((s) => (s + 1) % 3);
    }, 2000);
    return () => clearInterval(id);
  }, [fade]);
  return (
    <Animated.View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line, opacity: fade }]} accessibilityLabel={t('welcome.demoTask')}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="label" color={stage === 2 ? colors.success : colors.accent}>
          {stage === 0 ? t('welcome.demoPlanning') : stage === 1 ? t('welcome.demoSteps') : t('task.status.done')}
        </Text>
        <Icon name={stage === 2 ? 'checkCircle' : 'cloud'} size={16} color={stage === 2 ? colors.success : colors.accent} />
      </Row>
      <Text variant="heading">{t('welcome.demoTask')}</Text>
      <ProgressBar value={stage === 0 ? 0.12 : stage === 1 ? 0.75 : 1} color={stage === 2 ? colors.success : colors.accent} />
      {stage === 2 ? (
        <Row style={[styles.file, { backgroundColor: colors.bg, borderColor: colors.line }]}>
          <FileBadge kind="xlsx" size={26} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{t('welcome.demoFile')}</Text>
            <Text variant="caption">3 receipts · $214.60</Text>
          </View>
        </Row>
      ) : (
        <View style={{ gap: 6 }}>
          {[0, 1, 2].map((i) => (
            <Row key={i} gap={8}>
              <Icon name={stage === 1 && i < 2 ? 'checkCircle' : 'circle'} size={14} color={stage === 1 && i < 2 ? colors.success : colors.faint} />
              <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surface2, width: `${70 - i * 15}%` }} />
            </Row>
          ))}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.md, transform: [{ rotate: '-1.2deg' }], shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  file: { gap: space.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md },
  lang: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
});
