import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { tr } from '@/src/i18n';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Divider, Icon, type IconName, Text } from '@/src/ui';

/* ------------------------------------------------------------ Action sheet */

export type SheetAction = { label: string; icon?: IconName; destructive?: boolean; onPress: () => void };

type SheetState = { title?: string; message?: string; actions: SheetAction[] | null; open: (a: SheetAction[], title?: string, message?: string) => void; close: () => void };

const useSheet = create<SheetState>((set) => ({
  actions: null,
  open: (actions, title, message) => set({ actions, title, message }),
  close: () => set({ actions: null, title: undefined, message: undefined }),
}));

/** Cross-platform action sheet (Android's Alert caps at three buttons). */
export function showActions(actions: SheetAction[], title?: string, message?: string) {
  useSheet.getState().open(actions, title, message);
}

/** Confirm dialog built on the same sheet, for destructive steps. */
export function confirm(opts: { title: string; message?: string; confirmLabel: string; destructive?: boolean; onConfirm: () => void }) {
  showActions([{ label: opts.confirmLabel, destructive: opts.destructive ?? true, onPress: opts.onConfirm }], opts.title, opts.message);
}

export function ActionSheetHost() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { actions, title, message, close } = useSheet();
  return (
    <Modal visible={!!actions} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={close} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + space.md }]}>
        {title ? (
          <View style={{ paddingHorizontal: space.xl, paddingTop: space.lg, gap: 4 }}>
            <Text variant="heading">{title}</Text>
            {message ? <Text muted>{message}</Text> : null}
          </View>
        ) : null}
        <View style={{ paddingHorizontal: space.md, paddingTop: space.sm }}>
          {actions?.map((a, i) => (
            <View key={a.label}>
              {i > 0 ? <Divider /> : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  close();
                  setTimeout(a.onPress, 50);
                }}
                style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
                {a.icon ? <Icon name={a.icon} size={18} color={a.destructive ? colors.danger : colors.ink} /> : null}
                <Text color={a.destructive ? colors.danger : colors.ink}>{a.label}</Text>
              </Pressable>
            </View>
          ))}
        </View>
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>
          <Button title={tr('common.cancel')} variant="secondary" onPress={close} size="md" />
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------ Text prompt */

type PromptState = {
  config: { title: string; message?: string; placeholder?: string; initial?: string; confirmLabel?: string; multiline?: boolean; onSubmit: (v: string) => void } | null;
  open: (c: NonNullable<PromptState['config']>) => void;
  close: () => void;
};

const usePrompt = create<PromptState>((set) => ({ config: null, open: (config) => set({ config }), close: () => set({ config: null }) }));

/** Cross-platform text prompt (Alert.prompt is iOS-only). */
export function prompt(c: NonNullable<PromptState['config']>) {
  usePrompt.getState().open(c);
}

export function PromptHost() {
  const { colors } = useTheme();
  const { config, close } = usePrompt();
  const [value, setValue] = useState('');
  useEffect(() => setValue(config?.initial ?? ''), [config]);
  const submit = () => {
    if (!config) return;
    const v = value.trim();
    if (!v) return;
    close();
    config.onSubmit(v);
  };
  return (
    <Modal visible={!!config} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.center, { backgroundColor: colors.overlay }]}>
        <View style={[styles.dialog, { backgroundColor: colors.surface }]}>
          <Text variant="heading">{config?.title}</Text>
          {config?.message ? <Text muted>{config.message}</Text> : null}
          <TextInput
            autoFocus
            value={value}
            onChangeText={setValue}
            placeholder={config?.placeholder}
            placeholderTextColor={colors.faint}
            multiline={config?.multiline}
            onSubmitEditing={config?.multiline ? undefined : submit}
            style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.bg, minHeight: config?.multiline ? 96 : 46 }]}
          />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title={tr('common.cancel')} variant="secondary" size="md" onPress={close} style={{ flex: 1 }} />
            <Button title={config?.confirmLabel ?? tr('common.save')} size="md" onPress={submit} disabled={!value.trim()} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 15, paddingHorizontal: space.md },
  center: { flex: 1, justifyContent: 'center', padding: space.xl },
  dialog: { borderRadius: radius.lg, padding: space.xl, gap: space.md },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 16, textAlignVertical: 'top' },
});
