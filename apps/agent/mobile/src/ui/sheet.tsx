import { type ReactNode, useEffect, useRef } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, useTheme } from '@/src/theme';
import { Icon, IconButton, Text } from '@/src/ui';

/** A bottom sheet over the current screen, used for attach, mode, stop, share and more. */
export function Sheet({ visible, onClose, title, children, footer, scroll = true, maxHeight = 0.9 }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode; scroll?: boolean; maxHeight?: number }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: colors.bg, paddingBottom: insets.bottom + space.md, maxHeight: `${maxHeight * 100}%` }]}>
          <View style={[styles.grabber, { backgroundColor: colors.line }]} />
          {title ? (
            <View style={styles.head}>
              <Text variant="heading" style={{ flex: 1 }} numberOfLines={2}>
                {title}
              </Text>
              <IconButton name="close" label="Close" onPress={onClose} size={18} filled />
            </View>
          ) : null}
          {scroll ? (
            <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.md, gap: space.md }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            <View style={{ paddingHorizontal: space.xl, gap: space.md }}>{children}</View>
          )}
          {footer ? <View style={{ paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.sm }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Pulsing placeholder rows while a plan loads (RUN-01). */
export function Skeleton({ width = '100%', height = 16, style }: { width?: number | `${number}%`; height?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 600, useNativeDriver: true }), Animated.timing(v, { toValue: 0.5, duration: 600, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={[{ width, height, borderRadius: 8, backgroundColor: colors.surface2, opacity: v }, style]} />;
}

export function Field({ style, ...props }: TextInputProps & { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <TextInput
      placeholderTextColor={colors.faint}
      {...props}
      style={[styles.field, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }, style as never]}
    />
  );
}

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (v: string) => void; placeholder: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.search, { backgroundColor: colors.surface2 }]}>
      <Icon name="search" size={15} color={colors.muted} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.faint} style={{ flex: 1, color: colors.ink, fontSize: 15, paddingVertical: 9 }} autoCapitalize="none" autoCorrect={false} accessibilityLabel={placeholder} />
      {value ? <IconButton name="close" label="Clear" size={14} onPress={() => onChangeText('')} /> : null}
    </View>
  );
}

/** A big tappable row with icon, title and subtitle (attach sheet, mode sheet, options). */
export function OptionRow({ icon, title, subtitle, right, onPress, selected, disabled, tone }: { icon?: Parameters<typeof Icon>[0]['name']; title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; selected?: boolean; disabled?: boolean; tone?: 'danger' }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled || !onPress}
      style={({ pressed }) => [styles.option, { backgroundColor: colors.surface, borderColor: selected ? colors.accent : colors.line, borderWidth: selected ? 2 : StyleSheet.hairlineWidth, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }]}>
      {icon ? (
        <View style={[styles.optionIcon, { backgroundColor: tone === 'danger' ? colors.dangerSoft : colors.accentSoft }]}>
          <Icon name={icon} size={18} color={tone === 'danger' ? colors.danger : colors.accent} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" color={tone === 'danger' ? colors.danger : undefined}>
          {title}
        </Text>
        {subtitle ? <Text variant="caption">{subtitle}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: space.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
  grabber: { width: 38, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: space.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.md },
  field: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, paddingHorizontal: space.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  optionIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
