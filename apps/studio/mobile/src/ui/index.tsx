import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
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

type Variant = 'hero' | 'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'caption' | 'captionStrong' | 'label' | 'number' | 'mono';

const variantStyles: Record<Variant, TextStyle> = {
  hero: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.8 },
  display: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontSize: 16, lineHeight: 23, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18 },
  captionStrong: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  label: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  number: { fontFamily: fonts.display, fontSize: 44, lineHeight: 48, letterSpacing: -1, fontVariant: ['tabular-nums'] },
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

type ButtonVariant = 'primary' | 'ink' | 'secondary' | 'ghost' | 'danger' | 'free' | 'onMedia';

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
  subtitle,
}: {
  title: string;
  subtitle?: string;
  testID?: string;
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
    primary: colors.accent,
    ink: colors.ink,
    secondary: colors.surface,
    ghost: 'transparent',
    danger: colors.danger,
    free: colors.free,
    onMedia: 'rgba(255,255,255,0.18)',
  }[variant];
  const fg = {
    primary: colors.onAccent,
    ink: colors.bg,
    secondary: colors.ink,
    ghost: colors.ink,
    danger: '#FFFFFF',
    free: colors.bg,
    onMedia: '#FFFFFF',
  }[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      accessibilityHint={accessibilityHint}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      testID={testID}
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
        <View style={{ alignItems: 'center' }}>
          <View style={styles.row}>
            {icon ? <Icon name={icon} size={18} color={fg} /> : null}
            <Text variant="bodyStrong" color={fg} numberOfLines={1}>
              {title}
            </Text>
          </View>
          {subtitle ? (
            <Text variant="caption" color={fg} style={{ opacity: 0.85 }} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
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
}: {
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
  testID,
}: {
  testID?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  tone?: 'surface' | 'accent' | 'gold' | 'ink' | 'free' | 'danger';
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const bg = { surface: colors.surface, accent: colors.accentSoft, gold: colors.goldSoft, ink: colors.ink, free: colors.freeSoft, danger: colors.dangerSoft }[tone];
  const base = [
    styles.card,
    { backgroundColor: bg, borderColor: tone === 'surface' ? colors.line : 'transparent' },
    style,
  ];
  if (!onPress) return <View style={base} testID={testID}>{children}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [base, { opacity: pressed ? 0.85 : 1 }]}>
      {children}
    </Pressable>
  );
}

export function Row({ children, gap = space.sm, style, testID }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View testID={testID} style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>
      {children}
    </View>
  );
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
  tone?: 'default' | 'gold' | 'accent' | 'free';
}) {
  const { colors } = useTheme();
  const bg = selected ? colors.ink : tone === 'gold' ? colors.goldSoft : tone === 'accent' ? colors.accentSoft : tone === 'free' ? colors.freeSoft : colors.surface;
  const fg = selected ? colors.bg : tone === 'gold' ? colors.gold : tone === 'accent' ? colors.accent : tone === 'free' ? colors.free : colors.ink;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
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
  testID,
}: {
  testID?: string;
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
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.listRow, { opacity: pressed ? 0.7 : 1 }]}>
      {icon ? (
        <View style={[styles.listIcon, { backgroundColor: destructive ? colors.dangerSoft : colors.surface2 }]}>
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
      <View style={[styles.emptyIcon, { backgroundColor: colors.surface2 }]}>
        <Icon name={icon} size={28} color={colors.ink} />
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

export function ProgressBar({ value, color, height = 6, track }: { value: number; color?: string; height?: number; track?: string }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height, borderRadius: height, backgroundColor: track ?? colors.surface2, overflow: 'hidden' }}>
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

export function Badge({ label, tone = 'accent' }: { label: string; tone?: 'accent' | 'gold' | 'danger' | 'muted' | 'free' | 'media' }) {
  const { colors } = useTheme();
  const map = {
    accent: [colors.accentSoft, colors.accent],
    gold: [colors.goldSoft, colors.gold],
    danger: [colors.dangerSoft, colors.danger],
    muted: [colors.surface2, colors.muted],
    free: [colors.freeSoft, colors.free],
    media: [colors.scrim, colors.onMedia],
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
              <Text variant="bodyStrong" color={colors.accent}>
                {action.label}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

const styles: Record<string, any> = StyleSheet.create({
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

/* ----------------------------------------------------------------- Sheet */

/** A bottom sheet over the current screen (preflight, miss, share, notify, breakdown). */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  dismissable = true,
  testID,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  dismissable?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={dismissable ? onClose : undefined}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          onPress={dismissable ? onClose : undefined}
          accessibilityLabel="Close"
        />
        <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.surface }]} testID={testID}>
          <View style={[styles.grabber, { backgroundColor: colors.line }]} />
          {title ? (
            <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.xl, paddingTop: space.sm }}>
              <Text variant="title" style={{ flex: 1 }}>
                {title}
              </Text>
              {dismissable ? <IconButton name="close" label="Close" onPress={onClose} size={18} filled /> : null}
            </Row>
          ) : null}
          <ScrollView bounces={false} contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.lg, gap: space.md }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/* -------------------------------------------------------------- Skeleton */

export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[{ backgroundColor: colors.shimmer, borderRadius: radius.md, opacity: pulse }, style]} />;
}

/* ------------------------------------------------------------------ Pill */

/** Small rounded status (free today, seconds, rendering). */
export function Pill({
  label,
  icon,
  tone = 'default',
  onPress,
  testID,
}: {
  label: string;
  icon?: IconName;
  tone?: 'default' | 'free' | 'accent' | 'muted' | 'media';
  onPress?: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  const [bg, fg] = {
    default: [colors.surface, colors.ink],
    free: [colors.freeSoft, colors.free],
    accent: [colors.accentSoft, colors.accent],
    muted: [colors.surface2, colors.muted],
    media: [colors.scrim, colors.onMedia],
  }[tone];
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: bg, borderColor: tone === 'default' ? colors.line : 'transparent', opacity: pressed ? 0.75 : 1 },
      ]}>
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <Text variant="captionStrong" color={fg} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const extraStyles = StyleSheet.create({
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '88%' },
  grabber: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: space.sm },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6, borderWidth: StyleSheet.hairlineWidth },
});
Object.assign(styles, extraStyles);
