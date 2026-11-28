import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { config } from '@/src/config';
import { useT, type TKey } from '@/src/i18n';
import { useSession } from '@/src/store/session';
import { useTasks } from '@/src/store/tasks';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text, TopBar } from '@/src/ui';

/** ACC-01 Help: five short answers and Contact us with app version, user id and last task id. */
export default function Help() {
  const { colors } = useTheme();
  const { t } = useT();
  const user = useSession((s) => s.user);
  const last = useTasks((s) => s.list[0]?.id ?? '');
  const [open, setOpen] = useState<number | null>(0);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar title={t('help.title')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge, gap: space.sm, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Pressable key={i} onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: open === i }} style={[styles.qa, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {t(`help.q${i}` as TKey)}
              </Text>
              <Icon name={open === i ? 'chevronUp' : 'chevronDown'} size={13} color={colors.muted} />
            </Row>
            {open === i ? <Text muted>{t(`help.a${i}` as TKey)}</Text> : null}
          </Pressable>
        ))}
        <View style={{ marginTop: space.lg, gap: space.xs }}>
          <Button
            title={t('help.contact')}
            icon="mail"
            onPress={() => {
              const body = `\n\n—\nApp ${config.version}\nUser ${user?.id ?? ''}\nLast task ${last}`;
              void Linking.openURL(`mailto:${config.supportEmail}?subject=${encodeURIComponent(t('help.emailSubject'))}&body=${encodeURIComponent(body)}`);
            }}
          />
          <Text variant="caption" center>
            {t('help.contactSub')}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ qa: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.lg, gap: space.sm } });
