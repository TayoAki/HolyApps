import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import type { FileKind } from '@/src/api/contract';
import { useT } from '@/src/i18n';
import { credits as fmtCredits, FILE_LABEL } from '@/src/lib/format';
import { useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, Text } from '@/src/ui';

/** ACC-02: "✦ 1,350" in the header. Flashes green going up (refund, grant) and dips going down. */
export function CreditsPill({ onPress }: { onPress?: () => void }) {
  const { colors } = useTheme();
  const { locale } = useT();
  const balance = useSession((s) => s.me?.credits.balance);
  const prev = useRef(balance);
  const scale = useRef(new Animated.Value(1)).current;
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  useEffect(() => {
    if (balance === undefined || prev.current === undefined || balance === prev.current) {
      prev.current = balance;
      return;
    }
    setFlash(balance > prev.current ? 'up' : 'down');
    prev.current = balance;
    Animated.sequence([Animated.timing(scale, { toValue: 1.12, duration: 140, useNativeDriver: true }), Animated.timing(scale, { toValue: 1, duration: 220, useNativeDriver: true })]).start();
    const t = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(t);
  }, [balance, scale]);
  if (balance === undefined) return null;
  const bg = flash === 'up' ? colors.successSoft : colors.surface;
  const fg = flash === 'up' ? colors.success : colors.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${fmtCredits(balance, locale)} credits`} onPress={onPress ?? (() => router.push('/usage'))} hitSlop={8}>
      <Animated.View style={[styles.pill, { backgroundColor: bg, borderColor: colors.line, transform: [{ scale }] }]}>
        <Icon name="sparkles" size={13} color={flash === 'up' ? colors.success : colors.accent} />
        <Text variant="captionStrong" color={fg} style={{ fontVariant: ['tabular-nums'] }}>
          {fmtCredits(balance, locale)}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** A coloured type badge ("XLSX") for a file. */
export function FileBadge({ kind, size = 36 }: { kind: FileKind; size?: number }) {
  const { colors } = useTheme();
  const c = colors.file[kind] ?? colors.muted;
  return (
    <View style={[styles.badge, { width: size, height: size * 1.2, borderColor: c, backgroundColor: colors.surface }]}>
      <View style={[styles.fold, { backgroundColor: c }]} />
      <Text style={{ fontSize: size * 0.26, fontWeight: '800', color: c, letterSpacing: 0.3 }}>{FILE_LABEL[kind]}</Text>
    </View>
  );
}

export function StatusDot({ color, pulse }: { color: string; pulse?: boolean }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!pulse) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 0.3, duration: 700, useNativeDriver: true }), Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [pulse, v]);
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, opacity: v }} />;
}

/** A small progress ring for running rows (steps done / total). */
export function Ring({ value, size = 28, color }: { value: number; size?: number; color?: string }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  // Two half-discs make a ring without SVG.
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, bottom: 0, width: size, height: size * pct, backgroundColor: color ?? colors.accent, opacity: 0.9 }} />
      <View style={{ width: size - 8, height: size - 8, borderRadius: (size - 8) / 2, backgroundColor: colors.surface }} />
    </View>
  );
}

export function OfflineBanner() {
  const { colors } = useTheme();
  const { t } = useT();
  const offline = useSession((s) => s.offline);
  if (!offline) return null;
  return (
    <View style={[styles.offline, { backgroundColor: colors.warnSoft }]} accessibilityLiveRegion="polite">
      <Icon name="cloud" size={15} color={colors.warn} />
      <Text variant="caption" color={colors.warn} style={{ flex: 1 }}>
        {t('common.offline')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 6, borderWidth: StyleSheet.hairlineWidth },
  badge: { borderWidth: 1.5, borderRadius: 7, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 5, overflow: 'hidden' },
  fold: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  offline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
});
