import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { fonts, radius, space, useTheme } from '@/src/theme';
import { Icon, type IconName } from '@/src/ui/Icon';

export { Icon, type IconName };

/* ------------------------------------------------------------------ Text */

type Variant = 'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'caption' | 'label' | 'mono' | 'big';

const variantStyles: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38 },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30 },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontSize: 16, lineHeight: 23, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18 },
  label: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  big: { fontFamily: fonts.display, fontSize: 44, lineHeight: 50 },
  mono: { fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
};

export function Text({
  variant = 'body',
  color,
  muted,
  center,
  style,
  ...rest
}: TextProps & { variant?: Variant; color?: string; muted?: boolean; center?: boolean }) {
  const { colors } = useTheme();
  return (
    <RNText
      style={[
        variantStyles[variant],
        { color: color ?? (muted || variant === 'caption' || variant === 'label' ? colors.muted : colors.ink) },
        center && { textAlign: 'center' },
        style,
      ]}
      {...rest}
    />
  );
}

/* ---------------------------------------------------------------- Button */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'record';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  size = 'lg',
  style,
  accessibilityHint,
  testID,
}: {
  testID?: string;
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}) {
  const { colors } = useTheme();
  const bg = {
    primary: colors.ink,
    secondary: colors.surface,
    ghost: 'transparent',
    danger: colors.danger,
    record: colors.record,
  }[variant];
  const fg = {
    primary: colors.bg,
    secondary: colors.ink,
    ghost: colors.accent,
    danger: '#FFFFFF',
    record: '#FFFFFF',
  }[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      accessibilityHint={accessibilityHint}
      disabled={inactive}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.button,
        size === 'md' && styles.buttonMd,
        { backgroundColor: bg, opacity: inactive ? 0.45 : pressed ? 0.85 : 1 },
        variant === 'secondary' && { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={18} color={fg} /> : null}
          <Text variant="bodyStrong" color={fg}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export function IconButton({
  name,
  onPress,
  label,
  size = 22,
  color,
  filled,
  style,
  testID,
}: {
  testID?: string;
  name: IconName;
  onPress?: () => void;
  label: string;
  size?: number;
  color?: string;
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        filled && { backgroundColor: colors.surface2 },
        { opacity: pressed ? 0.6 : 1 },
        style,
      ]}>
      <Icon name={name} size={size} color={color ?? colors.ink} />
    </Pressable>
  );
}

/* ------------------------------------------------------------ Containers */

export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  padded = true,
  contentStyle,
  background,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  background?: string;
}) {
  const { colors } = useTheme();
  const inner = [padded && { paddingHorizontal: space.xl }, contentStyle];
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: background ?? colors.bg }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[{ paddingBottom: 120 }, inner]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function TopBar({
  title,
  onBack,
  right,
  close,
}: {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
  close?: boolean;
}) {
  return (
    <View style={styles.topBar}>
      <IconButton
        name={close ? 'close' : 'chevronLeft'}
        label={close ? 'Close' : 'Back'}
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      />
      <Text variant="heading" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
        {title ?? ''}
      </Text>
      <View style={{ minWidth: 40, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
  tone = 'surface',
  accessibilityLabel,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  tone?: 'surface' | 'accent' | 'gold' | 'ink' | 'info' | 'success';
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const bg = { surface: colors.surface, accent: colors.accentSoft, gold: colors.goldSoft, ink: colors.ink, info: colors.infoSoft, success: colors.successSoft }[tone];
  const base = [
    styles.card,
    { backgroundColor: bg, borderColor: tone === 'surface' ? colors.line : 'transparent' },
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [base, { opacity: pressed ? 0.85 : 1 }]}>
      {children}
    </Pressable>
  );
}

export function Row({ children, gap = space.sm, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Stack({ children, gap = space.md, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap }, style]}>{children}</View>;
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />;
}

/* ----------------------------------------------------------------- Chips */

export function Chip({
  label,
  selected,
  onPress,
  icon,
  tone = 'default',
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  tone?: 'default' | 'gold' | 'accent';
}) {
  const { colors } = useTheme();
  const bg = selected ? colors.ink : tone === 'gold' ? colors.goldSoft : tone === 'accent' ? colors.accentSoft : colors.surface;
  const fg = selected ? colors.bg : tone === 'gold' ? colors.gold : tone === 'accent' ? colors.accent : colors.ink;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: bg, borderColor: selected || tone !== 'default' ? 'transparent' : colors.line, opacity: pressed ? 0.75 : 1 },
      ]}>
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <Text variant="caption" color={fg} style={{ fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}

/* --------------------------------------------------------------- ListRow */

export function ListRow({
  title,
  subtitle,
  icon,
  right,
  onPress,
  destructive,
  chevron = !!onPress,
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  right?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  chevron?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.listRow, { opacity: pressed ? 0.7 : 1 }]}>
      {icon ? (
        <View style={[styles.listIcon, { backgroundColor: destructive ? colors.recordSoft : colors.surface2 }]}>
          <Icon name={icon} size={17} color={destructive ? colors.danger : colors.ink} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" color={destructive ? colors.danger : undefined}>
          {title}
        </Text>
        {subtitle ? <Text variant="caption">{subtitle}</Text> : null}
      </View>
      {right}
      {chevron ? <Icon name="chevronRight" size={14} color={colors.faint} /> : null}
    </Pressable>
  );
}

export function Section({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={{ gap: space.sm, marginTop: space.xxl }}>
      {title ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="label">{title}</Text>
          {action}
        </Row>
      ) : null}
      {children}
    </View>
  );
}

