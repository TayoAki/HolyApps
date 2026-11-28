import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, space, useTheme } from '@/src/theme';
import { t } from '@/src/i18n';
import { Icon, type IconName, IconButton, ProgressBar, Text } from '@/src/ui';

export function OnboardingFrame({
  progress,
  children,
  footer,
  back = true,
  onBack,
}: {
  progress?: number;
  children: ReactNode;
  footer?: ReactNode;
  back?: boolean;
  onBack?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={styles.top}>
        {back ? <IconButton name="chevronLeft" label={t('common.back')} onPress={onBack ?? (() => router.back())} /> : <View style={{ width: 40 }} />}
        {progress !== undefined ? (
          <View style={{ flex: 1 }}>
            <ProgressBar value={progress} height={5} />
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg, flexGrow: 1, maxWidth: 560, width: '100%', alignSelf: 'center' }}>{children}</ScrollView>
      {footer ? <View style={{ paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.sm, gap: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' }}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function OptionCard({
  label,
  detail,
  icon,
  selected,
  onPress,
}: {
  label: string;
  detail?: string;
  icon?: IconName;
  selected?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: selected ? colors.accentSoft : colors.surface, borderColor: selected ? colors.accent : colors.line, opacity: pressed ? 0.85 : 1 },
      ]}>
      {icon ? <Icon name={icon} size={20} color={selected ? colors.accent : colors.ink} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{label}</Text>
        {detail ? <Text variant="caption">{detail}</Text> : null}
      </View>
      {selected ? <Icon name="checkCircle" size={20} color={colors.accent} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm, minHeight: 56 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1.5 },
});
