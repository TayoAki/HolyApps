import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/src/i18n';
import { radius, space, useTheme } from '@/src/theme';
import { IconButton, Text } from '@/src/ui';

/** A simple bottom sheet (works on iOS, Android and web) with a title and a close button. */
export function BottomSheet({ visible, onClose, title, children, scroll = true }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; scroll?: boolean }) {
  const { colors } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + space.lg }]}>
          <View style={[styles.grabber, { backgroundColor: colors.line }]} />
          {title ? (
            <View style={styles.head}>
              <Text variant="heading" style={{ flex: 1 }} accessibilityRole="header">
                {title}
              </Text>
              <IconButton name="close" label={t('common.close')} onPress={onClose} color={colors.muted} />
            </View>
          ) : null}
          {scroll ? <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.md, paddingBottom: space.sm }} keyboardShouldPersistTaps="handled">{children}</ScrollView> : <View style={{ paddingHorizontal: space.xl, gap: space.md }}>{children}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '86%', paddingTop: space.sm },
  grabber: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.xl, paddingRight: space.md, paddingBottom: space.sm },
});