/* ------------------------------------------------------------ Empty state */

export function EmptyState({
  icon,
  title,
  body,
  actions,
}: {
  icon: IconName;
  title: string;
  body?: string;
  actions?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} size={28} color={colors.accent} />
      </View>
      <Text variant="title" center>
        {title}
      </Text>
      {body ? (
        <Text muted center style={{ maxWidth: 320 }}>
          {body}
        </Text>
      ) : null}
      {actions ? <View style={{ alignSelf: 'stretch', gap: space.sm, marginTop: space.sm }}>{actions}</View> : null}
    </View>
  );
}

/* --------------------------------------------------------- Progress & misc */

export function ProgressBar({ value, color, height = 6 }: { value: number; color?: string; height?: number }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height, borderRadius: height, backgroundColor: colors.surface2, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height, backgroundColor: color ?? colors.accent }} />
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.surface2 }]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth }]}>
            <Text variant="caption" color={active ? colors.ink : colors.muted} style={{ fontWeight: '600' }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Badge({ label, tone = 'accent' }: { label: string; tone?: 'accent' | 'gold' | 'record' | 'muted' | 'info' | 'success' }) {
  const { colors } = useTheme();
  const map = {
    accent: [colors.accentSoft, colors.accent],
    gold: [colors.goldSoft, colors.gold],
    record: [colors.recordSoft, colors.record],
    muted: [colors.surface2, colors.muted],
    info: [colors.infoSoft, colors.info],
    success: [colors.successSoft, colors.success],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text variant="label" color={fg} style={{ letterSpacing: 0.4 }}>
        {label}
      </Text>
    </View>
  );
}

/* ----------------------------------------------------------------- Stars */

export function Stars({ value, size = 16, max = 3 }: { value: number; size?: number; max?: number }) {
  const { colors } = useTheme();
  // Text glyphs, so filled and empty stars look the same on every platform.
  return (
    <RNText accessibilityLabel={`${value} of ${max} stars`} style={{ fontSize: size, lineHeight: size + 4, letterSpacing: 1 }}>
      {Array.from({ length: max }, (_, i) => (
        <RNText key={i} style={{ color: i < value ? colors.gold : colors.faint }}>
          {i < value ? '★' : '☆'}
        </RNText>
      ))}
    </RNText>
  );
}

/* ----------------------------------------------------------------- Toast */

type ToastState = { message: string | null; action?: { label: string; onPress: () => void }; show: (m: string, action?: ToastState['action']) => void; hide: () => void };

export const useToast = create<ToastState>((set) => ({
  message: null,
  show: (message, action) => set({ message, action }),
  hide: () => set({ message: null, action: undefined }),
}));

export function toast(message: string, action?: ToastState['action']) {
  useToast.getState().show(message, action);
}

export function ToastHost() {
  const { colors } = useTheme();
  const { message, action, hide } = useToast();
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!message) return;
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const t = setTimeout(hide, action ? 5000 : 2600);
    return () => clearTimeout(t);
  }, [message, action, hide, opacity]);
  if (!message) return null;
  return (
    <Animated.View pointerEvents="box-none" style={[styles.toastWrap, { opacity }]}>
      <SafeAreaView edges={['bottom']} pointerEvents="box-none">
        <View style={[styles.toast, { backgroundColor: colors.ink }]} accessibilityLiveRegion="polite">
          <Text color={colors.bg} style={{ flex: 1 }}>
            {message}
          </Text>
          {action ? (
            <Pressable
              onPress={() => {
                action.onPress();
                hide();
              }}
              hitSlop={8}>
              <Text variant="bodyStrong" color={colors.accentSoft}>
                {action.label}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  buttonMd: { minHeight: 44, paddingHorizontal: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  card: { borderRadius: radius.lg, padding: space.lg, borderWidth: StyleSheet.hairlineWidth, gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, borderWidth: StyleSheet.hairlineWidth },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  listIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: space.md, paddingVertical: space.xxxl, paddingHorizontal: space.lg },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.sm },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 90, paddingHorizontal: space.lg },
  toast: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md },
});
