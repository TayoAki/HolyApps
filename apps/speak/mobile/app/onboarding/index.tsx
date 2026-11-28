import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/src/i18n';
import { loadPlans, restore } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Text, toast } from '@/src/ui';

/**
 * ACT-01 Welcome & promise. No tracking prompt, no carousel: one calm scene (a pharmacy
 * counter as a quiet gradient), one line of conversation, a ring that fills slowly.
 */
export default function Welcome() {
  const { colors, scheme } = useTheme();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const fill = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadPlans().catch(() => {});
    Animated.loop(Animated.timing(fill, { toValue: 1, duration: 6000, easing: Easing.inOut(Easing.quad), useNativeDriver: false })).start();
  }, [fill]);

  const restoreAccount = async () => {
    setBusy(true);
    const r = await restore();
    setBusy(false);
    if (r === 'restored') {
      useSettings.getState().set({ onboardingDone: true, trialConversationUsed: true });
      router.replace('/');
    } else toast(r === 'none' ? t('welcome.restoreNone') : t('welcome.restoreFailed'));
  };

  const ringWidth = fill.interpolate({ inputRange: [0, 1], outputRange: ['8%', '100%'] });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={{ flex: 1, paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.xxl, justifyContent: 'center' }}>
        <LinearGradient colors={scheme === 'dark' ? ['#173336', '#20252C'] : ['#DCECEC', '#EFE5D6']} style={styles.scene}>
          <View style={styles.counter} />
          <View style={[styles.bubble, { backgroundColor: colors.surface, alignSelf: 'flex-start' }]}>
            <Text variant="caption" style={{ fontWeight: '600' }}>
              {t('welcome.partner')}
            </Text>
            <Text>{t('welcome.partnerLine')}</Text>
          </View>
          <View style={[styles.bubble, { backgroundColor: colors.ink, alignSelf: 'flex-end' }]}>
            <Text color={colors.bg}>{t('welcome.learnerLine')}</Text>
          </View>
          <View style={{ gap: 6, alignSelf: 'stretch', marginTop: space.sm }}>
            <View style={[styles.track, { backgroundColor: scheme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.6)' }]}>
              <Animated.View style={[styles.trackFill, { width: ringWidth, backgroundColor: colors.accent }]} />
            </View>
            <Text variant="caption" center color={colors.ink}>
              {t('welcome.ring')}
            </Text>
          </View>
        </LinearGradient>
        <View style={{ gap: space.md }}>
          <Text variant="display" accessibilityRole="header">
            {t('welcome.headline')}
          </Text>
          <Text muted style={{ fontSize: 17, lineHeight: 25 }}>
            {t('welcome.sub')}
          </Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingBottom: space.md }}>
        <Button title={t('welcome.start')} onPress={() => router.push('/onboarding/language')} />
        <Button title={t('welcome.haveAccount')} variant="ghost" loading={busy} onPress={restoreAccount} />
        <Text variant="caption" center>
          {t('welcome.trust')}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scene: { borderRadius: radius.xl, padding: space.xl, gap: space.md, flex: 1, maxHeight: 360, minHeight: 250, justifyContent: 'flex-end', overflow: 'hidden' },
  counter: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 64, backgroundColor: 'rgba(0,0,0,0.05)' },
  bubble: { borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md, maxWidth: '82%', gap: 2 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  trackFill: { height: 8, borderRadius: 4 },
});
